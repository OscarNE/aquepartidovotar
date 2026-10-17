"""El banco de preguntas de cada test: de dónde salen sus pruebas y dónde vive todo.

Generar, mejorar, seleccionar, adoptar y codificar efectos funcionan igual para los dos
tests; cambia el banco:

- ``votaciones``: el pack de cada tema son votaciones del Congreso (``packs/preguntas``);
  una pregunta se apoya en ``votaciones`` y un efecto cita ``congreso:<votación>``.
- ``programas``: el pack son las propuestas de cada partido sacadas de su programa
  (``packs/programas``); una pregunta se apoya en ``propuestas`` y un efecto cita
  ``programa:<propuesta>``.

Las etapas del banco de programas llevan el sufijo ``_programas`` (sus proposals van
aparte) y usan ``prompts/<etapa>_programas/`` si existe; si no, el prompt común. El de
votaciones mantiene los nombres de siempre, así que nada de lo ya generado se invalida.

El banco activo lo fija la línea de órdenes (``--test``) con ``usar``.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from pathlib import Path

from aqpv.paths import DATA, REPO, test_dir


@dataclass(frozen=True)
class Banco:
    test: str
    pack: str  # data/packs/<pack>/
    evidencias: str  # lista del pack y campo de la pregunta: "votaciones" | "propuestas"
    id_evidencia: str  # clave del id de cada evidencia
    sufijo: str  # de los nombres de etapa y proposals
    ref: str  # prefijo de las pruebas en efectos.csv
    nombre_pack: str  # cómo se presenta el pack al modelo
    raiz: Path | None = None  # para los tests: sustituye a curated/tests/<test>

    @property
    def dir(self) -> Path:
        return self.raiz or test_dir(self.test)

    def etapa(self, base: str) -> str:
        return base + self.sufijo

    def prompt(self, base: str) -> str:
        propio = base + self.sufijo
        return propio if (REPO / "pipeline" / "prompts" / propio).is_dir() else base

    def proposal(self, nombre: str, ext: str) -> Path:
        return DATA / "proposals" / f"{nombre}{self.sufijo}{ext}"

    def de_partido(self, evidencia: dict, partido: str) -> bool:
        """Si la evidencia dice algo de la postura de ese partido."""
        if self.evidencias == "votaciones":
            return evidencia["posiciones"].get(partido) is not None
        return evidencia["partido"] == partido


VOTACIONES = Banco(
    test="votaciones",
    pack="preguntas",
    evidencias="votaciones",
    id_evidencia="votacion",
    sufijo="",
    ref="congreso",
    nombre_pack="votaciones",
)
PROGRAMAS = Banco(
    test="programas",
    pack="programas",
    evidencias="propuestas",
    id_evidencia="id",
    sufijo="_programas",
    ref="programa",
    nombre_pack="propuestas de los programas",
)
BANCOS = {b.test: b for b in (VOTACIONES, PROGRAMAS)}

_actual = VOTACIONES


def actual() -> Banco:
    return _actual


def usar(banco: str | Banco) -> Banco:
    global _actual
    _actual = BANCOS[banco] if isinstance(banco, str) else banco
    return _actual


def en(raiz: Path, test: str = "votaciones") -> Banco:
    """Un banco con su directorio de curated en otro sitio (para los tests)."""
    return replace(BANCOS[test], raiz=raiz)
