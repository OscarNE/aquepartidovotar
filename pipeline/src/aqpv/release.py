"""data/curated -> public/data/quiz-<test>.json, el formato que lee la web.

Un fichero por test (``votaciones``, ``programas``: ``curated/tests/<test>/``), cada uno
con el formato de public/data/README.md. Entran las preguntas de
``seleccion.csv``, en su orden: el test de N son las N primeras. Esos ficheros son el límite entre
el pipeline y la web: la web no sabe nada del pipeline, y este solo los escribe.
Determinista: mismas decisiones en curated, mismo JSON byte a byte.

Las fuentes van una vez, en ``sources``, y la evidencia las cita por id (la referencia
de ``efectos.csv``). Una votación lleva qué votó cada partido, qué significaba votar sí
y, si es una PNL o moción, el texto votado con un enlace a su página del BOCG: lo dice
``data/proposals/puntos_iniciativas`` (o ``temas_votaciones``), y la cita se sitúa con
``aqpv.citas`` sobre el texto que vio el modelo.

Si se generan los dos tests, también las páginas de tema (``aqpv.temas``).

- Sin ``--version``: borrador (``status: "draft"``), solo ``public/data/``.
- Con ``--version``: además congela una copia en ``data/release/<versión>/`` junto a
  las huellas de los manifiestos de raw usados. Una versión congelada no se reescribe.
"""

from __future__ import annotations

import csv
import hashlib
import json
import tomllib
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

import polars as pl

from aqpv import banco, citas, defectos, llm, significado
from aqpv.paths import CLEAN, CURATED, DATA, RAW, REPO, TESTS
from aqpv.stages import preguntas as banco_preguntas
from aqpv.stages.mejora import clave

PUBLIC = REPO / "public" / "data"
RELEASES = DATA / "release"

MIN_EFFECT, MAX_EFFECT = -2, 2
CONFIANZA = {"documentada": "documented", "estimada": "estimated"}
TIPOS = {"votacion": "vote", "programa": "program", "declaracion": "statement", "otro": "other"}
VOTO = {"si": "yes", "no": "no", "abstencion": "abstain"}
# Longitudes del test que puede elegir el usuario: el de N son las N primeras preguntas
# de la selección. El corto es una pregunta por tema (la primera vuelta del round robin de
# ``aqpv.select``), así que su longitud sale del número de temas; el largo, LARGO. El
# ``level`` de una pregunta es el test más corto en que sale.
LARGO = 50


def niveles(n_temas: int) -> tuple[int, ...]:
    return (n_temas, LARGO) if 0 < n_temas < LARGO else (LARGO,)


def quiz_path(test: str) -> Path:
    return PUBLIC / f"quiz-{test}.json"


class ReleaseError(Exception):
    pass


@dataclass
class Build:
    quiz: dict
    problems: list[str] = field(default_factory=list)  # bloquean una versión publicada
    warnings: list[str] = field(default_factory=list)


def _csv(path: Path) -> list[dict]:
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def load_preguntas(dir: Path, temas: list[str]) -> dict[str, dict]:
    """Todas las preguntas adoptadas de un test, por id (estén o no en la selección)."""
    preguntas, errors = [], []
    for path in sorted((dir / "preguntas").glob("*.toml")):
        q = tomllib.loads(path.read_text())
        where = f"preguntas/{path.name}"
        if q.get("id") != path.stem:
            errors.append(f"{where}: id {q.get('id')!r} no coincide con el nombre del fichero")
        if q.get("tema") not in temas:
            errors.append(f"{where}: tema {q.get('tema')!r} no está en temas.csv")
        if not q.get("texto"):
            errors.append(f"{where}: falta texto")
        respuestas = q.get("respuestas", [])
        ids = [r.get("id") for r in respuestas]
        if len(respuestas) < 2 or not all(ids) or len(set(ids)) != len(ids):
            errors.append(f"{where}: hacen falta ≥2 respuestas con id único")
        if any(not r.get("texto") for r in respuestas):
            errors.append(f"{where}: hay respuestas sin texto")
        preguntas.append(q)
    if errors:
        raise ReleaseError("\n".join(errors))
    return {q["id"]: q for q in preguntas}


def load_seleccion(dir: Path, preguntas: dict[str, dict]) -> list[dict]:
    """Las preguntas del test en su orden (``seleccion.csv``)."""
    path = dir / "seleccion.csv"
    if not path.exists():
        raise ReleaseError(f"falta {path.name}: ejecuta `aqpv select` y `aqpv adopt --seleccion`")
    ids = [r["pregunta"] for r in _csv(path)]
    errors = [f"{path.name}: {q} no está en preguntas/" for q in ids if q not in preguntas]
    if len(set(ids)) != len(ids):
        errors.append(f"{path.name}: hay preguntas repetidas")
    if errors:
        raise ReleaseError("\n".join(errors))
    return [preguntas[q] for q in ids]


def nivel(posicion: int, cortes: tuple[int, ...]) -> int:
    """El test más corto en que sale la pregunta de esa posición (1 = la primera)."""
    return next((n for n in cortes if posicion <= n), cortes[-1])


def defectos_pregunta(question: dict) -> list[str]:
    """Los defectos de una pregunta del quiz según sus efectos (``aqpv.defectos``)."""
    efs = {a["id"]: a["effects"] for a in question["answers"]}
    return [f"{question['id']}: {d.texto()}" for d in defectos.buscar(efs)]


def _mantenidas(test: str, proposals: Path) -> set[str]:
    """Claves de versión (``<id>@<hash>``) que la revisión final decidió mantener tal cual
    pese a sus defectos."""
    etapa = banco.BANCOS[test].etapa("revision_preguntas")
    rs = llm.Proposals(etapa, root=proposals).records
    return {k for k, r in rs.items() if r["output"]["decision"] == "mantener"}


class Pruebas:
    """Resuelve referencias de efectos.csv: ``congreso:<votación>`` o un id de pruebas.csv.
    Cada referencia se resuelve una vez (``resolve`` la recuerda)."""

    def __init__(self, curated: Path, clean: Path, proposals: Path, partidos: list[str]):
        self.manual = {r["prueba"]: r for r in _csv(curated / "pruebas.csv")}
        self._clean = clean
        self._proposals = proposals
        self._partidos = partidos
        self._votaciones: dict | None = None
        self._posiciones: dict | None = None
        self._propuestas: dict | None = None
        self._programas: dict = {}
        self.resueltas: dict[str, dict] = {}
        self._paginas: dict[tuple[str, str], list[str]] | None = None
        self.sin_resaltado: set[str] = set()  # citas de programa que no se sitúan
        # Votaciones con texto del BOCG que no se pudo citar, y por qué.
        self.sin_cita: dict[str, str] = {}

    def _load_congreso(self) -> None:
        d = self._clean / "congreso"
        if not (d / "votaciones.parquet").exists():
            raise ReleaseError("efectos.csv cita votaciones: ejecuta antes `aqpv clean congreso`")
        self._votaciones = {
            r["votacion"]: r
            for r in pl.read_parquet(d / "votaciones.parquet").iter_rows(named=True)
        }
        self._posiciones = {
            (r["votacion"], r["partido"]): r["posicion"]
            for r in pl.read_parquet(d / "votos_partido.parquet").iter_rows(named=True)
        }
        self._significado = significado.por_votacion(self._proposals)
        ini = self._clean / "iniciativas"
        self._fichas: dict[str, str] = {}
        self._boletines: dict[str, dict] = {}
        self._entradas: dict[str, dict] = {}
        if (ini / "textos.parquet").exists():
            from aqpv.stages import puntos_iniciativas

            tx = pl.read_parquet(ini / "textos.parquet")
            self._fichas = dict(zip(tx["iniciativa"], tx["ficha"], strict=True))
            self._boletines = {
                r["bocg"]: {"pdf": r["pdf"], "plano": citas.plano(r["texto"].split("\n"))}
                for r in pl.read_parquet(ini / "boletines.parquet").iter_rows(named=True)
            }
            self._entradas = dict(puntos_iniciativas.items(self._clean))
        self._puntos = llm.Proposals("puntos_iniciativas", self._proposals).records

    def _cita(self, vid: str, s: dict) -> dict:
        """``quote`` y ``quoteUrl`` de una votación con texto del BOCG, si se sitúa."""
        if s.get("fuente") != "puntos_iniciativas" or not s.get("texto_votado"):
            return {}
        ini = s["iniciativa"]
        entrada, rec = self._entradas.get(ini), self._puntos.get(ini)
        if entrada is None or rec is None or llm.sha(entrada) != rec["input_sha"]:
            self.sin_cita[vid] = "desfasada"  # el texto del BOCG cambió desde que lo vio
            return {}
        o = citas.localizar(entrada["texto"], s["texto_votado"], s.get("ocurrencia"))
        if o is None:
            self.sin_cita[vid] = "no literal o ambigua"
            return {}
        out = {"quote": o.literal}
        b = self._boletines.get(o.bloque.bocg)
        if b and b["pdf"]:
            out["quoteUrl"] = citas.enlace(b["pdf"], b["plano"], o)
        return out

    def _programa(self, ref: str) -> dict:
        if self._propuestas is None:
            from aqpv import packs
            from aqpv.sources import programas

            self._propuestas = packs.propuestas()
            self._programas = {(p["eleccion"], p["partido"]): p for p in programas.programas()}
        pid = ref.removeprefix("programa:")
        x = self._propuestas.get(pid)
        if x is None:
            raise ReleaseError(f"propuesta desconocida: {ref} (no está en data/packs/programas)")
        prog = self._programas[(x["eleccion"], x["partido"])]
        url = f"{prog['url']}#page={x['pagina']}"
        source = {
            "type": "program",
            "title": f"{prog['titulo']}, p. {x['pagina']}",
            "url": url,
            "quote": x["cita"],
            "quoteUrl": url,
        }
        paginas = self._paginas_programa(x["eleccion"], x["partido"])
        if sitio := citas.en_paginas(paginas, x["pagina"], x["cita"]):
            source["quoteUrl"] = citas.resaltar(url, *sitio)
        else:
            self.sin_resaltado.add(ref)
        return source

    def _paginas_programa(self, eleccion: str, partido: str) -> list[str]:
        """Texto de cada página del programa (``clean/programas``), o nada si no está."""
        if self._paginas is None:
            path = self._clean / "programas" / "paginas.parquet"
            self._paginas = {}
            if path.exists():
                for r in pl.read_parquet(path).sort("pagina").iter_rows(named=True):
                    k = (r["eleccion"], r["partido"])
                    self._paginas.setdefault(k, []).append(r["texto"])
        return self._paginas.get((eleccion, partido), [])

    def resolve(self, ref: str) -> dict:
        if ref not in self.resueltas:
            self.resueltas[ref] = self._resolve(ref)
        return self.resueltas[ref]

    def _resolve(self, ref: str) -> dict:
        if ref.startswith("programa:"):
            return self._programa(ref)
        if ref.startswith("congreso:"):
            if self._votaciones is None:
                self._load_congreso()
            vid = ref.removeprefix("congreso:")
            v = self._votaciones.get(vid)  # type: ignore[union-attr]
            if v is None:
                raise ReleaseError(f"votación desconocida: {ref}")
            parts = (v["texto_expediente"] or v["titulo"], v["texto_subgrupo"])
            title = " — ".join(" ".join(x.split()) for x in parts if x)
            s = self._significado.get(vid, {})
            source = {
                "type": "vote",
                "title": title,
                # La ficha de la iniciativa se lee; el JSON de la votación, no.
                "url": self._fichas.get(s.get("iniciativa", ""), v["url"]),
                "date": v["fecha"].isoformat(),
            }
            if s.get("significado_si"):
                source["meaning"] = s["significado_si"]
            source |= self._cita(vid, s)
            votos = {p: VOTO[pos] for p in self._partidos
                     if (pos := self._posiciones.get((vid, p)))}  # type: ignore[union-attr]  # fmt: skip
            if votos:
                source["votes"] = votos
            return source
        p = self.manual.get(ref)
        if p is None:
            raise ReleaseError(
                f"prueba desconocida: {ref!r} (ni congreso:<votación> ni pruebas.csv)"
            )
        if p["tipo"] not in TIPOS:
            raise ReleaseError(f"pruebas.csv: tipo {p['tipo']!r} de {ref} no es {sorted(TIPOS)}")
        source = {"type": TIPOS[p["tipo"]], "title": p["titulo"], "url": p["url"]}
        if p.get("fecha"):
            source["date"] = p["fecha"]
        if p.get("cita"):
            source["quote"] = p["cita"]
        return source


NIVEL = {"explicita": "explicit", "deducida": "deduced"}


class Corrientes:
    """El perfil ideológico paralelo: ``curated/corrientes.csv`` y el
    ``efectos_corrientes.csv`` del test. Sin ese fichero el test sale sin corrientes."""

    def __init__(self, curated: Path, clean: Path, dir: Path, respuestas: set[tuple[str, str]]):
        path = dir / "efectos_corrientes.csv"
        self.lista: list[dict] = []
        self.efectos: dict[tuple[str, str, str], dict] = {}
        self.fuentes: dict[str, dict] = {}
        if not path.exists():
            return
        self.lista = _csv(curated / "corrientes.csv")
        por_id = {c["corriente"]: c for c in self.lista}
        self._clean = clean
        self._paginas: dict[str, list[str]] | None = None
        errors = []
        for n, row in enumerate(_csv(path), start=2):
            where = f"{path.parent.name}/efectos_corrientes.csv:{n}"
            key = (row["pregunta"], row["respuesta"], row["corriente"])
            if (key[0], key[1]) not in respuestas:
                errors.append(f"{where}: respuesta desconocida {key[0]}/{key[1]}")
                continue
            if key[2] not in por_id:
                errors.append(f"{where}: corriente {key[2]!r} no está en corrientes.csv")
                continue
            if key in self.efectos:
                errors.append(f"{where}: repetido {'/'.join(key)}")
                continue
            valor, nivel = int(row["valor"]), row["nivel"]
            if nivel not in (*NIVEL, "no_consta") or not MIN_EFFECT <= valor <= MAX_EFFECT:
                errors.append(f"{where}: nivel {nivel!r} o valor {valor} no válidos")
                continue
            if nivel == "no_consta":
                if valor:
                    errors.append(f"{where}: no_consta con valor {valor}")
                continue  # vale 0: no hace falta guardarlo
            if not row["cita"]:
                errors.append(f"{where}: {nivel} sin cita")
                continue
            sid = self._fuente(por_id[key[2]], row["cita"], int(row["pagina"]))
            self.efectos[key] = {"valor": valor, "nivel": nivel, "razon": row["razon"],
                                 "fuente": sid}  # fmt: skip
        if errors:
            raise ReleaseError("\n".join(errors))

    def _fuente(self, c: dict, cita: str, pagina: int) -> str:
        """Id de la cita en ``sources`` (la misma cita sirve a varias respuestas)."""
        sid = f"corriente:{c['corriente']}:p{pagina}:{llm.sha(cita)[:8]}"
        if sid in self.fuentes:
            return sid
        pdf = c["formato"] == "pdf"
        url = f"{c['url']}#page={pagina}" if pdf else c["url"]
        quote_url = url
        if sitio := citas.en_paginas(self._paginas_de(c["corriente"]), pagina, cita):
            if frag := citas.fragmento(*sitio):
                quote_url = f"{url}{':~:' if pdf else '#:~:'}{frag}"
        self.fuentes[sid] = {
            "type": "principles",
            "title": f"{c['titulo']}, p. {pagina}" if pdf else c["titulo"],
            "url": url,
            "quote": cita,
            "quoteUrl": quote_url,
        }
        return sid

    def _paginas_de(self, corriente: str) -> list[str]:
        if self._paginas is None:
            path = self._clean / "corrientes" / "paginas.parquet"
            self._paginas = {}
            if path.exists():
                for r in pl.read_parquet(path).sort("pagina").iter_rows(named=True):
                    self._paginas.setdefault(r["corriente"], []).append(r["texto"])
        return self._paginas.get(corriente, [])

    def de_respuesta(self, pregunta: str, respuesta: str) -> tuple[dict, dict]:
        """(valor por corriente, con 0 donde no consta; evidencia de las que tienen postura)."""
        effects, evidence = {}, {}
        for c in self.lista:
            e = self.efectos.get((pregunta, respuesta, c["corriente"]))
            effects[c["corriente"]] = e["valor"] if e else 0
            if e:
                evidence[c["corriente"]] = {"level": NIVEL[e["nivel"]], "sources": [e["fuente"]],
                                            "reasoning": e["razon"]}  # fmt: skip
        return effects, evidence


def build(
    test: str,
    curated: Path = CURATED,
    clean: Path = CLEAN,
    version: str = "draft",
    status: str = "draft",
    proposals: Path = llm.PROPOSALS,
) -> Build:
    dir = curated / "tests" / test
    meta = tomllib.loads((dir / "test.toml").read_text())
    temas = {t["tema"]: t["nombre"] for t in _csv(curated / "temas.csv")}
    fuera = set(meta.get("partidos_fuera", []))
    partidos = [
        p
        for p in _csv(curated / "partidos.csv")
        if p["en_test"] == "si" and p["partido"] not in fuera
    ]
    party_ids = {p["partido"] for p in partidos}
    todas = load_preguntas(dir, list(temas))
    preguntas = load_seleccion(dir, todas)
    # efectos.csv puede tener filas de preguntas adoptadas que ya no están en el test.
    respuestas = {(q["id"], r["id"]) for q in todas.values() for r in q["respuestas"]}
    pruebas = Pruebas(curated, clean, proposals, [p["partido"] for p in partidos])
    corrientes = Corrientes(curated, clean, dir, respuestas)

    errors: list[str] = []
    efectos: dict[tuple[str, str, str], dict] = {}
    for n, row in enumerate(_csv(dir / "efectos.csv"), start=2):
        where = f"tests/{test}/efectos.csv:{n}"
        key = (row["pregunta"], row["respuesta"], row["partido"])
        if (key[0], key[1]) not in respuestas:
            errors.append(f"{where}: respuesta desconocida {key[0]}/{key[1]}")
            continue
        if key[2] not in party_ids:
            errors.append(f"{where}: partido {key[2]!r} no está en el test (partidos.csv)")
            continue
        if key in efectos:
            errors.append(f"{where}: repetido {'/'.join(key)}")
            continue
        try:
            valor = int(row["valor"])
        except ValueError:
            errors.append(f"{where}: valor {row['valor']!r} no es un entero")
            continue
        if not MIN_EFFECT <= valor <= MAX_EFFECT:
            errors.append(f"{where}: valor {valor} fuera de [{MIN_EFFECT}, {MAX_EFFECT}]")
        if row["confianza"] not in CONFIANZA:
            errors.append(f"{where}: confianza {row['confianza']!r} no es {sorted(CONFIANZA)}")
            continue
        refs = [r.strip() for r in row["pruebas"].split("|") if r.strip()]
        if row["confianza"] == "documentada" and not refs:
            errors.append(f"{where}: 'documentada' sin pruebas")
        try:
            for r in refs:
                pruebas.resolve(r)
        except ReleaseError as e:
            errors.append(f"{where}: {e}")
            continue
        efectos[key] = {"valor": valor, "confianza": row["confianza"], "sources": refs,
                        "version": row.get("version", "")}  # fmt: skip
    if errors:
        raise ReleaseError("\n".join(errors))

    result = Build(quiz={})
    citadas: set[str] = set()
    if len(preguntas) > LARGO:
        result.problems.append(f"{len(preguntas)} preguntas: el test más largo es de {LARGO}")
    elif len(preguntas) < LARGO:
        result.warnings.append(f"{len(preguntas)} preguntas, no {LARGO}")
    cortes = niveles(len({q["tema"] for q in preguntas}))
    corto = [q["tema"] for q in preguntas[: cortes[0]]]
    if len(cortes) > 1 and len(set(corto)) < len(corto):
        repetidos = sorted(t for t, n in Counter(corto).items() if n > 1)
        result.problems.append(f"el test corto ({cortes[0]}) no tiene una pregunta por tema: "
                               f"repite {', '.join(repetidos)}")  # fmt: skip
    questions = []
    mantenidas = _mantenidas(test, proposals)
    for posicion, q in enumerate(preguntas, 1):
        v = banco_preguntas.version(q)
        viejas = {k for k, e in efectos.items() if k[0] == q["id"] and e["version"] not in ("", v)}
        if viejas:
            result.warnings.append(f"{q['id']}: {len(viejas)} efectos codificados para otra "
                                   "versión de la pregunta: relanza la pipeline")  # fmt: skip
        codificados = {p for (qid, _, p) in efectos if qid == q["id"]}
        if faltan := sorted(party_ids - codificados):
            result.problems.append(f"{q['id']}: sin efectos para {', '.join(faltan)}")
        answers = []
        for r in q["respuestas"]:
            effects, evidence = {}, {}
            for p in partidos:
                e = efectos.get((q["id"], r["id"], p["partido"]))
                effects[p["partido"]] = e["valor"] if e else 0
                if e:
                    evidence[p["partido"]] = {
                        "confidence": CONFIANZA[e["confianza"]],
                        "sources": e["sources"],
                    }
                    citadas.update(e["sources"])
            answer = {"id": r["id"], "label": r["texto"], "effects": effects}
            if evidence:
                answer["evidence"] = evidence
            if corrientes.lista:
                answer["currentEffects"], current_evidence = corrientes.de_respuesta(
                    q["id"], r["id"]
                )
                if current_evidence:
                    answer["currentEvidence"] = current_evidence
            answers.append(answer)
        question = {
            "id": q["id"],
            "topic": temas[q["tema"]],
            "level": nivel(posicion, cortes),
            "prompt": q["texto"],
        }
        if q.get("contexto"):
            question["context"] = q["contexto"]
        question["answers"] = answers
        questions.append(question)
        contenido = {"texto": q["texto"], "contexto": q.get("contexto", ""),
                     "respuestas": q["respuestas"]}  # fmt: skip
        if clave(q["id"], contenido) not in mantenidas:
            result.warnings += defectos_pregunta(question)

    sin_cita = sorted(set(pruebas.sin_cita) & {r.removeprefix("congreso:") for r in citadas})
    if sin_cita:
        motivos = sorted({pruebas.sin_cita[v] for v in sin_cita})
        result.warnings.append(
            f"{len(sin_cita)} votaciones del test con texto del BOCG salen sin cita "
            f"({', '.join(motivos)}): relanza `aqpv llm puntos-iniciativas`"
        )
    if sin_resaltado := pruebas.sin_resaltado & citadas:
        result.warnings.append(
            f"{len(sin_resaltado)} citas de programa no se sitúan en el texto del programa: "
            "su enlace abre la página, sin resaltar (¿falta `aqpv clean programas`?)"
        )
    result.quiz = {
        "metadata": {
            "title": "¿A qué partido votar?",
            "version": version,
            "status": status,
            "test": {
                "id": test,
                "title": meta["titulo"],
                "description": meta["descripcion"],
                "levels": list(cortes),
            },
        },
        "scoring": {"minEffect": MIN_EFFECT, "maxEffect": MAX_EFFECT},
        "parties": [
            {
                "id": p["partido"],
                "name": p["nombre"],
                "shortName": p["siglas"],
                "color": p["color"],
                "description": p["descripcion"],
            }
            for p in partidos
        ],
        "questions": questions,
        "sources": {ref: pruebas.resolve(ref) for ref in sorted(citadas)},
    }
    if corrientes.lista:
        en_test = {q["id"] for q in preguntas}
        codificadas = {k[0] for k in corrientes.efectos}
        if sin := len(en_test - codificadas):
            result.warnings.append(f"{sin} preguntas sin ninguna postura de las corrientes")
        result.quiz["currents"] = [
            {
                "id": c["corriente"],
                "name": c["nombre"],
                "shortName": c["siglas"],
                "document": {"title": c["titulo"], "url": c["url"]},
            }
            for c in corrientes.lista
        ]
        usadas = {e["fuente"] for (qid, _, _), e in corrientes.efectos.items() if qid in en_test}
        result.quiz["sources"] |= {sid: corrientes.fuentes[sid] for sid in sorted(usadas)}
    return result


def dumps(quiz: dict) -> str:
    return json.dumps(quiz, ensure_ascii=False, indent=2) + "\n"


def fuentes(raw: Path = RAW) -> dict:
    """Huella de cada manifiesto de raw: qué capturas había al congelar la versión."""
    out = {}
    for m in sorted(raw.glob("*/manifest.jsonl")):
        content = m.read_bytes()
        out[m.parent.name] = {
            "manifest_sha256": hashlib.sha256(content).hexdigest(),
            "capturas": content.count(b"\n"),
        }
    return out


def run(version: str | None, tests: list[str] | None = None) -> int:
    """Genera los tests pedidos (por defecto, todos los que tengan preguntas)."""
    builds: dict[str, Build] = {}
    for test in tests or TESTS:
        if not any((CURATED / "tests" / test / "preguntas").glob("*.toml")):
            print(f"{test}: sin preguntas en curated/tests/{test}/, no genero su fichero.")
            continue
        try:
            b = build(test, version=version or "draft", status="published" if version else "draft")
        except ReleaseError as e:
            print(f"No se puede generar el test {test}:\n{e}")
            return 1
        builds[test] = b
        for line in b.problems + b.warnings:
            print(f"  {test}: {line}")
    if not builds:
        print("No hay ningún test con preguntas.")
        return 1
    # Las páginas de tema juntan los dos tests: solo si se generan todos.
    paginas: dict[str, str] = {}
    if set(builds) == set(TESTS):
        from aqpv import temas

        paginas, problemas, avisos = temas.generar({t: b.quiz for t, b in builds.items()})
        for line in avisos:
            print(f"  {line}")
        if problemas:
            print("Las páginas de tema no cumplen su esquema (pipeline/schemas/):")
            print("\n".join(f"  {x}" for x in problemas))
            return 1
    else:
        print("No genero las páginas de tema: necesitan todos los tests.")
    if version:
        if any(b.problems for b in builds.values()):
            print("Una versión publicada necesita todos los efectos y los niveles completos.")
            return 1
        out = RELEASES / version
        if out.exists():
            print(f"{out.relative_to(REPO)} ya existe: una versión congelada no se reescribe.")
            return 1
        out.mkdir(parents=True)
        for test, b in builds.items():
            (out / quiz_path(test).name).write_text(dumps(b.quiz))
        for rel, texto in paginas.items():
            (out / rel).parent.mkdir(parents=True, exist_ok=True)
            (out / rel).write_text(texto)
        (out / "fuentes.json").write_text(json.dumps(fuentes(), indent=2) + "\n")
        from aqpv import archivo

        if archivo.pack(out / "raw.tar.xz") != 0:
            return 1
        print(f"Versión congelada en {out.relative_to(REPO)}/. raw.tar.xz no va en git: súbelo")
        print(
            f"como asset de la release: gh release create {version} "
            f"{(out / 'raw.tar.xz').relative_to(REPO)}"
        )
    for test, b in builds.items():
        path = quiz_path(test)
        path.write_text(dumps(b.quiz))
        qs = b.quiz["questions"]
        cortes = b.quiz["metadata"]["test"]["levels"]
        por_nivel = ", ".join(f"{sum(q['level'] <= n for q in qs)} en el de {n}" for n in cortes)
        print(f"{path.relative_to(REPO)}: {len(qs)} preguntas ({por_nivel}), "
              f"{len(b.quiz['parties'])} partidos")  # fmt: skip
    if paginas:
        from aqpv import temas

        for f in temas.escribir(paginas):
            print(f"{f.relative_to(REPO)}: borrada (el tema ya no tiene página)")
        n = sum("/temas/" in r for r in paginas)
        print(f"public/data/: {n} páginas de tema, su índice y elecciones.json")
    return 0
