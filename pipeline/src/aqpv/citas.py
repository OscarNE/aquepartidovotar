"""Citas literales del BOCG: comprobarlas, situarlas en su página y enlazarlas.

El texto de una iniciativa (``clean/iniciativas/textos``) son bloques de boletines, cada
uno con su cabecera y las marcas de página que cruza::

    [BOCG-15-D-291]
    [Página 15]
    6. Luchar contra la ocupación ilegal de viviendas…
    [Página 16]
    …

Una cita es literal si cada uno de sus trozos (separados por "...", "…" o "[…]") aparece
tal cual, en orden y dentro de un mismo bloque. No cuentan los saltos de línea, las
marcas de página ni qué comillas o guiones se usen; las mayúsculas, sí.

La misma cita puede aparecer varias veces: las enmiendas repiten los puntos de la
moción. ``revisar`` es lo que contesta la herramienta de entrega de
``puntos_iniciativas``: según cuántas veces aparezca, acepta, pide elegir una
(``ocurrencia``) enseñando cada una con su contexto, o pide alargarla sin enseñarlas.

``enlace`` monta el enlace al PDF del boletín: la página y un *text fragment* que
Chrome resalta (Firefox, de momento, solo abre la página). El navegador resalta la
PRIMERA coincidencia del documento entero, así que se añaden palabras, y si hace falta
contexto delante, hasta que la primera sea la nuestra; si no se consigue, solo la página.
"""

from __future__ import annotations

import bisect
import re
from dataclasses import dataclass
from urllib.parse import quote

from aqpv.sources.iniciativas import MARCA_PAGINA

_CABECERA = re.compile(r"^\[(BOCG-[^\]]+)\]$")
_ELISION = re.compile(r"\[\s*(?:\.\.\.|…)\s*\]|\(\s*(?:\.\.\.|…)\s*\)|\.\.\.|…")
_BORDES = " \"'«»“”‘’"
# Variantes que no cuentan al comparar. Carácter a carácter: la clave de un texto mide
# lo mismo que el texto, y una posición en una vale en el otro.
_VARIANTES = str.maketrans(dict.fromkeys("'«»“”„‘’‚", '"') | dict.fromkeys("–—‐‑", "-"))

MAX_LISTA = 5  # hasta tantas ocurrencias se enseñan para elegir; con más, alargar
CONTEXTO = 80  # caracteres de contexto a cada lado de una ocurrencia
MAX_PAGINAS = 10  # páginas que se nombran cuando hay demasiadas ocurrencias
SEPARADOR = " […] "  # entre los trozos de una cita al reconstruirla


def clave(s: str) -> str:
    return s.translate(_VARIANTES)


@dataclass(frozen=True)
class Plano:
    """Un texto en una línea (las líneas, unidas por espacios; sin marcas de página) y
    en qué posición empieza cada página."""

    texto: str
    inicios: tuple[int, ...]
    paginas: tuple[int, ...]

    def pagina(self, pos: int) -> int:
        return self.paginas[max(bisect.bisect_right(self.inicios, pos) - 1, 0)]


def plano(lineas: list[str]) -> Plano:
    partes: list[str] = []
    largo = 0
    inicios, paginas = [], []
    for line in lineas:
        if m := MARCA_PAGINA.match(line):
            inicios.append(largo + (1 if partes else 0))
            paginas.append(int(m.group(1)))
        elif line:
            largo += len(line) + (1 if partes else 0)
            partes.append(line)
    return Plano(" ".join(partes), tuple(inicios) or (0,), tuple(paginas) or (1,))


@dataclass(frozen=True)
class Bloque:
    bocg: str
    plano: Plano


def bloques(texto: str) -> list[Bloque]:
    out: list[tuple[str, list[str]]] = []
    for line in texto.split("\n"):
        if m := _CABECERA.match(line):
            out.append((m.group(1), []))
        elif out:
            out[-1][1].append(line)
    return [Bloque(bocg, plano(lineas)) for bocg, lineas in out]


def trozos(cita: str) -> list[str]:
    partes = (" ".join(p.split()).strip(_BORDES) for p in _ELISION.split(cita))
    return [clave(p) for p in partes if p]


@dataclass(frozen=True)
class Ocurrencia:
    bloque: Bloque
    spans: tuple[tuple[int, int], ...]  # posición de cada trozo en el texto del bloque

    @property
    def inicio(self) -> int:
        return self.spans[0][0]

    @property
    def fin(self) -> int:
        return self.spans[-1][1]

    @property
    def pagina(self) -> int:
        return self.bloque.plano.pagina(self.inicio)

    @property
    def literal(self) -> str:
        """La cita tal como está en el boletín."""
        return SEPARADOR.join(self.bloque.plano.texto[a:b] for a, b in self.spans)


def buscar(bs: list[Bloque], ts: list[str]) -> list[Ocurrencia]:
    """Donde aparece el primer trozo seguido, en el mismo bloque, de los demás en orden."""
    out = []
    for b in bs:
        k = clave(b.plano.texto)
        pos = k.find(ts[0])
        while pos != -1:
            spans, fin = [(pos, pos + len(ts[0]))], pos + len(ts[0])
            for t in ts[1:]:
                q = k.find(t, fin)
                if q == -1:
                    break
                spans.append((q, q + len(t)))
                fin = q + len(t)
            else:
                out.append(Ocurrencia(b, tuple(spans)))
            pos = k.find(ts[0], pos + 1)
    return out


def _corto(s: str, n: int = 60) -> str:
    return s if len(s) <= n else s[: n - 1] + "…"


def _no_literal(bs: list[Bloque], t: str) -> str:
    """Hasta dónde coincide el trozo y cómo sigue el texto: para corregir sin tener que
    devolver el texto entero."""
    claves = [(b, clave(b.plano.texto)) for b in bs]
    palabras = t.split(" ")
    lo, hi = 0, len(palabras)  # lo: cuántas palabras del principio sí aparecen
    while lo < hi:
        mid = (lo + hi + 1) // 2
        p = " ".join(palabras[:mid])
        if any(p in k for _, k in claves):
            lo = mid
        else:
            hi = mid - 1
    if lo == 0:
        return f"el trozo «{_corto(t)}» no aparece en el texto: cópialo literalmente del `texto`"
    p = " ".join(palabras[:lo])
    b, k = next((b, k) for b, k in claves if p in k)
    fin = k.find(p) + len(p)
    sigue = b.plano.texto[fin : fin + 50].strip()
    return (
        f"el trozo «{_corto(t)}» no aparece literal: coincide hasta «…{p[-50:]}» y ahí el "
        f"texto sigue «{sigue}…». Cópialo tal cual; para saltarte una parte, usa «...»"
    )


def _contexto(o: Ocurrencia) -> str:
    t = o.bloque.plano.texto
    antes = t[max(o.inicio - CONTEXTO, 0) : o.inicio]
    despues = t[o.fin : o.fin + CONTEXTO]
    return f"«…{antes}⟦{_corto(t[o.inicio : o.fin], 40)}⟧{despues}…»"


def ocurrencias(texto: str, cita: str) -> tuple[list[Ocurrencia], str | None]:
    """(ocurrencias, error). Sin error y sin ocurrencias: la cita está vacía."""
    ts = trozos(cita)
    if not ts:
        return [], None
    bs = bloques(texto)
    for t in ts:
        if not any(t in clave(b.plano.texto) for b in bs):
            return [], _no_literal(bs, t)
    occ = buscar(bs, ts)
    if not occ:
        return [], (
            "cada trozo aparece, pero no en ese orden dentro de un mismo bloque [BOCG-…]: "
            "cita trozos de un solo bloque y en el orden del texto"
        )
    return occ, None


def revisar(texto: str, cita: str, ocurrencia: int | None) -> str | None:
    """Lo que se contesta al modelo sobre una cita, o None si vale."""
    occ, error = ocurrencias(texto, cita)
    if error or not occ:
        return error
    n = len(occ)
    if n == 1:
        if ocurrencia not in (None, 1):
            return f"`ocurrencia` {ocurrencia} no existe: la cita aparece una sola vez; quítala"
        return None
    if n <= MAX_LISTA:
        if ocurrencia is not None and 1 <= ocurrencia <= n:
            return None
        lista = "\n".join(
            f"  #{i} · {o.bloque.bocg} p. {o.pagina} · {_contexto(o)}" for i, o in enumerate(occ, 1)
        )
        mal = f"`ocurrencia` {ocurrencia} no existe. " if ocurrencia is not None else ""
        return (
            f"{mal}la cita aparece {n} veces en el texto; di en `ocurrencia` el número de la "
            f"que se votó (o alarga la cita hasta que sea única):\n{lista}"
        )
    sitios = list(dict.fromkeys(f"{o.bloque.bocg} p. {o.pagina}" for o in occ))
    resto = ", …" if len(sitios) > MAX_PAGINAS else ""
    return (
        f"la cita aparece {n} veces en el texto ({', '.join(sitios[:MAX_PAGINAS])}{resto}): "
        f"alárgala con el texto que la rodea hasta que aparezca {MAX_LISTA} veces o menos"
    )


def localizar(texto: str, cita: str, ocurrencia: int | None) -> Ocurrencia | None:
    """La ocurrencia que se votó, si la cita es válida (``revisar`` la acepta)."""
    if revisar(texto, cita, ocurrencia) is not None:
        return None
    occ, _ = ocurrencias(texto, cita)
    if not occ:
        return None
    return occ[(ocurrencia or 1) - 1]


# --- Enlace -------------------------------------------------------------------------

PALABRAS = (4, 8, 16)  # palabras de inicio y de fin que se prueban, de menos a más
MAX_CONTEXTO = 30  # palabras de contexto delante o detrás, como mucho


# El PDF y el HTML del boletín no ponen las mismas comillas y rayas (el HTML 'El
# Congreso…', el PDF «El Congreso…»), y el navegador no las iguala: un término del
# enlace no puede llevarlas.
_SIN_EQUIVALENTE = set("\"'«»“”„‘’‚–—‐‑")


def _termino(s: str) -> str:
    return quote(s, safe="").replace("-", "%2D")


def _resaltado(
    hay: str, inicio: str, fin: str | None, prefijo: str | None, sufijo: str | None
) -> tuple[int, int]:
    """Lo que resalta el navegador: el primer ``prefijo inicio … fin`` seguido de
    ``sufijo``; si el sufijo no sigue, prueba la siguiente coincidencia. (-1, -1) si no
    hay ninguna."""
    p = f"{prefijo} " if prefijo else ""
    desde = 0
    while (s := hay.find(p + inicio, desde)) != -1:
        a = s + len(p)
        if fin:
            e = hay.find(fin, a + len(inicio))
            if e == -1:
                return -1, -1
            b = e + len(fin)
        else:
            b = a + len(inicio)
        if not sufijo or hay.startswith(f" {sufijo}", b):
            return a, b
        desde = s + 1
    return -1, -1


def fragmento(boletin: str, a: int, b: int) -> str | None:
    """``text=…`` que hace que lo que resalta el navegador en ``boletin`` sea [a, b):
    el mínimo de palabras de la cita y, si hace falta, de contexto delante o detrás."""
    # El navegador no distingue mayúsculas; si pasarlo a minúsculas cambia la longitud
    # (pasa con alguna letra rara), las posiciones dejarían de valer: se compara sin.
    minus = len(boletin.lower()) == len(boletin)

    def norm(s: str | None) -> str | None:
        return None if s is None else clave(s.lower() if minus else s)

    hay = norm(boletin) or ""
    palabras = boletin[a:b].split(" ")
    antes = boletin[:a].split(" ")[:-1]
    despues = boletin[b:].split(" ")[1:]
    for k in range(0, MAX_CONTEXTO + 1):
        contextos: list[tuple[str | None, str | None]] = [] if k else [(None, None)]
        if k and len(antes) >= k:
            contextos.append((" ".join(antes[-k:]), None))
        if k and len(despues) >= k:
            contextos.append((None, " ".join(despues[:k])))
        for prefijo, sufijo in contextos:
            for n in (*(n for n in PALABRAS if 2 * n < len(palabras)), None):
                inicio = " ".join(palabras[:n] if n else palabras)
                fin = " ".join(palabras[-n:]) if n else None
                terms = (inicio, fin, prefijo, sufijo)
                if any(_SIN_EQUIVALENTE & set(t) for t in terms if t):
                    continue
                claves = (norm(inicio) or "", norm(fin), norm(prefijo), norm(sufijo))
                if _resaltado(hay, *claves) == (a, b):
                    terminos = [_termino(inicio)] + ([_termino(fin)] if fin else [])
                    if prefijo:
                        terminos.insert(0, _termino(prefijo) + "-")
                    if sufijo:
                        terminos.append("-" + _termino(sufijo))
                    return "text=" + ",".join(terminos)
    return None


def resaltar(url: str, documento: str, a: int, b: int) -> str:
    """``url`` (ya con ``#page=N``) con el text fragment de [a, b) de ``documento``, si
    se puede."""
    frag = fragmento(documento, a, b)
    return f"{url}:~:{frag}" if frag else url


def enlace(pdf: str, boletin: Plano, o: Ocurrencia) -> str:
    """PDF en la página de la cita y, si se puede, con la cita resaltada."""
    url = f"{pdf}#page={o.pagina}"
    # El bloque es un trozo seguido del boletín: el bloque hasta el final de la cita
    # sitúa la cita en el boletín entero aunque la cita se repita.
    pos = boletin.texto.find(o.bloque.plano.texto[: o.fin])
    if pos == -1:
        return url
    a = pos + o.inicio
    return resaltar(url, boletin.texto, a, a + (o.fin - o.inicio))


# --- Programas -----------------------------------------------------------------------

_SEPARADORES = re.compile(r"[\s•●▪◦·]+")


def en_paginas(paginas: list[str], pagina: int, cita: str) -> tuple[str, int, int] | None:
    """(documento, inicio, fin) de una cita de programa en el texto entero del
    programa (sus páginas, unidas por espacios). La cita se comprobó sin distinguir
    mayúsculas, comillas, guiones ni espacios, en su página o en la siguiente
    (``stages.posiciones``): se busca igual, palabra a palabra."""
    documento = " ".join(paginas)
    desde = sum(len(p) + 1 for p in paginas[: pagina - 1])
    hasta = desde + sum(len(p) + 1 for p in paginas[pagina - 1 : pagina + 1])
    palabras = [w for w in _SEPARADORES.split(clave(cita.casefold())) if w]
    if not palabras:
        return None
    patron = re.compile(r"[\s•●▪◦·]+".join(map(re.escape, palabras)), re.I)
    m = patron.search(clave(documento), desde, hasta)
    return (documento, m.start(), m.end()) if m else None
