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
    from aqpv.stages import reformular_preguntas as R

    entrada = {**PACK, "pregunta": q()}
    sin_id = {k: v for k, v in q().items() if k != "id"}  # llm.run quita el id
    assert R.validate(entrada, sin_id) is None
    assert "pack" in R.validate(entrada, {**sin_id, "votaciones": ["v9"]})


def test_suspendida():
    from aqpv.stages import reformular_preguntas as R

    ok = {"claridad": 4, "neutralidad": 5, "respuestas_ok": True}
    assert not R.suspendida(ok)
    assert R.suspendida({**ok, "neutralidad": 3})
    assert R.suspendida({**ok, "respuestas_ok": False})
