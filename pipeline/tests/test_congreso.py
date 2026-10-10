from datetime import date

import polars as pl
import pytest

from aqpv.clean.congreso import Afiliacion, Asignador, Partido, aggregate
from aqpv.sources import congreso


def test_parse_dias():
    html = "x var diasVotaciones = [20230919, 20230921 ,20230919];\nvar diasNoHabiles = [1]"
    assert congreso.parse_dias(html) == ["20230919", "20230921"]


def test_parse_dias_fails_loudly_when_page_changes():
    with pytest.raises(ValueError):
        congreso.parse_dias("<html></html>")


def test_parse_votaciones_only_json_deduplicated():
    base = "/webpublica/opendata/votaciones/Leg15/Sesion002/20230919"
    html = (
        f'<a href="{base}/Votacion002/VOT_2.json"></a><a href="{base}/Votacion001/VOT_1.pdf"></a>'
        f'<a href="{base}/Votacion001/VOT_1.json"></a><a href="{base}/Votacion001/VOT_1.json"></a>'
    )
    refs = congreso.parse_votaciones(html)
    assert [r.key for r in refs] == [
        "votaciones/leg15/s002/20230919/v001",
        "votaciones/leg15/s002/20230919/v002",
    ]


PARTIDOS = [
    Partido("psoe", "PSOE", ("PSOE", "PSC-PSOE"), "GS"),
    Partido("sumar", "Sumar", ("SUMAR",), "GSUMAR"),
    Partido("podemos", "Podemos", (), ""),
]


def test_asignador_requires_natural_group():
    a = Asignador(PARTIDOS, [])
    d = date(2024, 1, 1)
    assert a.partido("X", "PSC-PSOE", "GS", d) == "psoe"
    assert a.partido("X", "PSOE", "GMx", d) is None  # se ha ido al Mixto
    assert a.partido("X", None, "GS", d) is None


def test_asignador_override_by_dates():
    a = Asignador(PARTIDOS, [Afiliacion("B", "podemos", date(2023, 12, 5), None)])
    assert a.partido("B", "SUMAR", "GSUMAR", date(2023, 11, 1)) == "sumar"
    assert a.partido("B", "SUMAR", "GMx", date(2024, 1, 1)) == "podemos"


def test_aggregate_majority_and_ties():
    votos = pl.DataFrame(
        {
            "votacion": ["v1"] * 5 + ["v2"] * 2,
            "partido": ["a", "a", "a", "b", None, "a", "a"],
            "voto": ["si", "si", "no", "abstencion", "si", "si", "no"],
        }
    )
    out = {(r["votacion"], r["partido"]): r for r in aggregate(votos).iter_rows(named=True)}
    assert out[("v1", "a")]["posicion"] == "si"
    assert out[("v1", "a")]["cohesion"] == pytest.approx(2 / 3)
    assert out[("v1", "b")]["posicion"] == "abstencion"
    assert out[("v2", "a")]["posicion"] is None  # empate
    assert ("v1", None) not in out
