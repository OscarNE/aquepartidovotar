"""Las páginas de tema: lo que la web necesita para generar ``/temas/<tema>`` sola.

``aqpv release`` las escribe a partir de los dos quiz que acaba de construir, así que
dicen exactamente lo mismo que el test. Determinista salvo ``updated``, que solo cambia
cuando cambia el contenido del tema. Salidas (formato en public/data/README.md, esquemas
en pipeline/schemas/):

- ``public/data/elecciones.json``: las elecciones con páginas y cuál es la vigente. La
  web sirve la vigente en ``/temas/<tema>`` y todas en ``/<elección>/temas/<tema>``.
- ``public/data/<elección>/temas.json``: el índice (temas, cuántas preguntas tiene cada
  uno en cada test, si es indexable, su fecha).
- ``public/data/<elección>/temas/<tema>.json``: una página. Cada respuesta lleva la
  postura de TODOS los partidos del test, en el orden de ``partidos.csv``; si no consta,
  ``not_stated``. Las fuentes van ya resueltas, solo las que cita el tema.

Lo de otras elecciones no se toca: su carpeta es su archivo.

Reglas (``curated/paginas.toml``): un tema tiene página si tiene alguna pregunta; es
indexable si tiene ``min_preguntas`` en algún test. Nadie tiene que aprobar nada: la
pipeline deja las páginas listas para publicar y una persona las revisa después.

La entradilla de cada tema (``curated/entradillas.csv``, de la etapa
``entradillas-temas``) solo entra si se escribió para el contenido actual del tema.
"""

from __future__ import annotations

import json
import re
import tomllib
from datetime import date
from pathlib import Path

from aqpv import llm
from aqpv.paths import CURATED, REPO

FORMATO = 1
PUBLIC = REPO / "public" / "data"
SCHEMAS = REPO / "pipeline" / "schemas"
CONFIANZA = {"documented": "documentada", "estimated": "estimada"}


def _csv(path: Path) -> list[dict]:
    import csv

    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def eleccion(curated: Path = CURATED) -> dict:
    e = tomllib.loads((curated / "eleccion.toml").read_text())
    faltan = [k for k in ("id", "nombre", "fecha") if not e.get(k)]
    if faltan or not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", e.get("id", "")):
        raise ValueError(f"eleccion.toml: falta {faltan} o el id no es un slug")
    return {"id": e["id"], "name": e["nombre"], "date": str(e["fecha"])}


def reglas(curated: Path = CURATED) -> dict:
    r = tomllib.loads((curated / "paginas.toml").read_text())
    return {"min_preguntas": int(r["min_preguntas"])}


def _partidos(curated: Path, quizzes: dict[str, dict]) -> list[dict]:
    """Los partidos de algún test, en el orden de partidos.csv."""
    en_alguno = {p["id"]: p for q in quizzes.values() for p in q["parties"]}
    orden = [p["partido"] for p in _csv(curated / "partidos.csv")]
    return [
        {k: en_alguno[p][k] for k in ("id", "name", "shortName", "color")}
        for p in orden
        if p in en_alguno
    ]


def _pregunta(q: dict, partidos: list[str], citadas: set[str]) -> dict:
    answers = []
    for a in q["answers"]:
        positions = {}
        for p in partidos:
            ev = a.get("evidence", {}).get(p)
            if ev is None:
                positions[p] = {"effect": a["effects"].get(p, 0), "confidence": "not_stated",
                                "sources": []}  # fmt: skip
                continue
            positions[p] = {"effect": a["effects"][p], "confidence": ev["confidence"],
                            "sources": ev["sources"]}  # fmt: skip
            citadas.update(ev["sources"])
        answers.append({"id": a["id"], "label": a["label"], "positions": positions})
    out = {"id": q["id"], "level": q["level"], "prompt": q["prompt"]}
    if q.get("context"):
        out["context"] = q["context"]
    out["answers"] = answers
    return out


def contenido(quizzes: dict[str, dict], curated: Path = CURATED) -> dict[str, dict]:
    """tema -> su página sin entradilla ni lo que depende de publicar (fecha,
    indexable). Solo los temas con alguna pregunta."""
    temas = _csv(curated / "temas.csv")
    por_nombre = {t["nombre"]: t["tema"] for t in temas}
    partidos = _partidos(curated, quizzes)
    out = {}
    for t in temas:
        citadas: set[str] = set()
        tests = {}
        for test, quiz in quizzes.items():
            ids = [p["id"] for p in quiz["parties"]]
            qs = [q for q in quiz["questions"] if por_nombre[q["topic"]] == t["tema"]]
            tests[test] = {
                "title": quiz["metadata"]["test"]["title"],
                "description": quiz["metadata"]["test"]["description"],
                "parties": ids,
                "questions": [_pregunta(q, ids, citadas) for q in qs],
            }
        if not any(x["questions"] for x in tests.values()):
            continue
        fuentes = {}
        for quiz in quizzes.values():
            fuentes |= {s: quiz["sources"][s] for s in citadas if s in quiz["sources"]}
        out[t["tema"]] = {
            "topic": {"id": t["tema"], "name": t["nombre"], "description": t["descripcion"]},
            "parties": partidos,
            "tests": tests,
            "sources": dict(sorted(fuentes.items())),
        }
    return out


def entrada_entradilla(pagina: dict) -> dict:
    """Lo que ve el modelo que escribe la entradilla de un tema: las preguntas y lo que
    vale cada respuesta para cada partido. Compacto: sin fuentes ni partidos sin postura.
    Release compara su huella con la de la entradilla adoptada."""
    tests = {}
    for test, x in pagina["tests"].items():
        preguntas = []
        for q in x["questions"]:
            respuestas = []
            for a in q["answers"]:
                pos = {p: v for p, v in a["positions"].items() if v["confidence"] != "not_stated"}
                respuestas.append({
                    "id": a["id"],
                    "texto": a["label"],
                    "valores": {p: v["effect"] for p, v in pos.items()},
                    "estimados": sorted(p for p, v in pos.items()
                                        if v["confidence"] == "estimated"),
                })  # fmt: skip
            preguntas.append({"id": q["id"], "texto": q["prompt"],
                              "contexto": q.get("context", ""),
                              "respuestas": respuestas})  # fmt: skip
        if preguntas:
            tests[test] = preguntas
    t = pagina["topic"]
    return {"tema": t["name"], "descripcion": t["description"], "tests": tests}


def entradillas(curated: Path = CURATED) -> dict[tuple[str, str], dict]:
    path = curated / "entradillas.csv"
    return {(r["eleccion"], r["tema"]): r for r in _csv(path)} if path.exists() else {}


def huella(pagina: dict) -> str:
    """La del contenido: sin lo que se deriva de él al publicar."""
    return llm.sha({k: v for k, v in pagina.items() if k not in ("updated", "indexable", "hash")})


def _anterior(path: Path) -> dict | None:
    return json.loads(path.read_text()) if path.exists() else None


def validar(datos: dict, esquema: str) -> list[str]:
    from jsonschema import Draft202012Validator
    from referencing import Registry, Resource

    # Los esquemas se citan entre sí por nombre de fichero.
    schemas = {p.name: json.loads(p.read_text()) for p in SCHEMAS.glob("*.schema.json")}
    registry = Registry().with_resources((n, Resource.from_contents(s)) for n, s in schemas.items())
    validator = Draft202012Validator(schemas[f"{esquema}.schema.json"], registry=registry)
    return [
        f"{esquema}: {'/'.join(map(str, e.absolute_path)) or 'raíz'}: {e.message}"
        for e in validator.iter_errors(datos)
    ][:20]


def generar(
    quizzes: dict[str, dict],
    curated: Path = CURATED,
    public: Path = PUBLIC,
    hoy: date | None = None,
) -> tuple[dict[str, str], list[str], list[str]]:
    """(ruta relativa a public/data -> texto, problemas, avisos). No escribe nada.
    ``problemas``: el formato no cumple el esquema (no se debe escribir)."""
    hoy = hoy or date.today()
    el = eleccion(curated)
    rg = reglas(curated)
    intros = entradillas(curated)
    dir = public / el["id"]
    ficheros: dict[str, str] = {}
    problemas: list[str] = []
    avisos: list[str] = []
    indice = []
    paginas = contenido(quizzes, curated)
    for t in _csv(curated / "temas.csv"):
        slug = t["tema"]
        cuenta = {test: 0 for test in quizzes}
        pagina = paginas.get(slug)
        if pagina is None:
            indice.append({"id": slug, "name": t["nombre"], "description": t["descripcion"],
                           "questions": cuenta, "page": False, "indexable": False,
                           "updated": None, "intro": False})  # fmt: skip
            continue
        cuenta = {test: len(x["questions"]) for test, x in pagina["tests"].items()}
        pagina = {"format": FORMATO, "election": el, **pagina}
        intro = intros.get((el["id"], slug))
        if intro and intro["entrada_sha"] == llm.sha(entrada_entradilla(pagina)):
            pagina["intro"] = {"text": intro["entradilla"], "summary": intro["descripcion"]}
        elif intro:
            avisos.append(f"temas/{slug}: la entradilla es de otro contenido del tema: relanza "
                          "`aqpv llm entradillas-temas` y `aqpv adopt --entradillas`")  # fmt: skip
        else:
            avisos.append(f"temas/{slug}: sin entradilla")
        h = huella(pagina)
        anterior = _anterior(dir / "temas" / f"{slug}.json")
        updated = anterior["updated"] if anterior and anterior.get("hash") == h else hoy.isoformat()
        indexable = max(cuenta.values()) >= rg["min_preguntas"]
        pagina |= {"indexable": indexable, "updated": updated, "hash": h}
        problemas += validar(pagina, "tema")
        ficheros[f"{el['id']}/temas/{slug}.json"] = dumps(pagina)
        indice.append({"id": slug, "name": t["nombre"], "description": t["descripcion"],
                       "questions": cuenta, "page": True, "indexable": indexable,
                       "updated": updated, "intro": "intro" in pagina})  # fmt: skip
    temas = {
        "format": FORMATO,
        "election": el,
        "parties": _partidos(curated, quizzes),
        "tests": {
            test: {
                "title": q["metadata"]["test"]["title"],
                "description": q["metadata"]["test"]["description"],
            }
            for test, q in quizzes.items()
        },  # fmt: skip
        "topics": indice,
    }
    problemas += validar(temas, "temas")
    ficheros[f"{el['id']}/temas.json"] = dumps(temas)
    elecciones = _anterior(public / "elecciones.json") or {"format": FORMATO, "elections": []}
    otras = [e for e in elecciones["elections"] if e["id"] != el["id"]]
    elecciones = {
        "format": FORMATO,
        "current": el["id"],
        "elections": sorted([*otras, el], key=lambda e: e["date"], reverse=True),
    }
    problemas += validar(elecciones, "elecciones")
    ficheros["elecciones.json"] = dumps(elecciones)
    return ficheros, problemas, avisos


def dumps(x: dict) -> str:
    return json.dumps(x, ensure_ascii=False, indent=2) + "\n"


def escribir(ficheros: dict[str, str], public: Path = PUBLIC) -> list[Path]:
    """Escribe y borra las páginas de la elección que ya no se generan (las de otras
    elecciones no se tocan). Devuelve lo borrado."""
    borradas = []
    for carpeta in {Path(r).parent for r in ficheros if r.count("/") == 2}:
        d = public / carpeta
        if d.exists():
            for f in d.glob("*.json"):
                if str(f.relative_to(public)) not in ficheros:
                    f.unlink()
                    borradas.append(f)
    for rel, texto in ficheros.items():
        path = public / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(texto)
    return borradas
