"""data/curated -> public/data/quiz.json, el formato que lee la web.

``quiz.json`` es el límite entre el pipeline y la web: la web no sabe nada del
pipeline, y este solo escribe ese fichero. Determinista: mismas decisiones en
curated, mismo JSON byte a byte.

- Sin ``--version``: borrador (``status: "draft"``), solo ``public/data/quiz.json``.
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

from aqpv.paths import CLEAN, CURATED, DATA, RAW, REPO

QUIZ = REPO / "public" / "data" / "quiz.json"
RELEASES = DATA / "release"

MIN_EFFECT, MAX_EFFECT = -2, 2
CONFIANZA = {"documentada": "documented", "estimada": "estimated"}
TIPOS = {"votacion": "vote", "programa": "program", "declaracion": "statement", "otro": "other"}
VOTO = {"si": "yes", "no": "no", "abstencion": "abstain"}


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


def load_preguntas(curated: Path, temas: set[str]) -> list[dict]:
    preguntas, errors = [], []
    for path in sorted((curated / "preguntas").glob("*.toml")):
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
    return sorted(preguntas, key=lambda q: (q.get("orden", 0), q["id"]))


class Pruebas:
    """Resuelve referencias de efectos.csv: ``congreso:<votación>`` o un id de pruebas.csv."""

    def __init__(self, curated: Path, clean: Path):
        self.manual = {r["prueba"]: r for r in _csv(curated / "pruebas.csv")}
        self._clean = clean
        self._votaciones: dict | None = None
        self._posiciones: dict | None = None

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

    def resolve(self, ref: str, partido: str) -> dict:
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
    curated: Path = CURATED, clean: Path = CLEAN, version: str = "draft", status: str = "draft"
) -> Build:
    temas = {t["tema"]: t["nombre"] for t in _csv(curated / "temas.csv")}
    partidos = [p for p in _csv(curated / "partidos.csv") if p["en_test"] == "si"]
    party_ids = {p["partido"] for p in partidos}
    preguntas = load_preguntas(curated, set(temas))
    respuestas = {(q["id"], r["id"]) for q in preguntas for r in q["respuestas"]}
    pruebas = Pruebas(curated, clean)

    errors: list[str] = []
    efectos: dict[tuple[str, str, str], dict] = {}
    for n, row in enumerate(_csv(curated / "efectos.csv"), start=2):
        where = f"efectos.csv:{n}"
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
    questions = []
    for q in preguntas:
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
        question = {"id": q["id"], "topic": temas[q["tema"]], "prompt": q["texto"]}
        if q.get("contexto"):
            question["context"] = q["contexto"]
        question["answers"] = answers
        questions.append(question)

    result.quiz = {
        "metadata": {"title": "¿A qué partido votar?", "version": version, "status": status},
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


def run(version: str | None) -> int:
    try:
        b = build(version=version or "draft", status="published" if version else "draft")
    except ReleaseError as e:
        print(f"No se puede generar quiz.json:\n{e}")
        return 1
    if not b.quiz["questions"]:
        print("No hay preguntas en data/curated/preguntas/: no sobrescribo quiz.json.")
        return 1
    for line in b.problems:
        print(f"  {line}")
    if version:
        if b.problems:
            print("Una versión publicada necesita todos los efectos codificados.")
            return 1
        out = RELEASES / version
        if out.exists():
            print(f"{out.relative_to(REPO)} ya existe: una versión congelada no se reescribe.")
            return 1
        out.mkdir(parents=True)
        (out / "quiz.json").write_text(dumps(b.quiz))
        (out / "fuentes.json").write_text(json.dumps(fuentes(), indent=2) + "\n")
        from aqpv import archivo

        if archivo.pack(out / "raw.tar.xz") != 0:
            return 1
        print(f"Versión congelada en {out.relative_to(REPO)}/. raw.tar.xz no va en git: súbelo")
        print(
            f"como asset de la release: gh release create {version} "
            f"{(out / 'raw.tar.xz').relative_to(REPO)}"
        )
    QUIZ.write_text(dumps(b.quiz))
    n = len(b.quiz["questions"])
    print(f"{QUIZ.relative_to(REPO)}: {n} preguntas, {len(b.quiz['parties'])} partidos")
    return 0
