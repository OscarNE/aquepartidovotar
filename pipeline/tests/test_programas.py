from aqpv import banco, llm
from aqpv.clean import programas as C
from aqpv.stages import posiciones as P

CTX = P._contexto(
    "Programa X",
    [
        C.normalizar("Portada"),
        C.normalizar("Bajaremos el IVA de la luz al 5 % para to-\ndas las familias."),
    ],
)


def prop(cita, pagina=2):
    return {"propuestas": [{"resumen": "x", "cita": cita, "pagina": pagina}]}


def test_normalizar_joins_hyphenated_words_and_spaces():
    assert C.normalizar("para to-\ndas  las\nfamilias") == "para todas las familias"


def test_quotes_must_be_literal_on_their_page_or_the_next():
    e = {llm.CONTEXTO: CTX}
    assert P.validar(e, prop("Bajaremos el IVA de la luz al 5 % para todas las familias")) is None
    assert P.validar(e, prop("bajaremos el iva de la luz al 5 %", pagina=1)) is None  # cruza
    assert "no está literal" in P.validar(e, prop("Subiremos el IVA de la luz al 21 %"))
    assert "no existe" in P.validar(e, prop("Bajaremos el IVA", pagina=9))


def test_canon_ignores_quote_and_dash_styles():
    assert P.canon("«Sí» — ‘no’") == P.canon("\"sí\" - 'no'")


def test_program_bank_evidence_belongs_to_its_party():
    b = banco.PROGRAMAS
    assert b.de_partido({"partido": "pp"}, "pp") and not b.de_partido({"partido": "pp"}, "vox")
    assert b.etapa("preguntas") == "preguntas_programas"
    assert b.prompt("preguntas") == "preguntas_programas"  # tiene prompt propio
    assert b.prompt("puntuar_preguntas") == "puntuar_preguntas"  # usa el común
    assert banco.VOTACIONES.etapa("preguntas") == "preguntas"  # nombres de siempre
