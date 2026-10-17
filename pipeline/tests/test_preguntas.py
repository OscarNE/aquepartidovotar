import tomllib

from aqpv import banco
from aqpv.stages import preguntas as P

PACK = {"tema": "vivienda", "votaciones": [{"votacion": "v1"}, {"votacion": "v2"}]}


def q(**kw):
    base = {
        "id": "vivienda-alquiler",
        "texto": '¿Regular el "alquiler"?',
        "contexto": "",
        "respuestas": [
            {"id": "si", "texto": "Sí"},
            {"id": "no", "texto": "No"},
            {"id": "depende", "texto": "Depende"},
        ],  # fmt: skip
        "votaciones": ["v1"],
        "justificacion": "A y B votaron sí.",
    }
    return {**base, **kw}


def test_validate_ok_and_errors():
    assert P.validate(PACK, {"preguntas": [q()]}) is None
    pack_ma = {**PACK, "tema": "medio_ambiente"}
    assert P.validate(pack_ma, {"preguntas": [q(id="medio_ambiente-lobo")]}) is None
    assert "tema" in P.validate(PACK, {"preguntas": [q(id="otra-cosa")]})
    assert "repetido" in P.validate(PACK, {"preguntas": [q(), q()]})
    assert "pack" in P.validate(PACK, {"preguntas": [q(votaciones=["v9"])]})


def test_adopt_writes_valid_toml_and_never_overwrites(tmp_path, monkeypatch):
    (tmp_path / "preguntas").mkdir()
    monkeypatch.setattr(banco, "_actual", banco.en(tmp_path))
    monkeypatch.setattr(P, "DATA", tmp_path)
    monkeypatch.setattr(P, "review", lambda: tmp_path / "review.md")
    monkeypatch.setattr(P, "render_review", lambda: "")
    rec = {"id": "vivienda", "model": "m", "prompt_sha": "abc"}
    monkeypatch.setattr(P, "candidatas", lambda: {"vivienda-alquiler": (q(), rec)})

    assert P.adopt("vivienda-alquiler") == 0
    data = tomllib.loads((tmp_path / "preguntas" / "vivienda-alquiler.toml").read_text())
    assert data["tema"] == "vivienda" and data["votaciones"] == ["v1"]
    assert data["texto"] == '¿Regular el "alquiler"?'
    assert [r["id"] for r in data["respuestas"]] == ["si", "no", "depende"]
    assert P.adopt("vivienda-alquiler") == 1
    assert P.adopt("no-existe") == 1


def test_validate_rejects_ids_already_taken():
    entrada = {**PACK, "ids_ocupados": ["vivienda-alquiler"]}
    assert "repetido" in P.validate(entrada, {"preguntas": [q()]})


def test_cuota_reparte_por_igual_y_compensa_lo_agotado():
    # 3 temas, 10 preguntas: hace falta llegar a 4 en los abiertos
    assert P.cuota({"a": 0, "b": 0, "c": 0}, set(), n=10) == 4
    # c se agotó con 1: a y b tienen que llegar a 5
    assert P.cuota({"a": 0, "b": 0, "c": 1}, {"c"}, n=10) == 5
    assert P.cuota({"a": 6, "b": 4}, set(), n=10) == 0  # ya hay bastantes
    assert P.cuota({"a": 1}, {"a"}, n=10) is None  # todo agotado


def estado(qid, tema, item=None, ok=True):
    nota = {"claridad": 5 if ok else 1, "neutralidad": 5, "distinguibles": 5, "respuestas_ok": True}
    return {"pregunta": {"id": qid}, "tema": tema, "nota": nota, "adoptada": item is None,
            "registro": None if item is None else {"id": item}}  # fmt: skip


def test_plan_pide_a_los_temas_por_debajo_de_la_cuota(monkeypatch):
    monkeypatch.setattr(P, "N", 6)
    estados = {"a1": estado("a1", "a"), "a2": estado("a2", "a"), "a3": estado("a3", "a")}
    assert P.plan(0, estados, ["a", "b"]) == {"a": 4, "b": 4}  # la primera, fija
    # ronda 1: a tiene 3 adoptadas, b sacó 2 aptas, c ninguna -> c agotado, b compensa
    estados |= {"b1": estado("b1", "b", "b"), "b2": estado("b2", "b", "b"),
                "c1": estado("c1", "c", "c", ok=False)}  # fmt: skip
    assert P.plan(1, estados, ["a", "b", "c"]) == {"b": 2}
    # lo de rondas posteriores no cuenta al recalcular una ronda anterior
    estados["b3"] = estado("b3", "b", "b#1")
    assert P.plan(1, estados, ["a", "b", "c"]) == {"b": 2}


def test_reformulada_must_use_pack_votes():
    import json

    from aqpv import llm
    from aqpv.stages import mejora as M

    contexto = "Pack del tema (votaciones):\n" + json.dumps(PACK["votaciones"])
    entrada = {"tema": "vivienda", "pregunta": q(), llm.CONTEXTO: contexto}
    sin_id = {k: v for k, v in q().items() if k != "id"}  # llm.run quita el id
    assert M.validar_reformulada(entrada, sin_id) is None
    assert "pack" in M.validar_reformulada(entrada, {**sin_id, "votaciones": ["v9"]})


def test_mejorable_y_apta():
    from aqpv.stages import mejora as M

    ok = {"claridad": 4, "neutralidad": 5, "distinguibles": 4, "respuestas_ok": True}
    assert not M.mejorable(ok) and M.apta(ok)
    assert M.mejorable({**ok, "neutralidad": 3}) and M.apta({**ok, "neutralidad": 3})
    assert M.mejorable({**ok, "respuestas_ok": False}) and M.apta({**ok, "respuestas_ok": False})
    assert not M.apta({**ok, "distinguibles": 2})


def test_version_chain_stops_at_pass_or_limit():
    from aqpv.stages import mejora as M

    qid = "vivienda-alquiler"
    mal = {"claridad": 2, "neutralidad": 5, "distinguibles": 5, "respuestas_ok": True}
    bien = {"claridad": 5, "neutralidad": 5, "distinguibles": 5, "respuestas_ok": True}
    v0, v1, v2, v3 = (q(texto=f"v{i}") for i in range(4))
    k = [M.clave(qid, v) for v in (v0, v1, v2, v3)]

    # v0 suspende, v1 aprueba: se queda en v1 aunque haya más reformulaciones
    cadena = M.versiones(qid, v0, {k[0]: mal, k[1]: bien}, {k[0]: v1, k[1]: v2})
    assert [v["texto"] for v in cadena] == ["v0", "v1"]

    # todas suspenden: como mucho MAX_REFORMULACIONES reformulaciones
    cadena = M.versiones(qid, v0, {x: mal for x in k}, {k[0]: v1, k[1]: v2, k[2]: v3})
    assert len(cadena) == M.MAX_REFORMULACIONES + 1

    # una versión sin nota no avanza
    assert len(M.versiones(qid, v0, {}, {k[0]: v1})) == 1


def test_same_content_same_key():
    from aqpv.stages import mejora as M

    assert M.clave("a", q()) == M.clave("a", q(justificacion="otra"))  # no cuenta para la nota
    assert M.clave("a", q()) != M.clave("a", q(texto="otro"))


def test_round_input_depends_only_on_earlier_candidates(monkeypatch):
    rec = lambda i: {"id": i}  # noqa: E731
    cands = {"vivienda-a": (q(id="vivienda-a"), rec("vivienda")),
             "vivienda-b": (q(id="vivienda-b"), rec("vivienda#1"))}  # fmt: skip
    monkeypatch.setattr(P, "candidatas", lambda: cands)
    monkeypatch.setattr(P.packs, "load", lambda kind: {"vivienda": PACK})
    ((_, r0),) = P.items(0, {"vivienda": 4})
    ((_, r1),) = P.items(1, {"vivienda": 2})
    assert r0["existentes"] == [] and r0["cuantas"] == 4
    assert [x["id"] for x in r1["existentes"]] == ["vivienda-a"]  # solo rondas anteriores
