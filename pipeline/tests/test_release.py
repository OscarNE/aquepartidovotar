import json
from datetime import date

import polars as pl
import pytest

from aqpv import release

PREGUNTA = """
id = "vivienda"
tema = "vivienda"
texto = "¿Qué harías?"

[[respuestas]]
id = "a"
texto = "Opción A"

[[respuestas]]
id = "b"
texto = "Opción B"
"""


@pytest.fixture
def curated(tmp_path):
    c = tmp_path / "curated"
    t = c / "tests" / "votaciones"
    (t / "preguntas").mkdir(parents=True)
    (t / "test.toml").write_text('titulo = "Votos"\ndescripcion = "Lo que votaron"\n')
    (c / "temas.csv").write_text("tema,nombre,descripcion\nvivienda,Vivienda,x\n")
    (c / "partidos.csv").write_text(
        "partido,nombre,siglas,color,en_test,formaciones,grupo,descripcion\n"
        "x,Partido X,X,#000,si,X,GX,Desc X\n"
        "y,Partido Y,Y,#fff,si,Y,GY,Desc Y\n"
        "z,Partido Z,Z,#999,no,Z,GZ,Desc Z\n"
    )
    (t / "preguntas" / "vivienda.toml").write_text(PREGUNTA)
    (t / "seleccion.csv").write_text("posicion,pregunta\n1,vivienda\n")
    (c / "pruebas.csv").write_text(
        "prueba,tipo,titulo,url,fecha,cita\nprog-x,programa,Programa X,https://x/p.pdf,2023-07-01,\n"
    )
    clean = tmp_path / "clean" / "congreso"
    clean.mkdir(parents=True)
    pl.DataFrame(
        {
            "votacion": ["v1"],
            "titulo": ["Ley"],
            "texto_expediente": ["Ley de vivienda"],
            "texto_subgrupo": [""],
            "url": ["https://congreso/v1.json"],
            "fecha": [date(2024, 1, 2)],
        }
    ).write_parquet(clean / "votaciones.parquet")
    pl.DataFrame({"votacion": ["v1"], "partido": ["x"], "posicion": ["si"]}).write_parquet(
        clean / "votos_partido.parquet"
    )
    return c


def build(c):
    return release.build("votaciones", c, c.parent / "clean")


def efectos(c, rows):
    (c / "tests" / "votaciones" / "efectos.csv").write_text(
        "pregunta,respuesta,partido,valor,confianza,pruebas,nota\n"
        + "".join(r + "\n" for r in rows)
    )


def test_builds_web_format_with_evidence(curated):
    efectos(
        curated, ["vivienda,a,x,2,documentada,congreso:v1|prog-x,", "vivienda,b,y,1,estimada,,"]
    )
    b = build(curated)
    q = b.quiz
    assert [p["id"] for p in q["parties"]] == ["x", "y"]  # z no está en el test
    a, bb = q["questions"][0]["answers"]
    assert a["effects"] == {"x": 2, "y": 0} and bb["effects"] == {"x": 0, "y": 1}
    assert a["evidence"]["x"]["confidence"] == "documented"
    vote, prog = a["evidence"]["x"]["sources"]
    assert vote == {
        "type": "vote",
        "title": "Ley de vivienda",
        "url": "https://congreso/v1.json",
        "date": "2024-01-02",
        "vote": "yes",
    }
    assert prog["type"] == "program"
    assert "evidence" in bb and bb["evidence"]["y"] == {"confidence": "estimated", "sources": []}
    assert b.problems == []
    assert q["questions"][0]["level"] == 10
    assert q["metadata"]["test"] == {
        "id": "votaciones",
        "title": "Votos",
        "description": "Lo que votaron",
        "levels": [10, 30, 50],
    }


def test_is_deterministic(curated):
    efectos(curated, ["vivienda,a,x,2,documentada,prog-x,"])
    one = release.dumps(build(curated).quiz)
    two = release.dumps(build(curated).quiz)
    assert one == two and json.loads(one)


def test_reports_uncoded_parties(curated):
    efectos(curated, ["vivienda,a,x,2,documentada,prog-x,"])
    assert build(curated).problems == ["vivienda: sin efectos para y"]


@pytest.mark.parametrize(
    "row,msg",
    [
        ("vivienda,c,x,1,estimada,,", "respuesta desconocida"),
        ("vivienda,a,z,1,estimada,,", "no está en el test"),
        ("vivienda,a,x,3,estimada,,", "fuera de"),
        ("vivienda,a,x,1,documentada,,", "sin pruebas"),
        ("vivienda,a,x,1,documentada,nada,", "prueba desconocida"),
        ("vivienda,a,x,1,documentada,congreso:v9,", "votación desconocida"),
    ],
)
def test_rejects_bad_efectos(curated, row, msg):
    efectos(curated, [row])
    with pytest.raises(release.ReleaseError, match=msg):
        build(curated)


def test_test_is_the_selection_in_order_with_levels_by_position(curated):
    d = curated / "tests" / "votaciones"
    for n in range(2, 13):
        (d / "preguntas" / f"q{n}.toml").write_text(
            PREGUNTA.replace('id = "vivienda"', f'id = "q{n}"')
        )
    (d / "preguntas" / "fuera.toml").write_text(PREGUNTA.replace('id = "vivienda"', 'id = "fuera"'))
    ids = ["vivienda"] + [f"q{n}" for n in range(2, 13)]
    (d / "seleccion.csv").write_text(
        "posicion,pregunta\n" + "".join(f"{i},{q}\n" for i, q in enumerate(ids, 1))
    )
    efectos(curated, ["fuera,a,x,1,estimada,,"])  # efectos de una que no está: se ignoran
    b = build(curated)
    assert [q["id"] for q in b.quiz["questions"]] == ids
    assert [q["level"] for q in b.quiz["questions"]] == [10] * 10 + [30] * 2
    assert "12 preguntas, no 50" in b.warnings


def test_rejects_selection_of_unknown_question(curated):
    (curated / "tests" / "votaciones" / "seleccion.csv").write_text("posicion,pregunta\n1,nada\n")
    efectos(curated, [])
    with pytest.raises(release.ReleaseError, match="nada no está"):
        build(curated)


def test_warns_about_answers_that_score_alike(curated):
    efectos(curated, ["vivienda,a,x,1,estimada,,", "vivienda,a,y,0,estimada,,"])
    assert "vivienda: a y b puntúan casi igual" in build(curated).warnings
    efectos(curated, ["vivienda,a,x,2,estimada,,", "vivienda,a,y,-1,estimada,,"])
    assert not [w for w in build(curated).warnings if "casi igual" in w]


def test_program_evidence_resolves_to_page_and_quote(curated, monkeypatch):
    from aqpv import packs
    from aqpv.sources import programas

    monkeypatch.setattr(packs, "propuestas", lambda: {"x-vivienda-1": {
        "id": "x-vivienda-1", "partido": "x", "eleccion": "generales-2023",
        "resumen": "r", "cita": "Construiremos vivienda pública", "pagina": 7}})  # fmt: skip
    monkeypatch.setattr(programas, "programas", lambda: [{
        "partido": "x", "eleccion": "generales-2023", "url": "https://x/p.pdf",
        "titulo": "Programa X", "nota": ""}])  # fmt: skip
    efectos(
        curated, ["vivienda,a,x,2,documentada,programa:x-vivienda-1,", "vivienda,a,y,0,estimada,,"]
    )
    (src,) = build(curated).quiz["questions"][0]["answers"][0]["evidence"]["x"]["sources"]
    assert src == {
        "type": "program",
        "title": "Programa X, p. 7",
        "url": "https://x/p.pdf#page=7",
        "quote": "Construiremos vivienda pública",
    }


def test_parties_left_out_of_a_test(curated):
    t = curated / "tests" / "votaciones" / "test.toml"
    t.write_text(t.read_text() + 'partidos_fuera = ["y"]\n')
    efectos(curated, ["vivienda,a,x,2,documentada,prog-x,"])
    b = build(curated)
    assert [p["id"] for p in b.quiz["parties"]] == ["x"] and b.problems == []
