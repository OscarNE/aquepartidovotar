"""data/curated -> public/data/quiz-<test>.json, el formato que lee la web.

Un fichero por test (``votaciones``, ``programas``: ``curated/tests/<test>/``), cada uno
con la forma de ``quiz.json`` (public/data/README.md). Entran las preguntas de
``seleccion.csv``, en su orden: el test de N son las N primeras. Esos ficheros son el límite entre
el pipeline y la web: la web no sabe nada del pipeline, y este solo los escribe.
Determinista: mismas decisiones en curated, mismo JSON byte a byte.

- Sin ``--version``: borrador (``status: "draft"``), solo ``public/data/``.
- Con ``--version``: además congela una copia en ``data/release/<versión>/`` junto a
  las huellas de los manifiestos de raw usados. Una versión congelada no se reescribe.
"""

from __future__ import annotations

import csv
import hashlib
import json
import tomllib
from dataclasses import dataclass, field
from pathlib import Path

import polars as pl

from aqpv.paths import CLEAN, CURATED, DATA, RAW, REPO, TESTS

PUBLIC = REPO / "public" / "data"
RELEASES = DATA / "release"

MIN_EFFECT, MAX_EFFECT = -2, 2
CONFIANZA = {"documentada": "documented", "estimada": "estimated"}
TIPOS = {"votacion": "vote", "programa": "program", "declaracion": "statement", "otro": "other"}
VOTO = {"si": "yes", "no": "no", "abstencion": "abstain"}
# Longitudes del test que puede elegir el usuario: el de N son las N primeras preguntas
# de la selección. El ``level`` de una pregunta es el test más corto en que sale.
NIVELES = (10, 30, 50)
# Dos respuestas cuyos efectos difieren en total en esto o menos, sumando todos los
# partidos, puntúan casi igual: para el resultado da lo mismo cuál se elija.
CASI_IGUALES = 1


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


def nivel(posicion: int) -> int:
    """El test más corto en que sale la pregunta de esa posición (1 = la primera)."""
    return next((n for n in NIVELES if posicion <= n), NIVELES[-1])


def casi_iguales(question: dict) -> list[str]:
    """Pares de respuestas que puntúan casi igual a todos los partidos."""
    out = []
    answers = question["answers"]
    for i, a in enumerate(answers):
        for b in answers[i + 1 :]:
            d = sum(abs(a["effects"][p] - b["effects"][p]) for p in a["effects"])
            if d <= CASI_IGUALES:
                out.append(f"{question['id']}: {a['id']} y {b['id']} puntúan casi igual")
    return out


class Pruebas:
    """Resuelve referencias de efectos.csv: ``congreso:<votación>`` o un id de pruebas.csv."""

    def __init__(self, curated: Path, clean: Path):
        self.manual = {r["prueba"]: r for r in _csv(curated / "pruebas.csv")}
        self._clean = clean
        self._votaciones: dict | None = None
        self._posiciones: dict | None = None
        self._propuestas: dict | None = None
        self._programas: dict = {}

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
        return {
            "type": "program",
            "title": f"{prog['titulo']}, p. {x['pagina']}",
            "url": f"{prog['url']}#page={x['pagina']}",
            "quote": x["cita"],
        }

    def resolve(self, ref: str, partido: str) -> dict:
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
            source = {
                "type": "vote",
                "title": title,
                "url": v["url"],
                "date": v["fecha"].isoformat(),
            }
            pos = self._posiciones.get((vid, partido))  # type: ignore[union-attr]
            if pos:
                source["vote"] = VOTO[pos]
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


def build(
    test: str,
    curated: Path = CURATED,
    clean: Path = CLEAN,
    version: str = "draft",
    status: str = "draft",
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
    pruebas = Pruebas(curated, clean)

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
            sources = [pruebas.resolve(r, key[2]) for r in refs]
        except ReleaseError as e:
            errors.append(f"{where}: {e}")
            continue
        efectos[key] = {"valor": valor, "confianza": row["confianza"], "sources": sources}
    if errors:
        raise ReleaseError("\n".join(errors))

    result = Build(quiz={})
    if len(preguntas) > NIVELES[-1]:
        result.problems.append(f"{len(preguntas)} preguntas: el test más largo es de {NIVELES[-1]}")
    elif len(preguntas) < NIVELES[-1]:
        result.warnings.append(f"{len(preguntas)} preguntas, no {NIVELES[-1]}")
    questions = []
    for posicion, q in enumerate(preguntas, 1):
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
            answer = {"id": r["id"], "label": r["texto"], "effects": effects}
            if evidence:
                answer["evidence"] = evidence
            answers.append(answer)
        question = {
            "id": q["id"],
            "topic": temas[q["tema"]],
            "level": nivel(posicion),
            "prompt": q["texto"],
        }
        if q.get("contexto"):
            question["context"] = q["contexto"]
        question["answers"] = answers
        questions.append(question)
        result.warnings += casi_iguales(question)

    result.quiz = {
        "metadata": {
            "title": "¿A qué partido votar?",
            "version": version,
            "status": status,
            "test": {
                "id": test,
                "title": meta["titulo"],
                "description": meta["descripcion"],
                "levels": list(NIVELES),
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
    }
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
        por_nivel = ", ".join(f"{sum(q['level'] <= n for q in qs)} en el de {n}" for n in NIVELES)
        print(f"{path.relative_to(REPO)}: {len(qs)} preguntas ({por_nivel}), "
              f"{len(b.quiz['parties'])} partidos")  # fmt: skip
    return 0
