"""Etapa LLM: revisar todas las preguntas candidatas a la vez (claridad, neutralidad,
respuestas y duplicados entre temas). Un solo elemento: los duplicados solo se ven
con el conjunto delante.

Entrada: data/proposals/preguntas.jsonl. Salida: data/proposals/revision_preguntas.jsonl.
"""

from __future__ import annotations

from aqpv import llm
from aqpv.stages.preguntas import candidatas

ITEM = "candidatas"


def items() -> list[tuple[str, dict]]:
    cands = [
        {
            "id": q["id"],
            "tema": r["id"],
            "texto": q["texto"],
            "contexto": q["contexto"],
            "respuestas": [a["texto"] for a in q["respuestas"]],
        }  # fmt: skip
        for q, r in sorted(candidatas().values(), key=lambda x: x[0]["id"])
    ]
    return [(ITEM, {"candidatas": cands})]


def validate(entrada: dict, salida: dict) -> str | None:
    enviadas = {c["id"] for c in entrada["candidatas"]}
    devueltas = [r["id"] for r in salida["revisiones"]]
    if set(devueltas) != enviadas or len(devueltas) != len(enviadas):
        faltan, sobran = sorted(enviadas - set(devueltas)), sorted(set(devueltas) - enviadas)
        return f"revisiones distintas de las candidatas (faltan {faltan}, sobran {sobran})"
    return None


def revisiones() -> dict[str, dict]:
    r = llm.Proposals("revision_preguntas").records.get(ITEM)
    return {x["id"]: x for x in r["output"]["revisiones"]} if r else {}


def run(model: str, limit: int | None, jobs: int, batch_size: int) -> int:
    stage = llm.Stage.load("revision_preguntas", model)
    stats = llm.run(stage, items(), batch_size=1, jobs=1, limit=limit, validate=validate)
    print(stats)
    return 1 if stats["lotes_fallidos"] else 0
