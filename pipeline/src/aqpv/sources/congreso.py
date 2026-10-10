"""Descarga de los datos abiertos del Congreso: votaciones del Pleno y diputados.

Descubrimiento (comprobado en octubre de 2026):

- La página de votaciones de una legislatura incluye ``var diasVotaciones = [...]``
  con todos los días con votación.
- La página de un día (``targetDate=DD/MM/AAAA``) enlaza un JSON por votación:
  ``/webpublica/opendata/votaciones/Leg15/Sesion002/20230919/Votacion001/VOT_<ts>.json``.
- La página de diputados enlaza los JSON de diputados activos y de baja, que se
  regeneran a diario (el nombre lleva la marca de tiempo).

Lo inmutable (una votación, la lista de votaciones de un día pasado) se descarga una
sola vez. Lo mutable (diputados) se vuelve a capturar en cada ejecución y solo genera
una captura nueva si el contenido cambió.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from datetime import date

from aqpv.http import Http
from aqpv.raw import RawStore

BASE = "https://www.congreso.es"
VOTACIONES_PAGE = (
    BASE + "/es/opendata/votaciones?p_p_id=votaciones&p_p_lifecycle=0&p_p_state=normal"
    "&p_p_mode=view&targetLegislatura={leg}"
)
DIPUTADOS_PAGE = BASE + "/es/opendata/diputados"

_ROMAN = {"XIV": 14, "XV": 15}

_DIAS_RE = re.compile(r"var\s+diasVotaciones\s*=\s*\[([^\]]*)\]")
_VOTACION_RE = re.compile(
    r'href="(/webpublica/opendata/votaciones/Leg(\d+)/Sesion(\d+)/(\d{8})/Votacion(\d+)/[^"]+\.json)"'
)
_DIPUTADOS_RE = re.compile(
    r'href="(/webpublica/opendata/diputados/(DiputadosActivos|DiputadosDeBaja)__\d+\.json)"'
)


@dataclass(frozen=True)
class VotacionRef:
    leg: int
    sesion: int
    dia: str  # AAAAMMDD
    numero: int
    url: str

    @property
    def key(self) -> str:
        return f"votaciones/leg{self.leg}/s{self.sesion:03d}/{self.dia}/v{self.numero:03d}"


def parse_dias(html: str) -> list[str]:
    m = _DIAS_RE.search(html)
    if not m:
        raise ValueError("no encuentro diasVotaciones: ¿ha cambiado la página del Congreso?")
    return sorted({d.strip() for d in m.group(1).split(",") if d.strip()})


def parse_votaciones(html: str) -> list[VotacionRef]:
    refs = {
        VotacionRef(int(leg), int(ses), dia, int(num), BASE + path)
        for path, leg, ses, dia, num in _VOTACION_RE.findall(html)
    }
    return sorted(refs, key=lambda r: (r.dia, r.sesion, r.numero))


def parse_diputados(html: str) -> dict[str, str]:
    links = {kind: BASE + path for path, kind in _DIPUTADOS_RE.findall(html)}
    missing = {"DiputadosActivos", "DiputadosDeBaja"} - links.keys()
    if missing:
        raise ValueError(f"no encuentro en la página de diputados: {sorted(missing)}")
    return links


def day_page_url(leg: str, dia: str) -> str:
    return VOTACIONES_PAGE.format(leg=leg) + f"&targetDate={dia[6:8]}/{dia[4:6]}/{dia[:4]}"


def fetch_votaciones(
    store: RawStore, http: Http, leg: str = "XV", today: date | None = None, log=print
) -> dict[str, int]:
    """Descarga todas las votaciones de la legislatura que falten en disco."""
    today_s = (today or date.today()).strftime("%Y%m%d")
    leg_n = _ROMAN[leg]
    dias = parse_dias(http.get(VOTACIONES_PAGE.format(leg=leg)).decode())
    stats = {"dias": len(dias), "dias_nuevos": 0, "votaciones": 0, "votaciones_nuevas": 0}

    for dia in dias:
        day_key = f"votaciones/leg{leg_n}/dias/{dia}"
        if store.is_present(day_key):
            refs = [VotacionRef(**r) for r in json.loads(store.read(day_key))]
        else:
            url = day_page_url(leg, dia)
            refs = parse_votaciones(http.get(url).decode())
            if not refs:
                log(f"  {dia}: la página del día no enlaza ninguna votación")
            # Un día pasado no cambia; el de hoy puede tener aún votaciones pendientes.
            elif dia < today_s:
                payload = json.dumps([r.__dict__ for r in refs], ensure_ascii=False, indent=1)
                store.put(day_key, url, payload.encode(), ".json")
                stats["dias_nuevos"] += 1

        for ref in refs:
            _, new = store.fetch(ref.key, ref.url, http.get, ".json")
            stats["votaciones"] += 1
            stats["votaciones_nuevas"] += new
        if refs:
            log(f"  {dia}: {len(refs)} votaciones")
    return stats


def fetch_diputados(store: RawStore, http: Http) -> dict[str, bool]:
    """Captura las listas de diputados (mutables). Devuelve qué cambió."""
    links = parse_diputados(http.get(DIPUTADOS_PAGE).decode())
    changed = {}
    kinds = (("DiputadosActivos", "diputados/activos"), ("DiputadosDeBaja", "diputados/baja"))
    for kind, key in kinds:
        _, changed[key] = store.fetch(key, links[kind], http.get, ".json", mutable=True)
    return changed
