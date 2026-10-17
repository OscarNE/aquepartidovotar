"""data/raw/programas -> data/clean/programas/paginas.parquet: el texto de cada página.
Determinista.

El texto se normaliza (``normalizar``) para que una cita copiada del programa se pueda
buscar tal cual: NFKC, guiones de partición de línea unidos y espacios colapsados.
"""

from __future__ import annotations

import io
import logging
import re
import unicodedata

import polars as pl
from pypdf import PdfReader

from aqpv.paths import CLEAN
from aqpv.raw import RawStore
from aqpv.sources import programas as src

OUT = CLEAN / "programas"
# pypdf avisa de fuentes que no sabe interpretar del todo; el texto sale bien igual.
logging.getLogger("pypdf").setLevel(logging.ERROR)


def normalizar(texto: str) -> str:
    t = unicodedata.normalize("NFKC", texto)
    t = re.sub(r"(\w)-\s*\n\s*(\w)", r"\1\2", t)  # palabra par-\ntida
    t = t.replace("­", "")  # guion blando
    return re.sub(r"\s+", " ", t).strip()


def paginas(pdf: bytes) -> list[str]:
    return [normalizar(p.extract_text() or "") for p in PdfReader(io.BytesIO(pdf)).pages]


def run() -> int:
    store = RawStore("programas")
    filas = []
    for p in src.programas():
        if not p["url"]:
            continue
        clave = src.clave(p)
        if not store.is_present(clave):
            print(f"{clave}: no está en raw; ejecuta `aqpv fetch programas`")
            return 1
        ps = paginas(store.read(clave))
        vacias = sum(not x for x in ps)
        chars = sum(len(x) for x in ps)
        print(f"{clave}: {len(ps)} páginas, {chars} caracteres, {vacias} sin texto")
        filas += [
            {"eleccion": p["eleccion"], "partido": p["partido"], "pagina": i, "texto": t}
            for i, t in enumerate(ps, 1)
        ]
    OUT.mkdir(parents=True, exist_ok=True)
    pl.DataFrame(filas).write_parquet(OUT / "paginas.parquet")
    return 0
