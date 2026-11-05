"""Declaraciones de principios de las corrientes ideológicas, según data/curated/corrientes.csv.

Una corriente es una organización transnacional activa, de partidos o de militantes, con
una declaración de principios propia (ver docs/data-architecture.md, "Corrientes"). Su
texto es como se describe a sí misma: el perfil ideológico del visitante se mide contra él.

Clave en data/raw/corrientes: ``<corriente>``. Se descarga una vez (inmutable): las webs
cambian a menudo por cosas que no son la declaración (menús, noticias) y cada cambio
sería una captura nueva. Si la organización aprueba una versión nueva, se cambia la URL
en el CSV: una URL distinta de la de la última captura se vuelve a descargar.
"""

from __future__ import annotations

import csv
from pathlib import Path

from aqpv.http import Http
from aqpv.paths import CURATED
from aqpv.raw import RawStore

FORMATOS = {"pdf": ".pdf", "html": ".html"}


def corrientes(path: Path = CURATED / "corrientes.csv") -> list[dict]:
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def fetch(store: RawStore, http: Http) -> dict[str, str]:
    """corriente -> 'nuevo' | 'ya estaba' | 'error: …'. Un fallo no para las demás."""
    out = {}
    for c in corrientes():
        formato = c["formato"]

        def get(url: str, formato: str = formato) -> bytes:
            content = http.get(url)
            if formato == "pdf" and not content.startswith(b"%PDF"):
                raise ValueError(f"no devolvió un PDF ({content[:60]!r})")
            return content

        try:
            ultima = store.latest(c["corriente"])
            otra_url = ultima is not None and ultima.url != c["url"]
            _, new = store.fetch(c["corriente"], c["url"], get, FORMATOS[formato],
                                 mutable=otra_url)  # fmt: skip
            out[c["corriente"]] = "nuevo" if new else "ya estaba"
        except Exception as e:  # una web caída no impide bajar las demás
            out[c["corriente"]] = f"error: {e}"
    return out
