import pytest

from aqpv import llm
from aqpv.clean.corrientes import texto_html
from aqpv.stages import corrientes as c


def cas(nivel, valor=0, cita="", razon=""):
    if nivel != "no_consta" and not cita:
        cita, razon = "Defendemos impuestos bajos", "r"
    return {"respuesta": "r1", "nivel": nivel, "valor": valor, "cita": cita, "pagina": 1,
            "razon": razon}  # fmt: skip


@pytest.mark.parametrize(
    "a,b,tipo,valor,nivel",
    [
        (cas("no_consta"), cas("no_consta"), "no_consta", 0, "no_consta"),
        (cas("explicita", 2), cas("explicita", 2), "acuerdo", 2, "explicita"),
        (cas("deducida", -1), cas("explicita", -1), "acuerdo", -1, "deducida"),
        (cas("explicita", 2), cas("explicita", 1), "leve", 1, "explicita"),
        (cas("explicita", 2), cas("explicita", -1), "conflicto", None, None),
        (cas("explicita", 2), cas("no_consta"), "conflicto", None, None),
        # Una deducción sin acuerdo no cuenta, ni va al árbitro.
        (cas("deducida", 2), cas("no_consta"), "sin_acuerdo", 0, "no_consta"),
        (cas("deducida", 2), cas("deducida", 1), "sin_acuerdo", 0, "no_consta"),
        (cas("deducida", 2), cas("explicita", 1), "sin_acuerdo", 0, "no_consta"),
    ],
)
def test_comparar(a, b, tipo, valor, nivel):
    t, combinada = c.comparar(a, b)
    assert t == tipo
    if valor is None:
        assert combinada is None
    else:
        assert (combinada["valor"], combinada["nivel"]) == (valor, nivel)


ENTRADA = {
    "texto": "¿Subir el IRPF?",
    "contexto": "",
    "respuestas": [{"id": "r1", "texto": "Sí"}, {"id": "r2", "texto": "No"}],
    llm.CONTEXTO: "Declaración de principios de X (X): T\n\n[p. 1] Defendemos impuestos "
    "bajos y un Estado limitado.\n[p. 2] Otra cosa.",
}


def test_validar_codificacion():
    ok = {"efectos": [cas("deducida", -2), {**cas("no_consta"), "respuesta": "r2"}]}
    assert c.validar_codificacion(ENTRADA, ok) is None
    falta = {"efectos": [cas("no_consta")]}
    assert "una entrada por respuesta" in c.validar_codificacion(ENTRADA, falta)
    inventada = {"efectos": [cas("explicita", 2, cita="Subiremos el IRPF", razon="r"),
                             {**cas("no_consta"), "respuesta": "r2"}]}  # fmt: skip
    assert "no está literal" in c.validar_codificacion(ENTRADA, inventada)
    con_valor = {"efectos": [cas("no_consta"), {**cas("no_consta", 1), "respuesta": "r2"}]}
    assert "valor es 0" in c.validar_codificacion(ENTRADA, con_valor)


def test_arbiter_cannot_deduce():
    entrada = {**ENTRADA, "desacuerdos": [{"respuesta": "r1"}]}
    salida = {"decisiones": [{**cas("deducida", -2), "seguro": True}]}
    assert "no vale aquí" in c.validar_arbitraje(entrada, salida)


def test_texto_html_drops_scripts_and_menus():
    html = (
        "<html><head><style>p{}</style><script>var x=1</script></head><body>"
        "<nav>Inicio | Noticias</nav><h1>Principios</h1><p>Somos <b>libres</b>.</p>"
        "<footer>© 2026</footer></body></html>"
    )
    assert texto_html(html) == "Principios Somos libres."
