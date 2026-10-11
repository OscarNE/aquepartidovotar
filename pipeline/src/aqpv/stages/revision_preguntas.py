"""Etapas LLM de revisión de preguntas candidatas: claridad, neutralidad, relevancia,
respuestas y duplicados entre temas. Un solo elemento con todo el conjunto: los
duplicados solo se ven con todas delante.

Dos etapas con el mismo prompt, para que no haya ciclos:

- ``revision-preguntas`` revisa las candidatas ORIGINALES. Sus problemas alimentan
  ``reformular-preguntas``.
- ``revision-final`` revisa el conjunto final (originales con las reformuladas en su
  lugar). Es la que usa la selección.
"""

from __future__ import annotations

from aqpv import llm

ITEM = "candidatas"
PROMPT = "revision_preguntas"


def items(pool: dict[str, tuple[dict, dict]]) -> list[tuple[str, dict]]:
    cands = [
        {
            "id": q["id"],
            "tema": r["id"],
            "texto": q["texto"],
            "contexto": q["contexto"],
            "respuestas": [a["texto"] for a in q["respuestas"]],
        }  # fmt: skip
        for q, r in sorted(pool.values(), key=lambda x: x[0]["id"])
    ]
    return [(ITEM, {"candidatas": cands})]


def validate(entrada: dict, salida: dict) -> str | None:
    enviadas = {c["id"] for c in entrada["candidatas"]}
    devueltas = [r["id"] for r in salida["revisiones"]]
    if set(devueltas) != enviadas or len(devueltas) != len(enviadas):
        faltan, sobran = sorted(enviadas - set(devueltas)), sorted(set(devueltas) - enviadas)
        return f"revisiones distintas de las candidatas (faltan {faltan}, sobran {sobran})"
    return None


def revisiones(stage: str = "revision_preguntas") -> dict[str, dict]:
    r = llm.Proposals(stage).records.get(ITEM)
    return {x["id"]: x for x in r["output"]["revisiones"]} if r else {}


def _run(stage_name: str, pool, model: str, limit: int | None) -> int:
    stage = llm.Stage.load(stage_name, model, prompt=PROMPT)
    stats = llm.run(stage, items(pool), batch_size=1, jobs=1, limit=limit, validate=validate)
    print(stats)
    return 1 if stats["lotes_fallidos"] else 0


def run(model: str, limit: int | None, jobs: int, batch_size: int) -> int:
    from aqpv.stages.preguntas import candidatas

    return _run("revision_preguntas", candidatas(), model, limit)


def run_final(model: str, limit: int | None, jobs: int, batch_size: int) -> int:
    from aqpv.stages.preguntas import candidatas_finales

    return _run("revision_final", candidatas_finales(), model, limit)
