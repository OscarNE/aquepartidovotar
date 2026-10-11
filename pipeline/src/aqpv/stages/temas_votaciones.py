"""Etapa LLM: clasificar cada votación del Congreso por tema y relevancia.

Entrada: data/clean/congreso/votaciones.parquet + data/curated/temas.csv.
Salida: data/proposals/temas_votaciones.jsonl.
"""

from __future__ import annotations

import csv

import polars as pl

from aqpv import llm
from aqpv.paths import CLEAN, CURATED

FIELDS = ["titulo", "texto_expediente", "titulo_subgrupo", "texto_subgrupo"]


def load_temas() -> list[dict]:
    with open(CURATED / "temas.csv", newline="") as f:
        return list(csv.DictReader(f))


def items() -> list[tuple[str, dict]]:
    df = pl.read_parquet(CLEAN / "congreso" / "votaciones.parquet")
    return [(r["votacion"], {k: r[k] for k in FIELDS if r[k]}) for r in df.iter_rows(named=True)]


def run(model: str, limit: int | None, jobs: int, batch_size: int) -> int:
    temas = load_temas()
    taxonomy = "\n".join(f"- {t['tema']}: {t['nombre']} — {t['descripcion']}" for t in temas)
    stage = llm.Stage.load("temas_votaciones", model, {"temas": taxonomy})
    # El esquema no puede listar los ids válidos sin acoplarse a la taxonomía; se valida aquí.
    valid = {t["tema"] for t in temas}

    def validate(entrada: dict, salida: dict) -> str | None:
        fuera = sorted(set(salida["temas"]) - valid)
        return f"temas fuera de la taxonomía: {fuera}" if fuera else None

    stats = llm.run(
        stage, items(), batch_size=batch_size, jobs=jobs, limit=limit, validate=validate
    )
    print(stats)
    return 1 if stats["lotes_fallidos"] else 0
