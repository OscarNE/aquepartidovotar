"""Qué significa cada votación, juntando las dos etapas LLM que lo responden.

Para una votación que esté en las dos, manda ``puntos_iniciativas`` (vio el texto del
BOCG); si no, ``temas_votaciones``.
"""

from __future__ import annotations

from pathlib import Path

from aqpv import llm


def por_votacion(root: Path = llm.PROPOSALS) -> dict[str, dict]:
    out = {r["id"]: {**r["output"], "fuente": "temas_votaciones", "fiable": None}
           for r in llm.Proposals("temas_votaciones", root).records.values()}  # fmt: skip
    for r in llm.Proposals("puntos_iniciativas", root).records.values():
        for v in r["output"]["votaciones"]:
            datos = {k: x for k, x in v.items() if k != "votacion"}
            out[v["votacion"]] = {**datos, "fuente": "puntos_iniciativas", "iniciativa": r["id"]}
    return out


def util(s: dict) -> bool:
    """Sirve para el test: expresa postura, es relevante y se sabe qué se votó."""
    return (
        not s["procedimental"]
        and s["relevancia"] != "baja"
        and s.get("fiable") is not False
        and not s["significado_si"].startswith("No se puede saber")
    )
