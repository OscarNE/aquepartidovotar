from datetime import date

import polars as pl

from aqpv.clean import iniciativas as ci
from aqpv.sources import iniciativas as si

BOLETIN = (
    '<div><p class="textoCompleto"><br>ÍNDICE<br/>'
    "162/000091 Proposición no de Ley presentada por el GP, para favorecer X.<br/>"
    "PROPOSICIONES NO DE LEY<br/>162/000091<br/>Texto de la<br/>enmienda.<br/>"
    "<p style='text-align:center'><a name='(Página2)'><b>Página 2</b></a></p><br/>"
    "El Pleno ha acordado aprobar:<br/>1. Punto uno.<br/>"
    "162/000092<br/>Otra iniciativa.<br/>INTERPELACIONES<br/>"
    "</p>\n</div>"
)


def test_secciones_skip_index_and_keep_page_marks():
    lines = si.texto_boletin(BOLETIN)
    assert lines[0] == "[Página 1]" and "[Página 2]" in lines and "Página 2" not in lines
    # Cada bloque empieza por la página en que empieza y marca las que cruza.
    assert si.secciones(lines, "162/000091") == [
        "[Página 1]\nTexto de la\nenmienda.\n[Página 2]\nEl Pleno ha acordado aprobar:\n"
        "1. Punto uno."
    ]
    assert si.secciones(lines, "162/000092") == ["[Página 2]\nOtra iniciativa."]


def test_secciones_drop_trailing_page_marks():
    lines = ["[Página 1]", "162/000091", "Texto.", "[Página 2]", "162/000092", "Otro."]
    assert si.secciones(lines, "162/000091") == ["[Página 1]\nTexto."]


def test_pdf_boletin_is_the_bulletins_own():
    html = (
        "<a href='/public_oficiales/L12/CONG/BOCG/D/BOCG-12-D-148.PDF'>otro</a>"
        '<a href="/public_oficiales/L15/CONG/BOCG/D/BOCG-15-D-117.PDF">pdf</a>'
    )
    assert si.pdf_boletin(html, "BOCG-15-D-117") == (
        "https://www.congreso.es/public_oficiales/L15/CONG/BOCG/D/BOCG-15-D-117.PDF"
    )
    assert si.pdf_boletin(html, "BOCG-15-D-1") is None


def test_parse_bocg_links():
    html = '<a href="x&_publicaciones_id_texto=(BOCG-15-D-63.CODI.)">a</a>' * 2
    assert si.parse_bocg_links(html) == ["BOCG-15-D-63"]


def test_parse_votacion_variants():
    texto = "Proposición no de Ley del Grupo Parlamentario VOX, sobre la vivienda.\nSe vota así."
    assert ci.parse_votacion(texto) == ("grupo parlamentario vox", "sobre la vivienda")
    assert ci.parse_votacion("Del Grupo Parlamentario Socialista, para X. Se vota así.") == (
        "grupo parlamentario socialista",
        "para x",
    )


INIS = pl.DataFrame(
    {
        "iniciativa": ["162/000001", "162/000002", "173/000001"],
        "tipo": ["pnl", "pnl", "mocion"],
        "titulo": [
            "Proposición no de Ley sobre la vivienda asequible.",
            "Proposición no de Ley sobre la vivienda asequible.",
            "Moción consecuencia de interpelación urgente sobre el empleo juvenil en España.",
        ],
        "autor": [
            "Grupo Parlamentario VOX",
            "Grupo Parlamentario Socialista",
            "Grupo Parlamentario VOX",
        ],
        "presentada": [date(2024, 1, 1)] * 3,
        "resultado": [None] * 3,
    }
)


def test_enlazar_exact_requires_author_group():
    e = ci.Enlazador(INIS)
    t = "Proposición no de Ley del Grupo Parlamentario Socialista, sobre la vivienda asequible."
    assert e.enlazar("pnl", t) == ("162/000002", "exacto", 1.0)


def test_enlazar_fuzzy_and_none():
    e = ci.Enlazador(INIS)
    ini, metodo, _ = e.enlazar(
        "mocion", "Del Grupo Parlamentario VOX, sobre el empleo juvenil en toda España."
    )
    assert (ini, metodo) == ("173/000001", "similitud")
    assert e.enlazar("mocion", "Del Grupo Parlamentario VOX, sobre pesca.")[:2] == (
        None,
        "sin_enlace",
    )


def test_manual_link_applies_to_all_points_of_same_expediente():
    e = ci.Enlazador(INIS)
    texto = "Del Grupo Parlamentario VOX, sobre pesca.\nVotación separada"
    vot = pl.DataFrame(
        {
            "votacion": ["v1", "v2"],
            "titulo": ["Mociones consecuencia de interpelaciones urgentes."] * 2,
            "texto_expediente": [texto, texto],
            "fecha": [date(2024, 2, 1)] * 2,
        }
    )
    out = ci.enlazar_votaciones(vot, e, {"v1": "173/000001"})
    assert out["iniciativa"].to_list() == ["173/000001"] * 2
    assert out["metodo"].to_list() == ["manual"] * 2
