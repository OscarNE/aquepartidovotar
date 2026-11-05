from urllib.parse import unquote

from aqpv import citas

PUNTO = "6. Luchar contra la ocupación ilegal de viviendas en un plazo de 24-48 horas."
TEXTO = "\n".join(
    [
        "[BOCG-15-D-1]",
        "[Página 14]",
        "Moción.",
        "'El Congreso insta al Gobierno a:",
        "5. Reducir el IVA.",
        "[Página 15]",
        PUNTO + "'",
        "Enmienda de modificación.",
        "6. Luchar contra la ocupación ilegal de vivienda y otra cosa.",
    ]
)


def test_literal_ignores_line_breaks_page_marks_and_quote_style():
    cita = "Moción. «El Congreso insta al Gobierno a: 5. Reducir el IVA. 6. Luchar contra la"
    assert citas.revisar(TEXTO, cita, None) is None
    o = citas.localizar(TEXTO, cita, None)
    assert o.bloque.bocg == "BOCG-15-D-1"
    assert o.pagina == 14  # donde empieza
    assert o.literal.startswith("Moción. 'El Congreso insta")  # tal como está en el boletín


def test_elisions_are_literal_parts_in_order():
    cita = "El Congreso insta al Gobierno a: ... 6. Luchar contra la ocupación ilegal de viviendas"
    o = citas.localizar(TEXTO, cita, None)
    assert o.literal == (
        "El Congreso insta al Gobierno a:"
        + citas.SEPARADOR
        + "6. Luchar contra la ocupación ilegal de viviendas"
    )
    assert o.pagina == 14
    desordenada = "6. Luchar contra la ocupación ilegal ... El Congreso insta al Gobierno"
    assert "no en ese orden" in citas.revisar(TEXTO, desordenada, None)


def test_not_literal_says_where_it_diverges():
    e = citas.revisar(TEXTO, "6. Luchar contra la ocupación ilegal de pisos vacíos", None)
    assert "coincide hasta «…6. Luchar contra la ocupación ilegal de»" in e
    assert "ahí el texto sigue «viviendas" in e
    assert "no aparece en el texto" in citas.revisar(TEXTO, "Nada de esto está", None)


def test_few_repetitions_are_listed_to_choose():
    cita = "6. Luchar contra la ocupación ilegal de vivienda"  # moción y enmienda
    e = citas.revisar(TEXTO, cita, None)
    assert "aparece 2 veces" in e and "#1 · BOCG-15-D-1 p. 15" in e and "#2 ·" in e
    assert "Enmienda de modificación. ⟦" in e  # el contexto distingue la enmienda
    assert citas.revisar(TEXTO, cita, 2) is None
    assert "`ocurrencia` 3 no existe" in citas.revisar(TEXTO, cita, 3)
    assert citas.localizar(TEXTO, cita, 2).literal.startswith("6. Luchar")
    assert citas.localizar(TEXTO, cita, None) is None  # ambigua sin elegir


def test_many_repetitions_ask_to_lengthen_without_listing():
    texto = "[BOCG-15-D-2]\n[Página 3]\n" + "\n".join(["Se aprueba el punto."] * 7)
    e = citas.revisar(texto, "Se aprueba el punto.", None)
    assert "aparece 7 veces" in e and "alárgala" in e and "#1" not in e
    assert "BOCG-15-D-2 p. 3" in e


def test_unique_rejects_a_wrong_occurrence_and_empty_is_fine():
    assert "una sola vez" in citas.revisar(TEXTO, "5. Reducir el IVA.", 2)
    assert citas.revisar(TEXTO, "", None) is None


def _texto_del_enlace(url: str) -> list[str]:
    return [unquote(t) for t in url.split(":~:text=")[1].split(",")]


def test_link_has_page_and_text_fragment():
    o = citas.localizar(TEXTO, PUNTO, None)
    boletin = citas.plano(TEXTO.split("\n")[1:])
    url = citas.enlace("https://x/B.PDF", boletin, o)
    assert url.startswith("https://x/B.PDF#page=15:~:text=")
    terminos = _texto_del_enlace(url)
    assert terminos[0] == "6. Luchar contra la" and terminos[-1] == "plazo de 24-48 horas."
    assert "%2D" in url  # los guiones van escapados: separan prefijo y sufijo


def test_link_adds_context_when_the_quote_repeats():
    texto = "[BOCG-15-D-3]\n" + "\n".join(
        ["Primero dice:", "Punto repetido igual.", "Luego otra vez:", "Punto repetido igual."]
    )
    o = citas.localizar(texto, "Punto repetido igual.", 2)
    url = citas.enlace("https://x/C.PDF", citas.plano(texto.split("\n")[1:]), o)
    assert _texto_del_enlace(url) == ["vez:-", "Punto repetido igual."]


def test_link_falls_back_to_the_page():
    # Solo el contexto distingue la segunda, y lleva comillas: el PDF puede ponerlas
    # distintas que el HTML, así que no van en el enlace.
    texto = "[BOCG-15-D-4]\n" + "\n".join(["«Uno»", "Punto igual.", "«Dos»", "Punto igual."])
    o = citas.localizar(texto, "Punto igual.", 2)
    assert citas.enlace("https://x/D.PDF", citas.plano(texto.split("\n")[1:]), o) == (
        "https://x/D.PDF#page=1"
    )


def test_program_quote_is_found_like_it_was_checked():
    paginas = ["Portada.", "Índice.", "• CONSTRUIREMOS vivienda  pública en", "todo el país. Fin."]
    doc, a, b = citas.en_paginas(paginas, 3, "Construiremos vivienda pública en todo el país.")
    assert doc[a:b] == "CONSTRUIREMOS vivienda  pública en todo el país."  # cruza de página
    assert citas.en_paginas(paginas, 1, "Construiremos vivienda pública") is None  # otra página
    url = citas.resaltar("https://x/p.pdf#page=3", doc, a, b)
    assert url.startswith("https://x/p.pdf#page=3:~:text=CONSTRUIREMOS%20vivienda")
