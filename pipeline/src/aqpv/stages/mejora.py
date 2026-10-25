"""Mejora de las preguntas candidatas: puntuar, reformular las mejorables, agrupar
duplicados y etiquetar asuntos. ``aqpv llm mejorar-preguntas`` ejecuta todo en orden.

Cada VERSIÓN de una pregunta (su texto, contexto y respuestas) se puntúa una sola vez:
la clave de la puntuación es ``<id>@<hash del contenido>``. Una versión que no cambia
conserva siempre la misma nota, y relanzar no la mueve.

    v0 (de ``preguntas``) ──puntuar──▶ ¿suspende? ──sí──▶ reformular ──▶ v1 ──puntuar──▶ …

Dos listones distintos:

- **mejorable** (alguna nota < MIN_MEJORA o respuestas incompletas): se reformula, como
  mucho MAX_REFORMULACIONES veces. Termina siempre: cada vuelta es una versión nueva y
  el número de vueltas es fijo.
- **apta** (ninguna nota < MIN_APTA): puede entrar en el test. Lo demás (respuestas
  incompletas, notas de 3) no descarta: resta en la puntuación de la selección.

De cada pregunta cuenta su MEJOR versión puntuada, no necesariamente la última.

**Revisión final** (``revision``): si Opus revisó la mejor versión (porque sus efectos
tenían defectos), manda su decisión. ``reescribir`` añade una versión nueva que retira a
todas las anteriores (se puntúa como cualquiera, pero no se reformula); ``excluir`` deja
la pregunta fuera (``excluida``); ``mantener`` la da por buena tal cual (``mantenida``).

Las adoptadas (curated) también se puntúan, sobre su texto actual: así compiten en la
selección con las candidatas, y una edición a mano se vuelve a puntuar sola. No se
reformulan: lo adoptado solo se edita a mano.

Salidas (data/proposals/): puntuar_preguntas.jsonl (una nota por versión),
reformular_preguntas.jsonl (una reformulación por versión suspendida),
agrupar_preguntas.jsonl (grupos de duplicados y asuntos de las aptas).
"""

from __future__ import annotations

import json

from aqpv import banco, llm, packs
from aqpv.stages import preguntas

MIN_MEJORA = 4
MIN_APTA = 3
MAX_REFORMULACIONES = 2
CONTENIDO = ("texto", "contexto", "respuestas")


def clave(qid: str, q: dict) -> str:
    return f"{qid}@{llm.sha({k: q[k] for k in CONTENIDO})}"


def _min(p: dict) -> int:
    return min(p["claridad"], p["neutralidad"], p["distinguibles"])


def mejorable(p: dict) -> bool:
    return _min(p) < MIN_MEJORA or not p["respuestas_ok"]


def apta(p: dict) -> bool:
    return _min(p) >= MIN_APTA


def valor(p: dict) -> int:
    """Para elegir la mejor versión de una pregunta."""
    return p["claridad"] + p["neutralidad"] + p["distinguibles"] + 5 * p["respuestas_ok"]


def _outputs(base: str) -> dict[str, dict]:
    """Las salidas de una etapa del banco activo (``base`` sin sufijo)."""
    etapa = banco.actual().etapa(base)
    return {k: r["output"] for k, r in llm.Proposals(etapa).records.items()}


def _stage(base: str, clave_modelo: str, model: str | None) -> llm.Stage:
    b = banco.actual()
    return llm.Stage.load(b.etapa(base), llm.modelo(clave_modelo, model), prompt=b.prompt(base))


def versiones(qid: str, q0: dict, notas: dict, reformas: dict) -> list[dict]:
    """La cadena de versiones de una pregunta, de la original a la actual."""
    cadena = [q0]
    while len(cadena) <= MAX_REFORMULACIONES:
        k = clave(qid, cadena[-1])
        if k not in notas or not mejorable(notas[k]) or k not in reformas:
            break
        cadena.append({**reformas[k], "id": qid})
    return cadena


def _version(qid: str, q: dict, ronda: int, notas: dict) -> dict:
    k = clave(qid, q)
    return {"pregunta": q, "ronda": ronda, "clave": k, "nota": notas.get(k)}


def _revisar(qid: str, mejor: dict, ultima: dict, notas: dict, decisiones: dict) -> dict:
    """Aplica las decisiones de la revisión final a partir de la mejor versión: el estado
    con ``pregunta``/``clave``/``nota`` (la versión que vale), ``ultima``, ``excluida``
    (razón o None), ``mantenida``, ``reescrituras`` y ``traza`` (las decisiones
    aplicadas, para los comentarios de curated)."""
    out = {**mejor, "ultima": ultima, "excluida": None, "mantenida": False, "reescrituras": 0,
           "traza": []}  # fmt: skip
    while (d := decisiones.get(out["clave"])) is not None:
        razon = " ".join(d["razon"].split())
        out["traza"].append(f"# Revisión final ({out['clave']}): {d['decision']}. {razon}")
        if d["decision"] == "mantener":
            out["mantenida"] = True
            break
        if d["decision"] == "excluir":
            out["excluida"] = d["razon"]
            break
        q = {**out["pregunta"], **{k: d[k] for k in CONTENIDO}}
        v = _version(qid, q, out["ronda"] + 1, notas)
        out.update(v, ultima=v, reescrituras=out["reescrituras"] + 1)
    return out


def actuales() -> dict[str, dict]:
    """id -> estado de cada candidata: su mejor versión puntuada (``pregunta``, ``ronda``
    (0 = original), ``clave``, ``nota``; si ninguna tiene nota, la última), la
    ``ultima`` (la que se puntúa o reformula a continuación), ``original``, ``tema`` y
    ``registro`` (el de ``preguntas``)."""
    from aqpv.stages import revision

    notas, reformas = _outputs("puntuar_preguntas"), _outputs("reformular_preguntas")
    decisiones = revision.decisiones()
    out = {}
    for qid, (q0, rec) in preguntas.candidatas().items():
        vs = [_version(qid, q, i, notas) for i, q in enumerate(versiones(qid, q0, notas, reformas))]
        puntuadas = [v for v in vs if v["nota"]]
        mejor = (
            max(puntuadas, key=lambda v: (valor(v["nota"]), v["ronda"])) if puntuadas else vs[-1]
        )
        e = _revisar(qid, mejor, vs[-1], notas, decisiones)
        out[qid] = {**e, "original": q0, "adoptada": False, "tema": preguntas.tema_de(rec["id"]),
                    "registro": rec}  # fmt: skip
    return out


def todas() -> dict[str, dict]:
    """Las candidatas y las adoptadas; una adoptada sustituye a la candidata de su id."""
    from aqpv.stages import revision

    notas = _outputs("puntuar_preguntas")
    decisiones = revision.decisiones()
    out = actuales()
    for q in preguntas.adoptadas():
        ev = banco.actual().evidencias
        q = {**q, "contexto": q.get("contexto", ""), ev: q.get(ev, [])}
        v = _version(q["id"], q, 0, notas)
        e = _revisar(q["id"], v, v, notas, decisiones)
        out[q["id"]] = {**e, "original": q, "tema": q["tema"], "registro": None,
                        "adoptada": True}  # fmt: skip
    return out


def aprobada(estado: dict) -> bool:
    """Apta para el test (su mejor versión). No mira la revisión final: así lo que excluye
    no cambia el plan de generación ni el agrupamiento (lo aplica ``select``)."""
    return estado["nota"] is not None and apta(estado["nota"])


# --- etapas ---------------------------------------------------------------------------


def _items_puntuar(estados: dict[str, dict]) -> list[tuple[str, dict]]:
    return [
        (u["clave"], {"tema": e["tema"], **{k: u["pregunta"][k] for k in CONTENIDO}})
        for _, e in sorted(estados.items())
        for u in [e["ultima"]]
    ]


def _items_reformular(estados: dict[str, dict]) -> list[tuple[str, dict]]:
    b = banco.actual()
    pks = packs.load(b.pack)
    out = []
    for _, e in sorted(estados.items()):
        u = e["ultima"]
        if e["adoptada"] or e["reescrituras"] or u["nota"] is None or not mejorable(u["nota"]):
            continue  # lo adoptado y lo reescrito en la revisión final no se reformula
        if u["ronda"] >= MAX_REFORMULACIONES:
            continue
        campos = ("claridad", "neutralidad", "distinguibles", "respuestas_ok", "problemas")
        nota = {k: u["nota"][k] for k in campos}
        pregunta = {k: v for k, v in u["pregunta"].items() if k not in ("cambios",)}
        # El pack del tema va como contexto compartido: las preguntas del mismo tema
        # comparten caché. Va como JSON ordenado para que el prefijo sea estable.
        contexto = f"Pack del tema ({b.nombre_pack}):\n" + json.dumps(
            pks[e["tema"]][b.evidencias], ensure_ascii=False, sort_keys=True
        )
        out.append((u["clave"], {"tema": e["tema"], "pregunta": pregunta, "revision": nota,
                                 llm.CONTEXTO: contexto}))  # fmt: skip
    return out


def validar_reformulada(entrada: dict, salida: dict) -> str | None:
    # llm.run ya comprobó la clave y quita el id de la salida.
    q = {**salida, "id": entrada["pregunta"]["id"]}
    pack = json.loads(entrada[llm.CONTEXTO].split("\n", 1)[1])
    ev = banco.actual().evidencias
    return preguntas.validate({"tema": entrada["tema"], ev: pack}, {"preguntas": [q]})


FINAL = "aprobadas"  # el agrupamiento de todo el banco, el que usa la selección
SATURADO = 3  # un asunto con tantas preguntas aptas se da por muy cubierto


def _items_agrupar(estados: dict[str, dict], hasta_ronda: int | None) -> list[tuple[str, dict]]:
    """Con ``hasta_ronda`` r: solo las candidatas aptas de rondas anteriores a r, sin las
    adoptadas (así la entrada no cambia al adoptar ni al generar más). Sin él: todo el
    banco, adoptadas incluidas."""
    cands = [
        {
            "id": qid,
            "tema": e["tema"],
            "texto": e["pregunta"]["texto"],
            "respuestas": [a["texto"] for a in e["pregunta"]["respuestas"]],
        }
        for qid, e in sorted(estados.items())
        if aprobada(e)
        and (
            hasta_ronda is None
            or (not e["adoptada"] and preguntas.ronda_de(e["registro"]["id"]) < hasta_ronda)
        )
    ]
    clave_item = FINAL if hasta_ronda is None else f"ronda{hasta_ronda}"
    return [(clave_item, {"candidatas": cands})] if cands else []


def validar_agrupar(entrada: dict, salida: dict) -> str | None:
    enviadas = {c["id"] for c in entrada["candidatas"]}
    devueltas = [g["id"] for g in salida["grupos"]]
    if set(devueltas) != enviadas or len(devueltas) != len(enviadas):
        faltan = sorted(enviadas - set(devueltas))[:10]
        return f"tiene que haber exactamente una entrada por candidata (faltan {faltan}…)"
    malas = sorted({a for g in salida["grupos"] for a in g["asuntos"]
                    if not preguntas.SLUG.match(a)})  # fmt: skip
    if malas:
        return f"asuntos que no son slug (minúsculas, guiones, sin tildes): {malas[:10]}"
    return None


def _agrupamiento(clave_item: str = FINAL) -> list[dict]:
    r = llm.Proposals(banco.actual().etapa("agrupar_preguntas")).records.get(clave_item)
    return r["output"]["grupos"] if r else []


def grupos() -> dict[str, str]:
    return {g["id"]: g["grupo"] for g in _agrupamiento()}


def asuntos() -> dict[str, list[str]]:
    return {g["id"]: sorted(set(g["asuntos"])) for g in _agrupamiento()}


def saturados(hasta_ronda: int) -> list[str]:
    """Los asuntos con SATURADO o más candidatas aptas antes de esa ronda, de más a menos."""
    from collections import Counter

    n = Counter(a for g in _agrupamiento(f"ronda{hasta_ronda}") for a in set(g["asuntos"]))
    return [
        f"{a} ({k})" for a, k in sorted(n.items(), key=lambda x: (-x[1], x[0])) if k >= SATURADO
    ]


def mejorar(model: str | None, limit: int | None, jobs: int, batch_size: int) -> int:
    """Puntúa todo y reformula las candidatas suspendidas, por vueltas. Devuelve los
    lotes fallidos."""
    puntuar = _stage("puntuar_preguntas", "puntuar-preguntas", model)
    reformular = _stage("reformular_preguntas", "reformular-preguntas", model)
    fallidos = 0
    for vuelta in range(MAX_REFORMULACIONES + 1):
        s = llm.run(puntuar, _items_puntuar(todas()), batch_size=batch_size, jobs=jobs,
                    limit=limit)  # fmt: skip
        fallidos += s["lotes_fallidos"]
        pendientes = _items_reformular(todas())
        if not pendientes or vuelta == MAX_REFORMULACIONES:
            break
        s = llm.run(reformular, pendientes, batch_size=1, jobs=jobs, limit=limit,
                    validate=validar_reformulada)  # fmt: skip
        fallidos += s["lotes_fallidos"]
    return fallidos


def agrupar(model: str | None, limit: int | None, hasta_ronda: int | None = None) -> int:
    """Grupos de duplicados y asuntos de las aptas (una llamada; ver ``_items_agrupar``).
    Devuelve los lotes fallidos."""
    st = _stage("agrupar_preguntas", "agrupar-preguntas", model)
    s = llm.run(st, _items_agrupar(todas(), hasta_ronda), batch_size=1, jobs=1, limit=limit,
                validate=validar_agrupar)  # fmt: skip
    return s["lotes_fallidos"]


def run(model: str | None, limit: int | None, jobs: int, batch_size: int) -> int:
    """``aqpv llm mejorar-preguntas``: mejorar y agrupar, sin generar (p. ej. tras
    editar una adoptada). ``model`` sustituye a los de modelos.toml."""
    fallidos = mejorar(model, limit, jobs, batch_size) + agrupar(model, limit)
    estados = todas()
    aprobadas = sum(aprobada(e) for e in estados.values())
    sin_nota = sum(e["nota"] is None for e in estados.values())
    print(f"{aprobadas} aptas de {len(estados)} (adoptadas incluidas); {sin_nota} sin puntuar")
    preguntas.review().write_text(preguntas.render_review())
    return 1 if fallidos else 0
