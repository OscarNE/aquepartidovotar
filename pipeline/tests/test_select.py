from aqpv import select


def ev(id_, tema, punt, grupo=None, descartada=None):
    return {"id": id_, "tema": tema, "grupo": grupo or id_, "puntuacion": punt,
            "division": punt, "calidad": punt, "relevancia": punt, "problemas": "", "ronda": 0,
            "descartada": descartada}  # fmt: skip


def test_one_per_topic_first_then_best_with_cap():
    evals = [ev("a1", "a", 0.9), ev("a2", "a", 0.8), ev("a3", "a", 0.7), ev("b1", "b", 0.1)]
    out = select.seleccionar(evals, ["a", "b"], n=3, max_por_tema=2)
    assert [e["id"] for e in out] == ["a1", "a2", "b1"]  # b entra aunque puntúe poco
    assert next(e for e in evals if e["id"] == "a3")["descartada"] == "fuera de cupo"


def test_duplicates_keep_best_of_group():
    evals = [ev("a1", "a", 0.5, grupo="g"), ev("b1", "b", 0.9, grupo="g"), ev("b2", "b", 0.2)]
    out = select.seleccionar(evals, ["a", "b"], n=3, max_por_tema=2)
    assert [e["id"] for e in out] == ["b1", "b2"]
    assert "duplicada" in evals[0]["descartada"]


def test_deterministic_ties_by_id():
    evals = [ev("b", "t", 0.5), ev("a", "t", 0.5)]
    assert [e["id"] for e in select.seleccionar(evals, ["t"], n=1, max_por_tema=2)] == ["a"]


def test_division_measures_split():
    assert select.division({"posiciones": {"x": "si", "y": "no", "z": None}}) == 1.0
    assert select.division({"posiciones": {"x": "si", "y": "si"}}) == 0.0
