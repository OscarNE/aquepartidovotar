"""Iniciativas del Congreso (PNL de Pleno y mociones) y su texto en el BOCG.

Las votaciones por puntos de PNL y mociones solo dicen "Punto 3": el texto de cada
punto está en el Boletín Oficial de las Cortes Generales, serie D. El camino
(comprobado en octubre de 2026):

1. Listado: el buscador de iniciativas (``filtrarListado``, POST) filtrado por tipo
   devuelve id (``162/000091``), título, autor y fechas, 25 por página.
2. Ficha de la iniciativa: enlaza los boletines donde se publicó, con
   ``_publicaciones_id_texto=(BOCG-15-D-150.CODI.)``.
3. Texto íntegro del boletín en HTML: contiene el texto presentado, las enmiendas y
   el texto aprobado, bajo el número de expediente.

Listados: mutables (se vuelven a pedir). Fichas y boletines: inmutables.
"""

from __future__ import annotations

import json
import math
import re

from aqpv.http import Http
from aqpv.raw import RawStore

BASE = "https://www.congreso.es"
LISTADO = (
    BASE + "/es/busqueda-de-iniciativas?p_p_id=iniciativas&p_p_lifecycle=2&p_p_state=normal"
    "&p_p_mode=view&p_p_resource_id=filtrarListado&p_p_cacheability=cacheLevelPage"
)
FICHA = (
    BASE + "/es/busqueda-de-iniciativas?p_p_id=iniciativas&p_p_lifecycle=0&p_p_state=normal"
    "&p_p_mode=view&_iniciativas_mode=mostrarDetalle&_iniciativas_legislatura={leg}"
    "&_iniciativas_id={id}"
)
TEXTO_INTEGRO = (
    BASE + "/es/busqueda-de-publicaciones?p_p_id=publicaciones&p_p_lifecycle=0&p_p_state=normal"
    "&p_p_mode=view&_publicaciones_mode=mostrarTextoIntegro&_publicaciones_legislatura={leg}"
    "&_publicaciones_id_texto=({bocg}.CODI.)"
)
POR_PAGINA = 25

# 162: proposición no de ley ante el Pleno; 173: moción consecuencia de interpelación urgente.
TIPOS = {"162": "pnl", "173": "mocion"}

_BOCG_RE = re.compile(r"_publicaciones_id_texto=\((BOCG-\d+-D-\d+)\.CODI\.\)")


def listado_key(leg: int, tipo: str, pagina: int) -> str:
    return f"iniciativas/leg{leg}/listado/{tipo}/p{pagina:03d}"


def ficha_key(leg: int, id_: str) -> str:
    return f"iniciativas/leg{leg}/fichas/{id_.replace('/', '-')}"


def bocg_key(bocg: str) -> str:
    return f"bocg/{bocg}"


def parse_bocg_links(html: str) -> list[str]:
    return sorted(set(_BOCG_RE.findall(html)))


def fetch_listados(store: RawStore, http: Http, leg: int, roman: str, log=print) -> list[dict]:
    """Todas las iniciativas de los TIPOS, como lista de dicts del buscador."""
    out = []
    for tipo in TIPOS:
        pagina, paginas = 1, 1
        while pagina <= paginas:
            data = {
                "_iniciativas_legislatura": str(leg),
                "_iniciativas_tipo": tipo,
                "_iniciativas_paginaActual": str(pagina),
            }

            def post(url, data=data):
                return http.post(url, data)

            key = listado_key(leg, tipo, pagina)
            store.fetch(key, LISTADO + f"#tipo={tipo}&pagina={pagina}", post, ".json", mutable=True)
            doc = json.loads(store.read(key))
            paginas = math.ceil(int(doc["iniciativas_encontradas"]) / POR_PAGINA)
            out.extend(doc["lista_iniciativas"].values())
            pagina += 1
        log(f"  {tipo}: {paginas} páginas")
    return out


def fetch_fichas_y_boletines(
    store: RawStore, http: Http, leg: int, roman: str, ids: list[str], log=print
) -> dict[str, int]:
    stats = {"fichas": 0, "fichas_nuevas": 0, "boletines": 0, "boletines_nuevos": 0}
    boletines: set[str] = set()
    for id_ in ids:
        key = ficha_key(leg, id_)
        _, new = store.fetch(key, FICHA.format(leg=roman, id=id_), http.get, ".html")
        stats["fichas"] += 1
        stats["fichas_nuevas"] += new
        boletines.update(parse_bocg_links(store.read(key).decode()))
    for bocg in sorted(boletines):
        url = TEXTO_INTEGRO.format(leg=roman, bocg=bocg)
        _, new = store.fetch(bocg_key(bocg), url, http.get, ".html")
        stats["boletines"] += 1
        stats["boletines_nuevos"] += new
    return stats


_TEXTO_RE = re.compile(r'<p class="textoCompleto">(.*?)</p>\s*</div>', re.S)
_PAGINA_RE = re.compile(r"^Página (\d+)$")
_EXPEDIENTE_RE = re.compile(r"^\d{3}/\d{6}$")
# Marca de página en el texto que se guarda: el boletín HTML la lleva al empezar cada
# página impresa, y la página impresa es la del PDF (comprobado en BOCG-15-D-291).
MARCA_PAGINA = re.compile(r"^\[Página (\d+)\]$")


def marca_pagina(n: int) -> str:
    return f"[Página {n}]"


def texto_boletin(html: str) -> list[str]:
    """Líneas de texto del boletín, empezando por ``[Página 1]`` y con una marca
    ``[Página N]`` donde empieza cada página."""
    from html import unescape

    m = _TEXTO_RE.search(html)
    if not m:
        m = re.search(r'<p class="textoCompleto">(.*)', html, re.S)
    if not m:
        raise ValueError("no encuentro el texto íntegro del boletín: ¿ha cambiado la página?")
    body = re.sub(r"<br\s*/?>", "\n", m.group(1))
    body = unescape(re.sub(r"<[^>]+>", "", body))
    lines = [" ".join(line.split()) for line in body.split("\n")]
    out = [marca_pagina(1)]
    for line in lines:
        if p := _PAGINA_RE.match(line):
            out.append(marca_pagina(int(p.group(1))))
        elif line:
            out.append(line)
    return out


def pdf_boletin(html: str, bocg: str) -> str | None:
    """URL del PDF del boletín, tal como la enlaza su página (que puede citar otros)."""
    m = re.search(r"""["'](/public_oficiales/[^"']*/""" + re.escape(bocg) + r"""\.PDF)["']""", html)
    return BASE + m.group(1) if m else None


def secciones(lines: list[str], expediente: str) -> list[str]:
    """Los bloques del cuerpo del boletín que empiezan por ``expediente`` en una línea sola.
    El índice no cuenta: allí el número va seguido del título en la misma línea.

    Cada bloque empieza por la marca de la página en que empieza y conserva las de las
    páginas que cruza; las que queden al final del bloque se quitan."""
    out, current, pagina = [], None, marca_pagina(1)

    def cerrar():
        while current and MARCA_PAGINA.match(current[-1]):
            current.pop()
        if len(current) > 1:
            out.append("\n".join(current))

    for line in lines:
        if MARCA_PAGINA.match(line):
            pagina = line
            if current is not None:
                current.append(line)
        elif _EXPEDIENTE_RE.match(line):
            if current is not None:
                cerrar()
            current = [pagina] if line == expediente else None
        elif current is not None:
            if line.isupper() and len(line) > 3:  # cabecera de apartado: fin de bloque
                cerrar()
                current = None
            else:
                current.append(line)
    if current is not None:
        cerrar()
    return out
