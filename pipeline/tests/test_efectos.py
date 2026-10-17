import csv
import json

import pytest

from aqpv import banco, llm
from aqpv.stages import efectos as E

PACK = [
    {"votacion": "v1", "posiciones": {"x": "si", "y": "no", "z": None}},
    {"votacion": "v2", "posiciones": {"x": "si", "y": "abstencion", "z": None}},
]
ENTRADA = {
    "pregunta": {
        "texto": "¿?",
        "contexto": "",
        "respuestas": [{"id": "a", "texto": "A"}, {"id": "b", "texto": "B"}],
    },
    "partidos": ["x", "y"],
    llm.CONTEXTO: "Pack del tema (votaciones):\n" + json.dumps(PACK),
}


def ef(partido, respuesta, valor, confianza="documentada", pruebas=("v1",)):
    return {
        "partido": partido,
        "respuesta": respuesta,
        "valor": valor,
        "confianza": confianza,
        "pruebas": list(pruebas),
        "razon": "r",
    }


def rejilla(**over):
    base = {(p, r): ef(p, r, 1) for p in ("x", "y") for r in ("a", "b")}
    base.update(over)
    return {"efectos": list(base.values())}


@pytest.mark.parametrize(
    "a,b,tipo,valor",
    [
        (2, 2, "acuerdo", 2),
        (-1, 0, "leve", 0),
        (2, 1, "leve", 1),
        (1, -1, "conflicto", None),
        (2, 0, "conflicto", None),
    ],
)
def test_comparar(a, b, tipo, valor):
    t, combinado = E.comparar(ef("x", "a", a), ef("x", "a", b, pruebas=["v2"]))
    assert t == tipo
    if valor is not None:
        assert combinado["valor"] == valor and combinado["pruebas"] == ["v1", "v2"]


def test_comparar_confidence_is_the_weaker():
    _, c = E.comparar(ef("x", "a", 1), ef("x", "a", 1, confianza="estimada", pruebas=[]))
    assert c["confianza"] == "estimada"


def test_validar_codificacion():
    assert E.validar_codificacion(ENTRADA, rejilla()) is None
    incompleta = {"efectos": rejilla()["efectos"][:-1]}
    assert "casillas" in E.validar_codificacion(ENTRADA, incompleta)
    mala = rejilla()
    mala["efectos"][0] = ef("x", "a", 1, pruebas=["v9"])
    assert "no está en el pack" in E.validar_codificacion(ENTRADA, mala)
    mala["efectos"][0] = ef("x", "a", 1, confianza="documentada", pruebas=[])
    assert "sin pruebas" in E.validar_codificacion(ENTRADA, mala)


def test_prueba_must_have_party_position():
    entrada = {**ENTRADA, "partidos": ["x", "z"]}
    g = {"efectos": [ef(p, r, 0, "estimada", []) for p in ("x", "z") for r in ("a", "b")]}
    assert E.validar_codificacion(entrada, g) is None
    g["efectos"][-1] = ef("z", "b", 1, pruebas=["v1"])
    assert "no dice nada de la postura" in E.validar_codificacion(entrada, g)


def test_adopt_only_adds_missing_rows(tmp_path, monkeypatch):
    monkeypatch.setattr(banco, "_actual", banco.en(tmp_path))
    monkeypatch.setattr(E, "propuesta", lambda: tmp_path / "propuesta.csv")
    cab = ",".join(E.COLUMNAS) + "\n"
    (tmp_path / "efectos.csv").write_text(cab + "q,a,x,-2,documentada,congreso:v1,a mano\n")
    (tmp_path / "propuesta.csv").write_text(
        cab + "q,a,x,2,documentada,congreso:v1,acuerdo A/B\nq,a,y,0,estimada,,acuerdo A/B\n"
    )
    assert E.adopt() == 0
    with open(tmp_path / "efectos.csv", newline="") as f:
        filas = {(r["partido"]): r for r in csv.DictReader(f)}
    assert filas["x"]["valor"] == "-2" and filas["x"]["nota"] == "a mano"  # no se toca
    assert filas["y"]["valor"] == "0"
