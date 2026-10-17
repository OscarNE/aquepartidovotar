"""Programas electorales: un PDF por partido y elección, según data/curated/programas.csv.

Clave en data/raw/programas: ``<eleccion>/<partido>``. Un programa publicado no cambia:
se descarga una vez (inmutable). Si sale uno nuevo (p. ej. para el 29-N), es otra
elección y otra clave.
"""

from __future__ import annotations

import csv
from pathlib import Path

from aqpv.http import Http
from aqpv.paths import CURATED
from aqpv.raw import RawStore


def programas(path: Path = CURATED / "programas.csv") -> list[dict]:
    """Las filas con programa (las de url vacía son partidos sin programa propio)."""
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def clave(p: dict) -> str:
    return f"{p['eleccion']}/{p['partido']}"


def fetch(store: RawStore, http: Http) -> dict[str, str]:
    """clave -> 'nuevo' | 'ya estaba' | 'sin programa'."""
    out = {}
    for p in programas():
        if not p["url"]:
            out[clave(p)] = "sin programa"
            continue

        def get(url: str) -> bytes:
            content = http.get(url)
            if not content.startswith(b"%PDF"):
                raise ValueError(f"{url} no devolvió un PDF ({content[:60]!r})")
            return content

        _, new = store.fetch(clave(p), p["url"], get, ".pdf")
        out[clave(p)] = "nuevo" if new else "ya estaba"
    return out
