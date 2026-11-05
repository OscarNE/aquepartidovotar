import json
from datetime import date

import pytest

from aqpv import llm, temas
from aqpv.stages import entradillas


def quiz(test, partidos, preguntas):
    return {
        "metadata": {"test": {"id": test, "title": f"T {test}", "description": f"D {test}"}},
        "parties": [
            {
                "id": p,
                "name": f"Partido {p.upper()}",
                "shortName": p.upper(),
                "color": "#000",
                "description": "",
            }
            for p in partidos
        ],  # fmt: skip
        "questions": preguntas,
        "sources": {"congreso:v1": {"type": "vote", "title": "Ley", "url": "https://c/v1"}},
    }


def pregunta(id, tema, efectos, evidencia):
    return {
        "id": id,
        "topic": tema,
        "level": 10,
        "prompt": f"¿{id}?",
        "answers": [
            {
                "id": "a",
                "label": "A",
                "effects": efectos,
                "evidence": {
                    p: {"confidence": c, "sources": ["congreso:v1"]} for p, c in evidencia.items()
                },
            },  # fmt: skip
            {"id": "b", "label": "B", "effects": {p: -v for p, v in efectos.items()}},
        ],
    }


@pytest.fixture
def curated(tmp_path):
    c = tmp_path / "curated"
    c.mkdir()
    (c / "eleccion.toml").write_text(
        'id = "generales-2026"\nnombre = "Generales"\nfecha = 2026-11-29\n'
    )
    (c / "paginas.toml").write_text("min_preguntas = 2\n")
    (c / "temas.csv").write_text(
        "tema,nombre,descripcion\nvivienda,Vivienda,Alquiler\nsanidad,Sanidad,Hospitales\n"
        "defensa,Defensa,OTAN\n"
    )
    (c / "partidos.csv").write_text("partido,nombre,siglas\ny,Partido Y,Y\nx,Partido X,X\n")
    return c


@pytest.fixture
def quizzes():
    v = [pregunta("viv1", "Vivienda", {"x": 2, "y": -2}, {"x": "documented", "y": "estimated"}),
         pregunta("viv2", "Vivienda", {"x": 1, "y": 1}, {"x": "documented"}),
         pregunta("san1", "Sanidad", {"x": 2, "y": 2},
                  {"x": "documented", "y": "documented"})]  # fmt: skip
    p = [pregunta("viv3", "Vivienda", {"x": 2}, {"x": "documented"})]
    return {
        "votaciones": quiz("votaciones", ["x", "y"], v),
        "programas": quiz("programas", ["x"], p),
    }


def generar(curated, public, quizzes, hoy=date(2026, 10, 25)):
    ficheros, problemas, avisos = temas.generar(quizzes, curated, public, hoy)
    assert problemas == []
    return {k: json.loads(v) for k, v in ficheros.items()}, avisos


def test_paginas(curated, tmp_path, quizzes):
    f, avisos = generar(curated, tmp_path, quizzes)
    assert set(f) == {"elecciones.json", "generales-2026/temas.json",
                      "generales-2026/temas/vivienda.json",
                      "generales-2026/temas/sanidad.json"}  # fmt: skip
    viv = f["generales-2026/temas/vivienda.json"]
    # Los partidos en el orden de partidos.csv, todos en cada respuesta del test.
    assert [p["id"] for p in viv["parties"]] == ["y", "x"]
    a, b = viv["tests"]["votaciones"]["questions"][1]["answers"]
    assert a["positions"]["y"] == {"effect": 1, "confidence": "not_stated", "sources": []}
    assert b["positions"]["x"]["confidence"] == "not_stated"
    assert viv["tests"]["programas"]["parties"] == ["x"]
    assert set(viv["sources"]) == {"congreso:v1"}
    assert viv["updated"] == "2026-10-25" and viv["indexable"]
    indice = {t["id"]: t for t in f["generales-2026/temas.json"]["topics"]}
    assert indice["vivienda"]["questions"] == {"votaciones": 2, "programas": 1}
    assert not indice["defensa"]["page"] and indice["defensa"]["updated"] is None
    assert f["elecciones.json"]["current"] == "generales-2026"
    assert "temas/vivienda: sin entradilla" in avisos


def test_fecha_e_indexable(curated, tmp_path, quizzes):
    ficheros, _, _ = temas.generar(quizzes, curated, tmp_path, date(2026, 10, 25))
    temas.escribir(ficheros, tmp_path)
    f, _ = generar(curated, tmp_path, quizzes, date(2026, 11, 1))
    viv, san = f["generales-2026/temas/vivienda.json"], f["generales-2026/temas/sanidad.json"]
    assert viv["updated"] == "2026-10-25"  # mismo contenido, misma fecha
    assert viv["indexable"]
    assert not san["indexable"]  # una sola pregunta: no llega al mínimo
    # Cambia el contenido: fecha nueva.
    quizzes["votaciones"]["questions"][0]["prompt"] = "¿Otra?"
    f, _ = generar(curated, tmp_path, quizzes, date(2026, 11, 1))
    assert f["generales-2026/temas/vivienda.json"]["updated"] == "2026-11-01"


def test_escribir_borra_solo_lo_de_su_eleccion(curated, tmp_path, quizzes):
    viejo = tmp_path / "generales-2026" / "temas" / "rural.json"
    archivo = tmp_path / "generales-2023" / "temas" / "rural.json"
    for p in (viejo, archivo):
        p.parent.mkdir(parents=True)
        p.write_text("{}")
    (tmp_path / "elecciones.json").write_text(json.dumps({"format": 1, "current": "generales-2023",
        "elections": [{"id": "generales-2023", "name": "G23", "date": "2023-07-23"}]}))  # fmt: skip
    ficheros, _, _ = temas.generar(quizzes, curated, tmp_path)
    assert temas.escribir(ficheros, tmp_path) == [viejo]
    assert archivo.exists()
    el = json.loads((tmp_path / "elecciones.json").read_text())
    assert el["current"] == "generales-2026"
    assert [e["id"] for e in el["elections"]] == ["generales-2026", "generales-2023"]


def test_entradilla_solo_si_es_del_contenido_actual(curated, tmp_path, quizzes):
    pagina = temas.contenido(quizzes, curated)["vivienda"]
    sha = llm.sha(temas.entrada_entradilla(pagina))
    (curated / "entradillas.csv").write_text(
        "eleccion,tema,entrada_sha,descripcion,entradilla,decision\n"
        f"generales-2026,vivienda,{sha},Resumen,Texto,x\n"
        "generales-2026,sanidad,otra,Resumen,Texto,x\n"
    )
    f, avisos = generar(curated, tmp_path, quizzes)
    assert f["generales-2026/temas/vivienda.json"]["intro"] == {
        "text": "Texto",
        "summary": "Resumen",
    }
    assert "intro" not in f["generales-2026/temas/sanidad.json"]
    assert any("sanidad: la entradilla es de otro contenido" in a for a in avisos)


def test_esquema_detecta_errores(curated, tmp_path, quizzes):
    quizzes["votaciones"]["questions"][0]["answers"][0]["effects"]["x"] = 5
    _, problemas, _ = temas.generar(quizzes, curated, tmp_path)
    assert any("maximum" in p or "5" in p for p in problemas)


# --- La comprobación de la entrega de entradillas -------------------------------------

PARTIDOS = [{"id": "x", "name": "Partido X", "shortName": "PX"},
            {"id": "y", "name": "Partido Y", "shortName": "PY"}]  # fmt: skip
ENTRADA = {
    "tema": "Vivienda",
    "descripcion": "Alquiler",
    "tests": {
        "votaciones": [
            {
                "id": "q",
                "texto": "¿Qué hacer con los alquileres?",
                "contexto": "",
                "respuestas": [
                    {"id": "a", "texto": "Topes", "valores": {"x": 2, "y": -2}, "estimados": []},
                    {"id": "b", "texto": "Nada", "valores": {"x": -1, "y": 1}, "estimados": ["y"]},
                ],
            }
        ]
    },  # fmt: skip
}
TEXTO = ("El tema trata de cómo se fija el precio de los alquileres y de si el Estado debe "
         "intervenir en ese mercado o dejar que lo marquen la oferta y la demanda. En el "
         "Congreso, PX votó a favor de poner topes a las subidas de los alquileres y PY votó "
         "en contra de esos topes, de modo que este es el punto que más separa a los dos "
         "partidos en este asunto concreto.")  # fmt: skip
DESC = "Qué se ha votado sobre el precio de los alquileres y qué separa a los partidos en ello."


def salida(texto=TEXTO, desc=DESC, afirmaciones=None):
    return {"entradilla": texto, "descripcion": desc, "afirmaciones": afirmaciones or [
        {"test": "votaciones", "pregunta": "q", "respuesta": "a", "postura": "apoya",
         "partidos": ["x"]},
        {"test": "votaciones", "pregunta": "q", "respuesta": "a", "postura": "rechaza",
         "partidos": ["y"]}]}  # fmt: skip


validar = entradillas.validador(PARTIDOS)


def test_entradilla_valida():
    assert validar(ENTRADA, salida()) is None


@pytest.mark.parametrize(
    ("cambio", "error"),
    [
        ({"texto": "Corto."}, "palabras"),
        ({"desc": "Corta"}, "caracteres"),
        ({"desc": DESC[:-1] + " según PX."}, "no nombra partidos"),
        ({"texto": TEXTO.replace("El tema", "El **tema**")}, "markdown"),
        ({"texto": TEXTO.replace("El tema", "Para la izquierda, el tema")}, "«izquierda»"),
        (
            {
                "afirmaciones": [
                    {
                        "test": "votaciones",
                        "pregunta": "q",
                        "respuesta": "a",
                        "postura": "apoya",
                        "partidos": ["x", "y"],
                    }
                ]
            },
            "y vale -2",
        ),  # fmt: skip
        (
            {
                "afirmaciones": [
                    {
                        "test": "votaciones",
                        "pregunta": "q",
                        "respuesta": "b",
                        "postura": "rechaza",
                        "partidos": ["x"],
                    }
                ]
            },
            "x vale -1",
        ),
        (
            {
                "afirmaciones": [
                    {
                        "test": "votaciones",
                        "pregunta": "q",
                        "respuesta": "b",
                        "postura": "apoya",
                        "partidos": ["y"],
                    }
                ]
            },
            "estimado",
        ),  # fmt: skip
        (
            {
                "afirmaciones": [
                    {
                        "test": "programas",
                        "pregunta": "q",
                        "respuesta": "a",
                        "postura": "apoya",
                        "partidos": ["x"],
                    }
                ]
            },
            "no tiene preguntas",
        ),  # fmt: skip
        (
            {
                "afirmaciones": [
                    {
                        "test": "votaciones",
                        "pregunta": "q",
                        "respuesta": "a",
                        "postura": "apoya",
                        "partidos": ["x"],
                    }
                ]
            },
            "nombra ['y']",
        ),  # fmt: skip
    ],
)
def test_entradilla_invalida(cambio, error):
    e = validar(ENTRADA, salida(**cambio))
    assert e is not None and error in e, e


def test_etiqueta_que_sale_de_la_entrada_vale():
    entrada = json.loads(json.dumps(ENTRADA).replace("Topes", "Topes que pide el Gobierno"))
    assert validar(entrada, salida(TEXTO.replace("El tema", "Según el Gobierno, el tema"))) is None
