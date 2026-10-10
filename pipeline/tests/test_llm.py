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
