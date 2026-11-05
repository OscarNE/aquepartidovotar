from aqpv import defectos
from aqpv.stages import mejora, revision
from aqpv.stages.efectos import sincronizar


def test_null_answer():
    ds = defectos.buscar({"a": {"x": 1, "y": -1}, "b": {"x": 0, "y": 0}})
    assert [(d.tipo, d.respuestas) for d in ds] == [("nula", ("b",))]


def test_intensity_only():
    ds = defectos.buscar({"a": {"x": 2, "y": -1}, "b": {"x": 1, "y": -2}, "c": {"x": -1, "y": 1}})
    assert [(d.tipo, d.respuestas) for d in ds] == [("intensidad", ("a", "b"))]


def test_zero_to_one_is_a_different_stance():
    assert defectos.buscar({"a": {"x": 1, "y": 0}, "b": {"x": 1, "y": 1}}) == []


def test_null_answers_do_not_pair():
    ds = defectos.buscar({"a": {"x": 0}, "b": {"x": 0}, "c": {"x": 1}})
    assert [d.tipo for d in ds] == ["nula", "nula"]


PREGUNTA = {"texto": "¿Q?", "contexto": "", "respuestas": [{"id": "a", "texto": "A"},
                                                            {"id": "b", "texto": "B"}]}  # fmt: skip


def entrada(puede=True):
    return {"pregunta": PREGUNTA, "puede_reescribir": puede}


def salida(decision, respuestas=(), **kw):
    return {"decision": decision, "razon": "r", "texto": kw.get("texto", ""), "contexto": "",
            "respuestas": list(respuestas)}  # fmt: skip


def test_validar_pregunta():
    assert revision.validar_pregunta(entrada(), salida("mantener")) is None
    assert "va vacía" in revision.validar_pregunta(entrada(), salida("excluir", [{"id": "a"}]))
    nueva = [{"id": "a", "texto": "A"}, {"id": "c", "texto": "C"}]
    assert revision.validar_pregunta(entrada(), salida("reescribir", nueva, texto="¿Q?")) is None
    assert "ya es una reescritura" in revision.validar_pregunta(
        entrada(puede=False), salida("reescribir", nueva, texto="¿Q?")
    )
    igual = salida("reescribir", PREGUNTA["respuestas"], texto="¿Q?")
    assert "es mantener" in revision.validar_pregunta(entrada(), igual)
    una = salida("reescribir", [{"id": "a", "texto": "A"}], texto="¿Q?")
    assert "entre 2 y 5" in revision.validar_pregunta(entrada(), una)


def test_revisar_applies_rewrite_then_exclusion():
    q0 = {**PREGUNTA, "id": "q", "votaciones": ["v1"]}
    v0 = mejora._version("q", q0, 0, {})
    respuestas = [{"id": "a", "texto": "A"}, {"id": "c", "texto": "C"}]
    nueva = {"texto": "¿Q2?", "contexto": "", "respuestas": respuestas}
    v1_clave = mejora.clave("q", {**q0, **nueva})
    decisiones = {
        v0["clave"]: {"decision": "reescribir", "razon": "r1", **nueva},
        v1_clave: {"decision": "excluir", "razon": "r2"},
    }
    e = mejora._revisar("q", v0, v0, {}, decisiones)
    assert e["pregunta"]["texto"] == "¿Q2?" and e["pregunta"]["votaciones"] == ["v1"]
    assert e["reescrituras"] == 1 and e["excluida"] == "r2" and len(e["traza"]) == 2
    assert mejora._revisar("q", v0, v0, {}, {})["excluida"] is None


def fila(r, valor, version="v1", nota="acuerdo A/B"):
    return {"pregunta": "q", "respuesta": r, "partido": "x", "valor": str(valor), "nota": nota,
            "version": version}  # fmt: skip


def test_sincronizar():
    clave = ("pregunta", "respuesta", "partido")
    otra = {**fila("a", 1), "pregunta": "otra"}
    # Misma versión y no dudosa: se conserva la de curated (una corrección a mano).
    out, n = sincronizar([fila("a", 2), otra], [fila("a", 1)], clave)
    assert [r["valor"] for r in out if r["pregunta"] == "q"] == ["2"] and otra in out
    # Dudosa: la sustituye la propuesta.
    out, _ = sincronizar([fila("a", 2, nota="DUDOSO, revisar")], [fila("a", 1)], clave)
    assert [r["valor"] for r in out] == ["1"]
    # Otra versión: sustituida, y lo que la propuesta ya no trae, fuera.
    out, n = sincronizar([fila("a", 2, "v0"), fila("b", 0, "v0")], [fila("a", 1)], clave)
    assert [(r["respuesta"], r["valor"]) for r in out] == [("a", "1")]
    assert n["sustituidas"] == 1 and n["quitadas"] == 1
    # Pregunta fuera de la propuesta cuya respuesta ya no existe (reescrita): fuera.
    out, n = sincronizar([otra, {**otra, "respuesta": "b"}], [fila("a", 1)], clave,
                         {("otra", "a"), ("q", "a")})  # fmt: skip
    assert otra in out and len(out) == 2 and n["quitadas"] == 1
