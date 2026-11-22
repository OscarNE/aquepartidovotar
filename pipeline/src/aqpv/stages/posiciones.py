"""Etapa LLM: las posturas de cada partido por tema, sacadas de su programa electoral.

Entrada: data/clean/programas/paginas.parquet (``aqpv clean programas``) y los temas.
Salida: data/proposals/posiciones_programas.jsonl, un registro por (elección, partido,
tema) con ``propuestas``: resumen, cita literal y página.

El programa entero va como contexto compartido (``llm.CONTEXTO``): se cachea una vez por
partido y los temas lo leen a precio de caché. Cada cita se comprueba al entregar: tiene
que estar, literal, en la página que dice (o en la siguiente, si cruza de página); si no,
el modelo la corrige en la misma conversación. Ninguna cita inventada llega a proposals.
"""

from __future__ import annotations

import re
import unicodedata

import polars as pl

from aqpv import llm, packs
from aqpv.paths import CLEAN
from aqpv.sources import programas as src

TEMAS_POR_LLAMADA = 4


def canon(texto: str) -> str:
    """Forma de comparar citas: sin diferencias de comillas, guiones, espacios ni
    mayúsculas."""
    t = unicodedata.normalize("NFKC", texto).casefold()
    t = re.sub(r"[‘’´`]", "'", t)
    t = re.sub(r"[“”«»]", '"', t)
    t = re.sub(r"[‐‑‒–—−]", "-", t)
    t = re.sub(r"[•●▪◦·]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def _paginas(eleccion: str) -> dict[str, list[str]]:
    """partido -> textos de sus páginas (índice 0 = página 1)."""
    d = pl.read_parquet(CLEAN / "programas" / "paginas.parquet").filter(
        pl.col("eleccion") == eleccion
    )
    out: dict[str, list[str]] = {}
    for r in d.sort(["partido", "pagina"]).iter_rows(named=True):
        out.setdefault(r["partido"], []).append(r["texto"])
    return out


def _contexto(titulo: str, paginas: list[str]) -> str:
    cuerpo = "\n".join(f"[p. {i}] {t}" for i, t in enumerate(paginas, 1))
    return f"Programa electoral: {titulo}\n\n{cuerpo}"


def items(eleccion: str | None = None) -> list[tuple[str, dict]]:
    """Los (partido, tema) de la elección que dice el test de programas (su test.toml)."""
    eleccion = eleccion or packs.eleccion_programas()
    paginas = _paginas(eleccion)
    out = []
    for p in src.programas():
        if p["eleccion"] != eleccion or not p["url"] or p["partido"] not in paginas:
            continue
        ctx = _contexto(p["titulo"], paginas[p["partido"]])
        for t in packs.temas():
            out.append(
                (
                    f"{eleccion}/{p['partido']}/{t['tema']}",
                    {"nombre": t["nombre"], "descripcion": t["descripcion"], llm.CONTEXTO: ctx},
                )
            )
    return out


def _paginas_de_contexto(ctx: str) -> list[str]:
    partes = re.split(r"\n\[p\. (\d+)\] ", "\n" + ctx.split("\n\n", 1)[1])
    return [canon(t) for t in partes[2::2]]


def validar(entrada: dict, salida: dict) -> str | None:
    paginas = _paginas_de_contexto(entrada[llm.CONTEXTO])
    errores = []
    for n, pr in enumerate(salida["propuestas"], 1):
        i = pr["pagina"]
        if not 1 <= i <= len(paginas):
            errores.append(f"propuesta {n}: la página {i} no existe (hay {len(paginas)})")
            continue
        cita = canon(pr["cita"])
        cerca = " ".join(paginas[i - 1 : i + 1])  # la página y la siguiente
        if cita not in cerca:
            errores.append(
                f"propuesta {n}: la cita no está literal en la página {i}; cópiala exacta "
                f"o quita la propuesta"
            )
    return "; ".join(errores) or None


def run(model: str, limit: int | None, jobs: int, batch_size: int) -> int:
    stage = llm.Stage.load("posiciones_programas", model)
    s = llm.run(stage, items(), batch_size=batch_size, jobs=jobs, limit=limit,
                validate=validar)  # fmt: skip
    regs = llm.Proposals("posiciones_programas").records
    n = sum(len(r["output"]["propuestas"]) for r in regs.values())
    print(f"{n} propuestas en {len(regs)} (partido, tema)")
    return 1 if s["lotes_fallidos"] else 0
