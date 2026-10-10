"""Etapa LLM: qué significa cada votación de una PNL o moción, con el texto del BOCG.

Complementa ``temas_votaciones``: allí el LLM solo ve "Punto 3"; aquí ve el texto de
la iniciativa, sus enmiendas y el texto aprobado. Un elemento por iniciativa, con
todas sus votaciones, para no repetir el texto en cada una.

Entrada: data/clean/congreso/votaciones + data/clean/iniciativas/*.
Salida: data/proposals/puntos_iniciativas.jsonl.
"""

from __future__ import annotations

import polars as pl

from aqpv import llm
from aqpv.paths import CLEAN
from aqpv.stages.temas_votaciones import load_temas

MAX_TEXTO = 40_000  # caracteres; los boletines con muchas enmiendas se recortan


def items() -> list[tuple[str, dict]]:
    votaciones = pl.read_parquet(CLEAN / "congreso" / "votaciones.parquet")
    d = CLEAN / "iniciativas"
    enlaces = pl.read_parquet(d / "votacion_iniciativa.parquet").drop_nulls("iniciativa")
    inis = {
        r["iniciativa"]: r for r in pl.read_parquet(d / "iniciativas.parquet").iter_rows(named=True)
    }
    textos = {
        r["iniciativa"]: r["texto"]
        for r in pl.read_parquet(d / "textos.parquet").iter_rows(named=True)
    }
    por_ini: dict[str, list[dict]] = {}
    for r in enlaces.join(votaciones, on="votacion").sort("votacion").iter_rows(named=True):
        lineas = r["texto_expediente"].split("\n", 1)
        por_ini.setdefault(r["iniciativa"], []).append(
            {
                "votacion": r["votacion"],
                "expediente": lineas[1].strip() if len(lineas) > 1 else "",
                "subgrupo": " ".join(x for x in (r["titulo_subgrupo"], r["texto_subgrupo"]) if x),
            }
        )
    out = []
    for ini_id, vs in sorted(por_ini.items()):
        texto = textos.get(ini_id, "")
        if not texto:
            continue
        if len(texto) > MAX_TEXTO:
            texto = texto[:MAX_TEXTO] + "\n[… texto recortado …]"
        i = inis[ini_id]
        out.append(
            (
                ini_id,
                {
                    "tipo": i["tipo"],
                    "titulo": i["titulo"],
                    "autor": i["autor"],
                    "texto": texto,
                    "votaciones": vs,
                },
            )  # fmt: skip
        )
    return out


def run(model: str, limit: int | None, jobs: int, batch_size: int) -> int:
    temas = load_temas()
    taxonomy = "\n".join(f"- {t['tema']}: {t['nombre']} — {t['descripcion']}" for t in temas)
    stage = llm.Stage.load("puntos_iniciativas", model, {"temas": taxonomy})
    its = items()
    stats = llm.run(stage, its, batch_size=batch_size, jobs=jobs, limit=limit)

    valid = {t["tema"] for t in temas}
    esperadas = {i: {v["votacion"] for v in x["votaciones"]} for i, x in its}
    problemas = []
    for r in llm.Proposals("puntos_iniciativas").records.values():
        devueltas = {v["votacion"] for v in r["output"]["votaciones"]}
        if r["id"] in esperadas and devueltas != esperadas[r["id"]]:
            problemas.append(f"  {r['id']}: votaciones devueltas distintas de las enviadas")
        for v in r["output"]["votaciones"]:
            problemas += [f"  {v['votacion']}: tema fuera de la taxonomía: {t!r}"
                          for t in v["temas"] if t not in valid]  # fmt: skip
    print("\n".join(problemas))
    print(stats)
    return 1 if stats["lotes_fallidos"] or problemas else 0
