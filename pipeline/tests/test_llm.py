import pytest

from aqpv import llm


@pytest.fixture
def stage():
    schema = {"type": "object", "properties": {"x": {"type": "string"}}, "required": ["x"]}
    return llm.Stage("t", "system", schema, "m")


@pytest.fixture
def fake_claude(monkeypatch, tmp_path):
    monkeypatch.setattr(llm, "PROPOSALS", tmp_path)
    monkeypatch.setattr(llm.Proposals.__init__, "__defaults__", (tmp_path,))
    calls = []

    def call(stage, items):
        calls.append([i["id"] for i in items])
        return [{"id": i["id"], "x": i["v"].upper()} for i in items], "modelo-exacto"

    monkeypatch.setattr(llm, "call_claude", call)
    return calls


def test_only_changed_items_are_resent(stage, fake_claude):
    items = [("a", {"v": "uno"}), ("b", {"v": "dos"})]
    llm.run(stage, items, log=lambda *_: None)
    llm.run(stage, items, log=lambda *_: None)
    llm.run(stage, [("a", {"v": "uno"}), ("b", {"v": "DOS!"})], log=lambda *_: None)
    assert fake_claude == [["a", "b"], ["b"]]
    rec = llm.Proposals("t").records["b"]
    assert rec["output"] == {"x": "DOS!"} and rec["model"] == "modelo-exacto"


def test_prompt_change_invalidates_everything(stage, fake_claude):
    items = [("a", {"v": "uno"})]
    llm.run(stage, items, log=lambda *_: None)
    other = llm.Stage("t", "system v2", stage.item_schema, "m")
    llm.run(other, items, log=lambda *_: None)
    assert fake_claude == [["a"], ["a"]]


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
    assert fake_claude == [["a"], ["b"], ["a"]]


def test_saved_record_that_no_longer_validates_is_pending(stage, fake_claude):
    llm.run(stage, [("a", {"v": "uno"})], log=lambda *_: None)
    llm.run(stage, [("a", {"v": "uno"})], validate=lambda e, s: "ya no", log=lambda *_: None)
    assert fake_claude == [["a"], ["a"]]


def test_batch_schema_does_not_duplicate_existing_id():
    schema = {"type": "object", "properties": {"id": {"type": "string"}}, "required": ["id"]}
    item = llm.Stage("t", "s", schema, "m").batch_schema()["properties"]["items"]["items"]
    assert item["required"] == ["id"]
