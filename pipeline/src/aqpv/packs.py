"""Packs: el contexto exacto que recibe una etapa LLM, generado de forma determinista
y guardado en git (data/packs/) para poder revisar qué vio el modelo.

``preguntas``: un pack por tema con las votaciones más útiles para formular preguntas
que distingan a los partidos.

``programas``: un pack por tema con las propuestas de cada partido sacadas de su
programa (``aqpv llm posiciones-programas``), cada una con su cita y su página.
"""

from __future__ import annotations

import csv
import json
import os

import polars as pl

from aqpv import significado
from aqpv.paths import CLEAN, CURATED, DATA

PACKS = DATA / "packs"
MAX_VOTACIONES = 30
MAX_TEXTO_VOTADO = 600


def _partidos_test() -> list[str]:
    with open(CURATED / "partidos.csv", newline="") as f:
        return [r["partido"] for r in csv.DictReader(f) if r["en_test"] == "si"]


def temas() -> list[dict]:
    with open(CURATED / "temas.csv", newline="") as f:
        return list(csv.DictReader(f))


def division(posiciones: dict[str, str | None]) -> int:
    """Cuánto separa la votación a los partidos: el tamaño del bando menor entre sí y no."""
    vals = [p for p in posiciones.values() if p]
    return min(vals.count("si"), vals.count("no"))


def build_preguntas() -> dict[str, dict]:
    partidos = _partidos_test()
    sig = significado.por_votacion()
    vot = {r["votacion"]: r for r in pl.read_parquet(CLEAN / "congreso" / "votaciones.parquet")
           .iter_rows(named=True)}  # fmt: skip
    pos: dict[str, dict[str, str | None]] = {}
    for r in pl.read_parquet(CLEAN / "congreso" / "votos_partido.parquet").iter_rows(named=True):
        pos.setdefault(r["votacion"], {})[r["partido"]] = r["posicion"]

    packs = {}
    for tema in temas():
        t = tema["tema"]
        cands = []
        for vid, s in sig.items():
            if t not in s["temas"] or not significado.util(s):
                continue
            posiciones = {p: pos.get(vid, {}).get(p) for p in partidos}
            v = vot[vid]
            cands.append(
                {
                    "votacion": vid,
                    "fecha": v["fecha"].isoformat(),
                    "iniciativa": " ".join(v["texto_expediente"].split("\n")[0].split()),
                    "significado_si": s["significado_si"],
                    "texto_votado": (s.get("texto_votado") or "")[:MAX_TEXTO_VOTADO],
                    "aprobada": (v["a_favor"] or 0) > (v["en_contra"] or 0),
                    "posiciones": posiciones,
                    "_orden": (
                        s["temas"][0] != t,  # tema principal primero
                        s["relevancia"] != "alta",
                        -division(posiciones),
                        v["fecha"].toordinal() * -1,  # lo reciente primero
                        vid,
                    ),
                }
            )
        cands.sort(key=lambda c: c["_orden"])
        elegidas = [{k: x for k, x in c.items() if k != "_orden"} for c in cands[:MAX_VOTACIONES]]
        packs[t] = {
            "tema": t,
            "nombre": tema["nombre"],
            "descripcion": tema["descripcion"],
            "partidos": partidos,
            "candidatas": len(cands),
            "votaciones": sorted(elegidas, key=lambda c: c["votacion"]),
        }
    return packs


def build_programas(eleccion: str = "generales-2023") -> dict[str, dict]:
    from aqpv import llm
    from aqpv.sources import programas as src

    partidos = _partidos_test()
    con_programa = [
        p["partido"]
        for p in src.programas()
        if p["eleccion"] == eleccion and p["url"] and p["partido"] in partidos
    ]
    regs = llm.Proposals("posiciones_programas").records
    out = {}
    for tema in temas():
        t = tema["tema"]
        propuestas = []
        for partido in con_programa:
            r = regs.get(f"{eleccion}/{partido}/{t}")
            for n, pr in enumerate(r["output"]["propuestas"] if r else [], 1):
                propuestas.append(
                    {"id": f"{partido}-{t}-{n}", "partido": partido, "eleccion": eleccion, **pr}
                )
        out[t] = {
            "tema": t,
            "nombre": tema["nombre"],
            "descripcion": tema["descripcion"],
            "eleccion": eleccion,
            "partidos": con_programa,
            "con_programa": con_programa,
            "sin_postura": [
                p for p in con_programa if not any(x["partido"] == p for x in propuestas)
            ],  # fmt: skip
            "propuestas": propuestas,
        }
    return out


def propuestas() -> dict[str, dict]:
    """id de propuesta -> propuesta (de todos los packs de programas)."""
    return {x["id"]: x for p in load("programas").values() for x in p["propuestas"]}


def write(kind: str, packs: dict[str, dict]) -> None:
    d = PACKS / kind
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob("*.json"):
        if old.stem not in packs:
            old.unlink()
    for name, pack in packs.items():
        path = d / f"{name}.json"
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_text(json.dumps(pack, ensure_ascii=False, indent=1, sort_keys=True) + "\n")
        os.replace(tmp, path)


def load(kind: str) -> dict[str, dict]:
    return {p.stem: json.loads(p.read_text()) for p in sorted((PACKS / kind).glob("*.json"))}


def run(kind: str) -> int:
    packs = {"preguntas": build_preguntas, "programas": build_programas}[kind]()
    write(kind, packs)
    for name, p in packs.items():
        if kind == "programas":
            aviso = f"  sin postura: {', '.join(p['sin_postura'])}" if p["sin_postura"] else ""
            print(f"{name}: {len(p['propuestas'])} propuestas{aviso}")
            continue
        sin = [x for x in p["partidos"] if all(v["posiciones"][x] is None for v in p["votaciones"])]
        aviso = f"  sin votos de: {', '.join(sin)}" if sin else ""
        print(f"{name}: {len(p['votaciones'])} de {p['candidatas']} votaciones{aviso}")
    return 0
