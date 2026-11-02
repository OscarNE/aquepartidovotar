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
    return release.build("votaciones", c, c.parent / "clean", proposals=c.parent / "proposals")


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
    assert a["evidence"]["x"] == {
        "confidence": "documented",
        "sources": ["congreso:v1", "prog-x"],  # ids de ``sources``
    }
    # Cada fuente, una vez; una votación lleva lo que votó cada partido.
    assert q["sources"]["congreso:v1"] == {
        "type": "vote",
        "title": "Ley de vivienda",
        "url": "https://congreso/v1.json",
        "date": "2024-01-02",
        "votes": {"x": "yes"},
    }
    assert q["sources"]["prog-x"]["type"] == "program"
    assert "evidence" in bb and bb["evidence"]["y"] == {"confidence": "estimated", "sources": []}
    assert b.problems == []
    assert q["questions"][0]["level"] == 1  # un tema: el test corto, una pregunta
    assert q["metadata"]["test"] == {
        "id": "votaciones",
        "title": "Votos",
        "description": "Lo que votaron",
        "levels": [1, 50],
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
    assert [q["level"] for q in b.quiz["questions"]] == [1] + [50] * 11
    assert "12 preguntas, no 50" in b.warnings


def test_the_short_test_must_have_one_question_per_topic(curated):
    temas = "tema,nombre,descripcion\nvivienda,Vivienda,x\nempleo,Empleo,x\n"
    (curated / "temas.csv").write_text(temas)
    d = curated / "tests" / "votaciones"
    for qid, tema in (("v2", "vivienda"), ("e1", "empleo")):
        (d / "preguntas" / f"{qid}.toml").write_text(
            PREGUNTA.replace('id = "vivienda"', f'id = "{qid}"').replace(
                'tema = "vivienda"', f'tema = "{tema}"'
            )
        )
    seleccion = d / "seleccion.csv"
    seleccion.write_text("posicion,pregunta\n1,vivienda\n2,e1\n3,v2\n")
    efectos(curated, [])
    b = build(curated)
    assert [q["level"] for q in b.quiz["questions"]] == [2, 2, 50]
    assert not [p for p in b.problems if "test corto" in p]
    seleccion.write_text("posicion,pregunta\n1,vivienda\n2,v2\n3,e1\n")
    problema = "el test corto (2) no tiene una pregunta por tema: repite vivienda"
    assert problema in build(curated).problems


def test_rejects_selection_of_unknown_question(curated):
    (curated / "tests" / "votaciones" / "seleccion.csv").write_text("posicion,pregunta\n1,nada\n")
    efectos(curated, [])
    with pytest.raises(release.ReleaseError, match="nada no está"):
        build(curated)


def test_warns_about_answer_defects(curated):
    efectos(curated, ["vivienda,a,x,1,estimada,,", "vivienda,a,y,0,estimada,,"])
    assert any("«b» vale 0 para todos" in w for w in build(curated).warnings)
    efectos(curated, ["vivienda,a,x,2,estimada,,", "vivienda,b,x,1,estimada,,"])
    assert any("«a» y «b» solo se diferencian en intensidad" in w
               for w in build(curated).warnings)  # fmt: skip
    efectos(curated, ["vivienda,a,x,2,estimada,,", "vivienda,b,y,-1,estimada,,"])
    assert not [w for w in build(curated).warnings if "vivienda:" in w]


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
    q = build(curated).quiz
    (ref,) = q["questions"][0]["answers"][0]["evidence"]["x"]["sources"]
    assert q["sources"][ref] == {
        "type": "program",
        "title": "Programa X, p. 7",
        "url": "https://x/p.pdf#page=7",
        "quote": "Construiremos vivienda pública",
        "quoteUrl": "https://x/p.pdf#page=7",  # sin clean/programas no se puede resaltar
    }


def test_parties_left_out_of_a_test(curated):
    t = curated / "tests" / "votaciones" / "test.toml"
    t.write_text(t.read_text() + 'partidos_fuera = ["y"]\n')
    efectos(curated, ["vivienda,a,x,2,documentada,prog-x,"])
    b = build(curated)
    assert [p["id"] for p in b.quiz["parties"]] == ["x"] and b.problems == []


PUNTO = "Luchar contra la ocupación ilegal de viviendas en 24-48 horas."
BOCG = "\n".join(["[Página 1]", "Sumario.", "[Página 15]", "'El Congreso insta a:", PUNTO + "'"])


def _con_iniciativa(curated, record_output, sha=None):
    """La votación v1 es un punto de la moción 173/000078, con su texto del BOCG y lo
    que dijo ``puntos_iniciativas``."""
    from aqpv import llm
    from aqpv.stages import puntos_iniciativas

    clean = curated.parent / "clean"
    c = clean / "congreso"
    pl.read_parquet(c / "votaciones.parquet").with_columns(
        titulo=pl.lit("Mociones consecuencia de interpelaciones urgentes."),
        texto_expediente=pl.lit("Moción del GP, sobre vivienda."),
        titulo_subgrupo=pl.lit("Punto 6."),
        texto_subgrupo=pl.lit(""),
    ).write_parquet(c / "votaciones.parquet")
    i = clean / "iniciativas"
    i.mkdir()
    pl.DataFrame({"votacion": ["v1"], "iniciativa": ["173/000078"]}).write_parquet(
        i / "votacion_iniciativa.parquet"
    )
    pl.DataFrame({"iniciativa": ["173/000078"], "tipo": ["mocion"], "titulo": ["Moción"],
                  "autor": ["GP"]}).write_parquet(i / "iniciativas.parquet")  # fmt: skip
    bloque = "[BOCG-15-D-291]\n" + "\n".join(BOCG.split("\n")[2:])
    pl.DataFrame({"iniciativa": ["173/000078"], "ficha": ["https://congreso/ficha"],
                  "boletines": [["BOCG-15-D-291"]], "texto": [bloque]}).write_parquet(
        i / "textos.parquet")  # fmt: skip
    pl.DataFrame({"bocg": ["BOCG-15-D-291"], "pdf": ["https://congreso/B.PDF"],
                  "texto": [BOCG]}).write_parquet(i / "boletines.parquet")  # fmt: skip
    ((ini, entrada),) = puntos_iniciativas.items(clean)
    proposals = curated.parent / "proposals"
    llm.Proposals("puntos_iniciativas", proposals).add([{
        "id": ini, "input_sha": sha or llm.sha(entrada), "prompt_sha": "p", "model": "m",
        "generated_at": "t", "output": {"votaciones": [{"votacion": "v1", **record_output}]},
    }])  # fmt: skip
    efectos(curated, ["vivienda,a,x,2,documentada,congreso:v1,", "vivienda,a,y,0,estimada,,"])


def test_vote_source_has_meaning_quote_and_link_to_its_page(curated):
    _con_iniciativa(curated, {"significado_si": "Votar sí es desalojar antes.",
                              "texto_votado": PUNTO, "fiable": True})  # fmt: skip
    b = build(curated)
    src = b.quiz["sources"]["congreso:v1"]
    assert src["url"] == "https://congreso/ficha"  # la ficha, no el JSON
    assert src["meaning"] == "Votar sí es desalojar antes."
    assert src["quote"] == PUNTO
    assert src["quoteUrl"].startswith("https://congreso/B.PDF#page=15:~:text=Luchar%20contra")
    assert not [w for w in b.warnings if "sin cita" in w]


def test_vote_quote_left_out_when_stale_or_not_literal(curated):
    _con_iniciativa(curated, {"significado_si": "S.", "texto_votado": PUNTO}, sha="viejo")
    b = build(curated)
    src = b.quiz["sources"]["congreso:v1"]
    assert src["meaning"] == "S." and "quote" not in src and "quoteUrl" not in src
    assert any("1 votaciones del test" in w and "desfasada" in w for w in b.warnings)


def test_currents_are_a_parallel_profile(curated):
    efectos(curated, ["vivienda,a,x,2,documentada,prog-x,", "vivienda,a,y,0,estimada,,"])
    (curated / "corrientes.csv").write_text(
        "corriente,nombre,siglas,titulo,url,formato,idioma,nota\n"
        "lib,Liberales,LIB,Principios,https://lib.org/p.pdf,pdf,en,\n"
        "eco,Ecologistas,ECO,Carta,https://eco.org/carta,html,es,\n"
    )
    (curated / "tests" / "votaciones" / "efectos_corrientes.csv").write_text(
        "pregunta,respuesta,corriente,valor,nivel,cita,pagina,razon,nota\n"
        "vivienda,a,lib,-2,deducida,Free markets,3,Choca con el mercado libre.,acuerdo A/B\n"
        "vivienda,b,lib,2,deducida,Free markets,3,Encaja con el mercado libre.,acuerdo A/B\n"
        "vivienda,a,eco,0,no_consta,,1,,no consta (A y B)\n"
    )
    q = build(curated).quiz
    assert [c["id"] for c in q["currents"]] == ["lib", "eco"]
    a, b = q["questions"][0]["answers"]
    assert a["currentEffects"] == {"lib": -2, "eco": 0}  # todas, con 0 donde no consta
    assert b["currentEffects"] == {"lib": 2, "eco": 0}
    ev = a["currentEvidence"]["lib"]
    assert ev["level"] == "deduced" and ev["reasoning"] == "Choca con el mercado libre."
    assert "eco" not in a["currentEvidence"]
    (sid,) = ev["sources"]
    assert b["currentEvidence"]["lib"]["sources"] == [sid]  # la misma cita, una fuente
    assert q["sources"][sid] == {
        "type": "principles",
        "title": "Principios, p. 3",
        "url": "https://lib.org/p.pdf#page=3",
        "quote": "Free markets",
        "quoteUrl": "https://lib.org/p.pdf#page=3",  # sin clean/corrientes no se resalta
    }


def test_no_currents_without_their_efectos(curated):
    efectos(curated, ["vivienda,a,x,2,documentada,prog-x,", "vivienda,a,y,0,estimada,,"])
    q = build(curated).quiz
    assert "currents" not in q and "currentEffects" not in q["questions"][0]["answers"][0]
