import pytest

from aqpv import llm


@pytest.fixture
def stage():
    schema = {"type": "object", "properties": {"x": {"type": "string"}}, "required": ["x"]}
    return llm.Stage("t", "system", schema, "m")


@pytest.fixture
def fake_claude(monkeypatch, tmp_path):
    monkeypatch.setattr(llm, "PROPOSALS", tmp_path)
    monkeypatch.setattr(llm, "RUNS", tmp_path / "runs.jsonl")
    monkeypatch.setattr(llm.Proposals.__init__, "__defaults__", (tmp_path,))

    class Calls(list):
        contextos: list[str]
        ids: list[list[str]]

    calls = Calls()
    calls.contextos = []
    calls.ids = []

    def call(stage, items, contexto="", revisar=None):
        calls.append([i["v"] for i in items])  # el id que ve el modelo es un alias
        calls.ids.append([i["id"] for i in items])
        calls.contextos.append(contexto)
        assert all(llm.CONTEXTO not in i for i in items)  # el contexto no va en el mensaje
        usage = {"entrada": 1, "cache_escrita": 0, "cache_leida": 0, "salida": 1, "coste_usd": 0.0}
        return [{"id": i["id"], "x": i["v"].upper()} for i in items], "modelo-exacto", usage

    monkeypatch.setattr(llm, "call_claude", call)
    return calls


def test_only_changed_items_are_resent(stage, fake_claude):
    items = [("a", {"v": "uno"}), ("b", {"v": "dos"})]
    llm.run(stage, items, log=lambda *_: None)
    llm.run(stage, items, log=lambda *_: None)
    llm.run(stage, [("a", {"v": "uno"}), ("b", {"v": "DOS!"})], log=lambda *_: None)
    assert fake_claude == [["uno", "dos"], ["DOS!"]]
    assert fake_claude.ids == [["e1", "e2"], ["e1"]]  # alias cortos, se guardan con el real
    rec = llm.Proposals("t").records["b"]
    assert rec["output"] == {"x": "DOS!"} and rec["model"] == "modelo-exacto"


def test_prompt_change_invalidates_everything(stage, fake_claude):
    items = [("a", {"v": "uno"})]
    llm.run(stage, items, log=lambda *_: None)
    other = llm.Stage("t", "system v2", stage.item_schema, "m")
    llm.run(other, items, log=lambda *_: None)
    assert fake_claude == [["uno"], ["uno"]]


def test_batch_schema_requires_id(stage):
    item = stage.batch_schema()["properties"]["items"]["items"]
    assert item["required"] == ["id", "x"]


def test_invalid_output_is_not_saved_and_is_retried(stage, fake_claude):
    def validate(entrada, salida):
        return "mal" if salida["x"] == "MAL" else None

    stats = llm.run(stage, [("a", {"v": "mal"}), ("b", {"v": "ok"})], batch_size=1,
                    validate=validate, log=lambda *_: None)  # fmt: skip
    assert stats["lotes_fallidos"] == 1
    assert set(llm.Proposals("t").records) == {"b"}
    llm.run(stage, [("a", {"v": "mal"}), ("b", {"v": "ok"})], batch_size=1,
            validate=validate, log=lambda *_: None)  # fmt: skip
    assert fake_claude == [["mal"], ["ok"], ["mal"]]


def test_saved_record_that_no_longer_validates_is_pending(stage, fake_claude):
    llm.run(stage, [("a", {"v": "uno"})], log=lambda *_: None)
    llm.run(stage, [("a", {"v": "uno"})], validate=lambda e, s: "ya no", log=lambda *_: None)
    assert fake_claude == [["uno"], ["uno"]]


def test_batch_schema_does_not_duplicate_existing_id():
    schema = {"type": "object", "properties": {"id": {"type": "string"}}, "required": ["id"]}
    item = llm.Stage("t", "s", schema, "m").batch_schema()["properties"]["items"]["items"]
    assert item["required"] == ["id"]


def test_items_sharing_context_go_together_and_warm_first(stage, fake_claude):
    items = [
        ("a1", {"v": "1", llm.CONTEXTO: "pack A"}),
        ("b1", {"v": "2", llm.CONTEXTO: "pack B"}),
        ("a2", {"v": "3", llm.CONTEXTO: "pack A"}),
        ("a3", {"v": "4", llm.CONTEXTO: "pack A"}),
    ]
    llm.run(stage, items, batch_size=1, jobs=1, log=lambda *_: None)
    # primero un lote por contexto (calienta la caché), luego el resto
    assert fake_claude[:2] == [["1"], ["2"]]
    assert sorted(map(tuple, fake_claude[2:])) == [("3",), ("4",)]
    assert fake_claude.contextos[:2] == ["pack A", "pack B"]


def test_context_is_part_of_the_input(stage, fake_claude):
    llm.run(stage, [("a", {"v": "1", llm.CONTEXTO: "v1"})], log=lambda *_: None)
    llm.run(stage, [("a", {"v": "1", llm.CONTEXTO: "v2"})], log=lambda *_: None)
    assert fake_claude == [["1"], ["1"]]


def test_single_item_batch_accepts_any_returned_id(stage, monkeypatch, fake_claude):
    def call(stage, items, contexto="", revisar=None):
        usage = {"entrada": 1, "cache_escrita": 0, "cache_leida": 0, "salida": 1, "coste_usd": 0.0}
        return [{"id": "otro-id", "x": "X"}], "m", usage

    monkeypatch.setattr(llm, "call_claude", call)
    assert llm.run(stage, [("a@123", {"v": "x"})], log=lambda *_: None)["lotes_fallidos"] == 0
    assert llm.Proposals("t").records["a@123"]["output"] == {"x": "X"}


def test_runs_are_logged(stage, fake_claude, tmp_path):
    llm.run(stage, [("a", {"v": "uno"})], log=lambda *_: None)
    llm.run(stage, [("a", {"v": "uno"})], log=lambda *_: None)  # al día: no se registra
    (r,) = llm.ejecuciones(tmp_path / "runs.jsonl")
    assert r["etapa"] == "t" and r["hechos"] == 1 and r["lotes_fallidos"] == 0


def test_revisar_reports_errors_with_the_ids_the_model_sees(stage, monkeypatch, fake_claude):
    vistos = []

    def call(stage, items, contexto="", revisar=None):
        vistos.append(revisar([{"id": "e1", "x": "ok"}]))
        vistos.append(revisar([{"id": "e1", "x": "MAL"}, {"id": "e2", "x": "ok"}]))
        usage = {"entrada": 1, "cache_escrita": 0, "cache_leida": 0, "salida": 1, "coste_usd": 0.0}
        return [{"id": "e1", "x": "ok"}, {"id": "e2", "x": "ok"}], "m", usage

    monkeypatch.setattr(llm, "call_claude", call)
    validate = lambda e, s: "mal" if s["x"] == "MAL" else None  # noqa: E731
    stats = llm.run(stage, [("a", {"v": "1"}), ("b", {"v": "2"})], validate=validate,
                    log=lambda *_: None)  # fmt: skip
    assert stats["lotes_fallidos"] == 0
    assert vistos[0] == ["tienen que estar todos los ids: faltan ['e2'], sobran []"]
    assert vistos[1] == ["e1: mal"]  # el error lleva el id que ve el modelo
