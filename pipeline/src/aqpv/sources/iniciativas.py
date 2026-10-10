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
_PAGINA_RE = re.compile(r"^Página \d+$")
_EXPEDIENTE_RE = re.compile(r"^\d{3}/\d{6}$")


def texto_boletin(html: str) -> list[str]:
    """Líneas de texto del boletín (sin marcas de página)."""
    from html import unescape

    m = _TEXTO_RE.search(html)
    if not m:
        m = re.search(r'<p class="textoCompleto">(.*)', html, re.S)
    if not m:
        raise ValueError("no encuentro el texto íntegro del boletín: ¿ha cambiado la página?")
    body = re.sub(r"<br\s*/?>", "\n", m.group(1))
    body = unescape(re.sub(r"<[^>]+>", "", body))
    lines = [" ".join(line.split()) for line in body.split("\n")]
    return [line for line in lines if line and not _PAGINA_RE.match(line)]


def secciones(lines: list[str], expediente: str) -> list[str]:
    """Los bloques del cuerpo del boletín que empiezan por ``expediente`` en una línea sola.
    El índice no cuenta: allí el número va seguido del título en la misma línea."""
    out, current = [], None
    for line in lines:
        if _EXPEDIENTE_RE.match(line):
            if current is not None:
                out.append("\n".join(current))
            current = [] if line == expediente else None
        elif current is not None:
            if line.isupper() and len(line) > 3:  # cabecera de apartado: fin de bloque
                out.append("\n".join(current))
                current = None
            else:
                current.append(line)
    if current is not None:
        out.append("\n".join(current))
    return [s for s in out if s]
