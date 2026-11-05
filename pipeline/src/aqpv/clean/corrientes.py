"""data/raw/corrientes -> data/clean/corrientes/paginas.parquet: el texto de cada
declaración, por páginas. Determinista.

Un PDF da una fila por página, normalizada como los programas (``programas.normalizar``)
para poder buscar citas literales. Una página web es una sola "página": su texto
visible, sin scripts, estilos, menús, cabecera ni pie (lo que haya fuera de esas
etiquetas, como un menú hecho con ``div``, se queda: el modelo solo cita la declaración).
"""

from __future__ import annotations

from html.parser import HTMLParser

import polars as pl

from aqpv.clean.programas import normalizar, paginas
from aqpv.paths import CLEAN
from aqpv.raw import RawStore
from aqpv.sources import corrientes as src

OUT = CLEAN / "corrientes"
MIN_CARACTERES = 500  # menos que esto: la captura no tiene la declaración (¿una portada?)

_FUERA = {"script", "style", "noscript", "svg", "nav", "header", "footer", "form", "template"}
_BLOQUE = {"p", "div", "br", "li", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "section",
           "article", "blockquote", "ul", "ol", "table"}  # fmt: skip


class _Texto(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.partes: list[str] = []
        self._fuera = 0

    def handle_starttag(self, tag, attrs):
        if tag in _FUERA:
            self._fuera += 1
        elif tag in _BLOQUE:
            self.partes.append("\n")

    def handle_endtag(self, tag):
        if tag in _FUERA:
            self._fuera = max(self._fuera - 1, 0)
        elif tag in _BLOQUE:
            self.partes.append("\n")

    def handle_data(self, data):
        if not self._fuera:
            self.partes.append(data)


def texto_html(html: str) -> str:
    p = _Texto()
    p.feed(html)
    return normalizar("".join(p.partes))


def run() -> int:
    store = RawStore("corrientes")
    filas, cortas = [], []
    for c in src.corrientes():
        k = c["corriente"]
        if not store.is_present(k):
            print(f"{k}: no está en raw; ejecuta `aqpv fetch corrientes`")
            continue
        contenido = store.read(k)
        ps = paginas(contenido) if c["formato"] == "pdf" else [texto_html(contenido.decode())]
        chars = sum(len(x) for x in ps)
        if chars < MIN_CARACTERES:
            cortas.append(k)
        print(f"{k}: {len(ps)} páginas, {chars} caracteres")
        filas += [{"corriente": k, "pagina": i, "texto": t} for i, t in enumerate(ps, 1)]
    OUT.mkdir(parents=True, exist_ok=True)
    schema = {"corriente": pl.String, "pagina": pl.Int64, "texto": pl.String}
    pl.DataFrame(filas, schema=schema).write_parquet(OUT / "paginas.parquet")
    if cortas:
        print(f"Con menos de {MIN_CARACTERES} caracteres (revisar la captura): {', '.join(cortas)}")
    return 0
