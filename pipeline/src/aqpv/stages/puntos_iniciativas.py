"""Etapa LLM: qué significa cada votación de una PNL o moción, con el texto del BOCG.

Complementa ``temas_votaciones``: allí el LLM solo ve "Punto 3"; aquí ve el texto de
la iniciativa, sus enmiendas y el texto aprobado. Un elemento por iniciativa, con
todas sus votaciones, para no repetir el texto en cada una.

Entrada: data/clean/congreso/votaciones + data/clean/iniciativas/*.
Salida: data/proposals/puntos_iniciativas.jsonl.

``texto_votado`` tiene que ser una cita literal del texto recibido: la entrega la
comprueba con ``aqpv.citas`` y, si aparece varias veces, pide al modelo que diga cuál
se votó (``ocurrencia``). Con eso la web enlaza la cita a su página del boletín.
"""

from __future__ import annotations

from pathlib import Path

import polars as pl

from aqpv import citas, llm
from aqpv.paths import CLEAN
from aqpv.stages.temas_votaciones import load_temas

MAX_TEXTO = 40_000  # caracteres; los boletines con muchas enmiendas se recortan
MAX_ERRORES = 6_000  # caracteres de errores de citas por iniciativa en cada respuesta


def items(clean: Path = CLEAN) -> list[tuple[str, dict]]:
    votaciones = pl.read_parquet(clean / "congreso" / "votaciones.parquet")
    d = clean / "iniciativas"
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


def validar(temas_validos: set[str]):
    def validate(entrada: dict, salida: dict) -> str | None:
        enviadas = {v["votacion"] for v in entrada["votaciones"]}
        devueltas = [v["votacion"] for v in salida["votaciones"]]
        if set(devueltas) != enviadas or len(devueltas) != len(enviadas):
            faltan, sobran = sorted(enviadas - set(devueltas)), sorted(set(devueltas) - enviadas)
            return f"votaciones distintas de las enviadas (faltan {faltan}, sobran {sobran})"
        fuera = sorted({t for v in salida["votaciones"] for t in v["temas"]} - temas_validos)
        if fuera:
            return f"temas fuera de la taxonomía: {fuera}"
        return errores_citas(entrada["texto"], salida["votaciones"])

    return validate


def errores_citas(texto: str, votaciones: list[dict]) -> str | None:
    """Los errores de las citas, enteros y hasta MAX_ERRORES caracteres: los que no
    caben se anuncian, y salen en la siguiente entrega."""
    errores = [
        f"{v['votacion']}: texto_votado: {e}"
        for v in votaciones
        if (e := citas.revisar(texto, v["texto_votado"], v.get("ocurrencia")))
    ]
    out, largo = [], 0
    for e in errores:
        if out and largo + len(e) > MAX_ERRORES:
            out.append(f"(y {len(errores) - len(out)} votaciones más con la cita mal: "
                       "corrige estas y te las diré al volver a entregar)")  # fmt: skip
            break
        out.append(e)
        largo += len(e)
    return "\n".join(out) or None


def run(model: str, limit: int | None, jobs: int, batch_size: int) -> int:
    temas = load_temas()
    taxonomy = "\n".join(f"- {t['tema']}: {t['nombre']} — {t['descripcion']}" for t in temas)
    stage = llm.Stage.load("puntos_iniciativas", model, {"temas": taxonomy})
    validate = validar({t["tema"] for t in temas})
    stats = llm.run(
        stage, items(), batch_size=batch_size, jobs=jobs, limit=limit, validate=validate
    )
    print(stats)
    return 1 if stats["lotes_fallidos"] else 0
