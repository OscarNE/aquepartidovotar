"""Etapa LLM: reformular las candidatas que la revisión suspendió (claridad o
neutralidad bajas, respuestas no excluyentes), con los problemas que señaló.

Entrada: data/proposals/preguntas.jsonl + revision_preguntas.jsonl + packs.
Salida: data/proposals/reformular_preguntas.jsonl. La reformulada sustituye a la
original en ``preguntas.candidatas_finales()``.
"""

from __future__ import annotations

from aqpv import llm, packs
from aqpv.stages import preguntas
from aqpv.stages.revision_preguntas import revisiones

MIN_CALIDAD = 4


def suspendida(rev: dict) -> bool:
    return (
        rev["claridad"] < MIN_CALIDAD
        or rev["neutralidad"] < MIN_CALIDAD
        or not rev["respuestas_ok"]
    )


def items() -> list[tuple[str, dict]]:
    revs = revisiones("revision_preguntas")
    pks = packs.load("preguntas")
    out = []
    for qid, (q, r) in sorted(preguntas.candidatas().items()):
        rev = revs.get(qid)
        if rev is None or not suspendida(rev):
            continue
        out.append(
            (
                qid,
                {
                    "tema": r["id"],
                    "pregunta": q,
                    "revision": {
                        k: rev[k] for k in ("claridad", "neutralidad", "respuestas_ok", "problemas")
                    },  # fmt: skip
                    "votaciones": pks[r["id"]]["votaciones"],
                },
            )
        )
    return out


def validate(entrada: dict, salida: dict) -> str | None:
    # llm.run ya comprobó que el id devuelto es el enviado, y lo quita de la salida.
    return preguntas.validate(entrada, {"preguntas": [{**salida, "id": entrada["pregunta"]["id"]}]})


def reformuladas() -> dict[str, dict]:
    """id -> registro, solo los que siguen al día con su entrada actual."""
    props = llm.Proposals("reformular_preguntas")
    return {
        i: props.records[i]
        for i, x in items()
        if i in props.records and props.records[i]["input_sha"] == llm.sha(x)
    }


def run(model: str, limit: int | None, jobs: int, batch_size: int) -> int:
    stage = llm.Stage.load("reformular_preguntas", model)
    stats = llm.run(stage, items(), batch_size=1, jobs=jobs, limit=limit, validate=validate)
    print(stats)
    return 1 if stats["lotes_fallidos"] else 0
