from aqpv import select


def ev(id_, tema, punt, grupo=None, descartada=None, adoptada=False):
    return {"id": id_, "tema": tema, "grupo": grupo or id_, "puntuacion": punt,
            "division": punt, "calidad": punt, "relevancia": punt, "problemas": "",
            "ronda": 0, "descartada": descartada, "adoptada": adoptada}  # fmt: skip


def ids(out):
    return [e["id"] for e in out]


def test_round_robin_by_topic_best_first_within_each_round():
    evals = [ev("a1", "a", 0.9), ev("a2", "a", 0.8), ev("a3", "a", 0.7),
             ev("b1", "b", 0.95), ev("c1", "c", 0.1)]  # fmt: skip
    out = select.seleccionar(evals, ["a", "b", "c"], n=5)
    # vuelta 1: b1, a1, c1 (por puntuación); vuelta 2: a2; vuelta 3: a3 (b y c sin más)
    assert ids(out) == ["b1", "a1", "c1", "a2", "a3"]
    assert [e["posicion"] for e in out] == [1, 2, 3, 4, 5]


def test_cuts_at_n_and_marks_the_rest():
    evals = [ev("a1", "a", 0.9), ev("a2", "a", 0.8), ev("b1", "b", 0.5), ev("b2", "b", 0.4)]
    out = select.seleccionar(evals, ["a", "b"], n=3)
    assert ids(out) == ["a1", "b1", "a2"]
    assert evals[3]["descartada"] == "fuera de cupo"


def test_levels_follow_position_the_short_test_one_per_topic():
    temas = [f"t{t}" for t in range(5)]
    evals = [ev(f"t{t}-{k}", f"t{t}", 1 - k / 10 - t / 100) for t in range(5) for k in range(3)]
    out = select.seleccionar(evals, temas, n=12)
    assert [e["nivel"] for e in out] == [5] * 5 + [50] * 7
    assert sorted(e["tema"] for e in out[:5]) == temas


def test_duplicates_keep_best_and_adopted_wins_ties():
    evals = [ev("a1", "a", 0.5, grupo="g"), ev("b1", "b", 0.9, grupo="g"), ev("b2", "b", 0.2)]
    assert ids(select.seleccionar(evals, ["a", "b"])) == ["b1", "b2"]
    assert "duplicada" in evals[0]["descartada"]
    evals = [ev("a1", "a", 0.5, grupo="g", adoptada=True), ev("b1", "b", 0.5, grupo="g")]
    assert ids(select.seleccionar(evals, ["a", "b"])) == ["a1"]


def test_skips_discarded_and_ties_by_id():
    evals = [ev("b", "t", 0.5), ev("a", "t", 0.5), ev("c", "t", 0.9, descartada="suspende")]
    assert ids(select.seleccionar(evals, ["t"], n=1)) == ["a"]


def test_division_measures_split():
    assert select.division({"posiciones": {"x": "si", "y": "no", "z": None}}) == 1.0
    assert select.division({"posiciones": {"x": "si", "y": "si"}}) == 0.0


def test_shared_topics_are_penalised_across_themes():
    evals = [
        {**ev("a1", "a", 0.9), "asuntos": ["israel"]},
        {**ev("b1", "b", 0.85), "asuntos": ["israel"]},
        {**ev("b2", "b", 0.8), "asuntos": ["vivienda"]},
        {**ev("c1", "c", 0.7), "asuntos": ["israel", "otan"]},
    ]
    out = select.seleccionar(evals, ["a", "b", "c"], n=3)
    # b1 (0.85 - 0.1) pierde frente a b2 (0.8); c1 (0.7 - 0.1) entra igual: único de c
    assert ids(out) == ["a1", "b2", "c1"]
    assert out[1]["ajustada"] == 0.8 and out[2]["ajustada"] == 0.6


def test_binary_question_scores_lower():
    from aqpv import banco

    banco.usar("votaciones")
    nota = {"claridad": 5, "neutralidad": 5, "distinguibles": 5, "respuestas_ok": True,
            "relevancia": 5, "problemas": ""}  # fmt: skip
    pack = {"votaciones": [{"votacion": "v1", "posiciones": {"x": "si", "y": "no"}}]}

    def estado(n):
        rs = [{"id": f"r{i}", "texto": "R"} for i in range(n)]
        q = {"id": f"q{n}", "texto": "¿Q?", "respuestas": rs, "votaciones": ["v1"]}
        return {"pregunta": q, "nota": nota, "ronda": 0, "tema": "t", "adoptada": False}

    dos, tres = (select.evaluar(estado(n), pack, f"q{n}") for n in (2, 3))
    assert dos["binaria"] and not tres["binaria"]
    assert tres["puntuacion"] == 1.0 and dos["puntuacion"] == 1.0 - select.BINARIA
