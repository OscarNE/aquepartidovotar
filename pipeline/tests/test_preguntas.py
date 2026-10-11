import tomllib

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
    monkeypatch.setattr(P, "CURATED", tmp_path)
    monkeypatch.setattr(P, "DATA", tmp_path)
    monkeypatch.setattr(P, "REVIEW", tmp_path / "review.md")
    monkeypatch.setattr(P, "render_review", lambda: "")
    rec = {"id": "vivienda", "model": "m", "prompt_sha": "abc"}
    monkeypatch.setattr(P, "candidatas", lambda: {"vivienda-alquiler": (q(), rec)})

    assert P.adopt("vivienda-alquiler", 3) == 0
    data = tomllib.loads((tmp_path / "preguntas" / "vivienda-alquiler.toml").read_text())
    assert data["tema"] == "vivienda" and data["orden"] == 3
    assert data["texto"] == '¿Regular el "alquiler"?'
    assert [r["id"] for r in data["respuestas"]] == ["si", "no", "depende"]
    assert P.adopt("vivienda-alquiler", 3) == 1
    assert P.adopt("no-existe", 1) == 1


def test_reformulada_must_use_pack_votes():
    import json

    from aqpv import llm
    from aqpv.stages import mejora as M

    contexto = "Pack del tema (votaciones):\n" + json.dumps(PACK["votaciones"])
    entrada = {"tema": "vivienda", "pregunta": q(), llm.CONTEXTO: contexto}
    sin_id = {k: v for k, v in q().items() if k != "id"}  # llm.run quita el id
    assert M.validar_reformulada(entrada, sin_id) is None
    assert "pack" in M.validar_reformulada(entrada, {**sin_id, "votaciones": ["v9"]})


def test_suspendida():
    from aqpv.stages import mejora as M

    ok = {"claridad": 4, "neutralidad": 5, "respuestas_ok": True}
    assert not M.suspendida(ok)
    assert M.suspendida({**ok, "neutralidad": 3})
    assert M.suspendida({**ok, "respuestas_ok": False})


def test_version_chain_stops_at_pass_or_limit():
    from aqpv.stages import mejora as M

    qid = "vivienda-alquiler"
    mal = {"claridad": 2, "neutralidad": 5, "respuestas_ok": True}
    bien = {"claridad": 5, "neutralidad": 5, "respuestas_ok": True}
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
