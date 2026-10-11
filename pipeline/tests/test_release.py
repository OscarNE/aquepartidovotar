import json
from datetime import date

import polars as pl
import pytest

from aqpv import release

PREGUNTA = """
id = "vivienda"
tema = "vivienda"
orden = 1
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
    (c / "preguntas").mkdir(parents=True)
    (c / "temas.csv").write_text("tema,nombre,descripcion\nvivienda,Vivienda,x\n")
    (c / "partidos.csv").write_text(
        "partido,nombre,siglas,color,en_test,formaciones,grupo,descripcion\n"
        "x,Partido X,X,#000,si,X,GX,Desc X\n"
        "y,Partido Y,Y,#fff,si,Y,GY,Desc Y\n"
        "z,Partido Z,Z,#999,no,Z,GZ,Desc Z\n"
    )
    (c / "preguntas" / "vivienda.toml").write_text(PREGUNTA)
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


def efectos(c, rows):
    (c / "efectos.csv").write_text(
        "pregunta,respuesta,partido,valor,confianza,pruebas,nota\n"
        + "".join(r + "\n" for r in rows)
    )


def test_builds_web_format_with_evidence(curated):
    efectos(
        curated, ["vivienda,a,x,2,documentada,congreso:v1|prog-x,", "vivienda,b,y,1,estimada,,"]
    )
    b = release.build(curated, curated.parent / "clean")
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


def test_is_deterministic(curated):
    efectos(curated, ["vivienda,a,x,2,documentada,prog-x,"])
    one = release.dumps(release.build(curated, curated.parent / "clean").quiz)
    two = release.dumps(release.build(curated, curated.parent / "clean").quiz)
    assert one == two and json.loads(one)


def test_reports_uncoded_parties(curated):
    efectos(curated, ["vivienda,a,x,2,documentada,prog-x,"])
    assert release.build(curated, curated.parent / "clean").problems == [
        "vivienda: sin efectos para y"
    ]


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
        release.build(curated, curated.parent / "clean")
