"""Mejora de las preguntas candidatas: puntuar, reformular las suspendidas, agrupar
duplicados. ``aqpv llm mejorar-preguntas`` ejecuta todo en orden.

Cada VERSIÓN de una pregunta (su texto, contexto y respuestas) se puntúa una sola vez:
la clave de la puntuación es ``<id>@<hash del contenido>``. Una versión que no cambia
conserva siempre la misma nota, y relanzar no la mueve.

    v0 (de ``preguntas``) ──puntuar──▶ ¿suspende? ──sí──▶ reformular ──▶ v1 ──puntuar──▶ …

Como mucho MAX_REFORMULACIONES por pregunta; si la última versión sigue suspendiendo,
se queda fuera y la selección lo dice. Termina siempre: cada vuelta es una versión
nueva y el número de vueltas es fijo.

Salidas (data/proposals/): puntuar_preguntas.jsonl (una nota por versión),
reformular_preguntas.jsonl (una reformulación por versión suspendida),
duplicados_preguntas.jsonl (grupos entre las versiones aprobadas).
"""

from __future__ import annotations

import json

from aqpv import llm, packs
from aqpv.stages import preguntas

MIN_CALIDAD = 4
MAX_REFORMULACIONES = 2
CONTENIDO = ("texto", "contexto", "respuestas")


def clave(qid: str, q: dict) -> str:
    return f"{qid}@{llm.sha({k: q[k] for k in CONTENIDO})}"


def suspendida(p: dict) -> bool:
    return p["claridad"] < MIN_CALIDAD or p["neutralidad"] < MIN_CALIDAD or not p["respuestas_ok"]


def _outputs(stage: str) -> dict[str, dict]:
    return {k: r["output"] for k, r in llm.Proposals(stage).records.items()}


def versiones(qid: str, q0: dict, notas: dict, reformas: dict) -> list[dict]:
    """La cadena de versiones de una pregunta, de la original a la actual."""
    cadena = [q0]
    while len(cadena) <= MAX_REFORMULACIONES:
        k = clave(qid, cadena[-1])
        if k not in notas or not suspendida(notas[k]) or k not in reformas:
            break
        cadena.append({**reformas[k], "id": qid})
    return cadena


def actuales() -> dict[str, dict]:
    """id -> estado actual de la pregunta: ``pregunta`` (última versión), ``tema``,
    ``registro`` (el de ``preguntas``), ``ronda`` (0 = original), ``clave`` y ``nota``
    (None si esa versión aún no se ha puntuado)."""
    notas, reformas = _outputs("puntuar_preguntas"), _outputs("reformular_preguntas")
    out = {}
    for qid, (q0, rec) in preguntas.candidatas().items():
        cadena = versiones(qid, q0, notas, reformas)
        q = cadena[-1]
        k = clave(qid, q)
        out[qid] = {"pregunta": q, "tema": rec["id"], "registro": rec,
                    "ronda": len(cadena) - 1, "clave": k, "nota": notas.get(k)}  # fmt: skip
    return out


def aprobada(estado: dict) -> bool:
    return estado["nota"] is not None and not suspendida(estado["nota"])


# --- etapas ---------------------------------------------------------------------------


def _items_puntuar(estados: dict[str, dict]) -> list[tuple[str, dict]]:
    return [
        (e["clave"], {"tema": e["tema"], **{k: e["pregunta"][k] for k in CONTENIDO}})
        for _, e in sorted(estados.items())
    ]


def _items_reformular(estados: dict[str, dict]) -> list[tuple[str, dict]]:
    pks = packs.load("preguntas")
    out = []
    for _, e in sorted(estados.items()):
        if e["nota"] is None or not suspendida(e["nota"]) or e["ronda"] >= MAX_REFORMULACIONES:
            continue
        nota = {k: e["nota"][k] for k in ("claridad", "neutralidad", "respuestas_ok", "problemas")}
        pregunta = {k: v for k, v in e["pregunta"].items() if k not in ("cambios",)}
        # El pack del tema va como contexto compartido: las preguntas del mismo tema
        # comparten caché. Va como JSON ordenado para que el prefijo sea estable.
        contexto = "Pack del tema (votaciones):\n" + json.dumps(
            pks[e["tema"]]["votaciones"], ensure_ascii=False, sort_keys=True
        )
        out.append((e["clave"], {"tema": e["tema"], "pregunta": pregunta, "revision": nota,
                                 llm.CONTEXTO: contexto}))  # fmt: skip
    return out


def validar_reformulada(entrada: dict, salida: dict) -> str | None:
    # llm.run ya comprobó la clave y quita el id de la salida.
    q = {**salida, "id": entrada["pregunta"]["id"]}
    pack = json.loads(entrada[llm.CONTEXTO].split("\n", 1)[1])
    return preguntas.validate({"tema": entrada["tema"], "votaciones": pack}, {"preguntas": [q]})


def _items_duplicados(estados: dict[str, dict]) -> list[tuple[str, dict]]:
    cands = [
        {
            "id": qid,
            "tema": e["tema"],
            "texto": e["pregunta"]["texto"],
            "respuestas": [a["texto"] for a in e["pregunta"]["respuestas"]],
        }  # fmt: skip
        for qid, e in sorted(estados.items())
        if aprobada(e)
    ]
    return [("aprobadas", {"candidatas": cands})] if cands else []


def validar_duplicados(entrada: dict, salida: dict) -> str | None:
    enviadas = {c["id"] for c in entrada["candidatas"]}
    devueltas = [g["id"] for g in salida["grupos"]]
    if set(devueltas) != enviadas or len(devueltas) != len(enviadas):
        return "grupos distintos de las candidatas enviadas"
    return None


def grupos() -> dict[str, str]:
    r = llm.Proposals("duplicados_preguntas").records.get("aprobadas")
    return {g["id"]: g["grupo"] for g in r["output"]["grupos"]} if r else {}


def run(model: str | None, limit: int | None, jobs: int, batch_size: int) -> int:
    """``model`` sustituye a los de modelos.toml para las tres subetapas."""
    puntuar = llm.Stage.load("puntuar_preguntas", llm.modelo("puntuar-preguntas", model))
    reformular = llm.Stage.load("reformular_preguntas", llm.modelo("reformular-preguntas", model))
    fallidos = 0
    for ronda in range(MAX_REFORMULACIONES + 1):
        print(f"Ronda {ronda}:")
        s = llm.run(puntuar, _items_puntuar(actuales()), batch_size=batch_size, jobs=jobs,
                    limit=limit)  # fmt: skip
        fallidos += s["lotes_fallidos"]
        pendientes = _items_reformular(actuales())
        if not pendientes or ronda == MAX_REFORMULACIONES:
            break
        s = llm.run(reformular, pendientes, batch_size=1, jobs=jobs, limit=limit,
                    validate=validar_reformulada)  # fmt: skip
        fallidos += s["lotes_fallidos"]
    dup = llm.Stage.load("duplicados_preguntas", llm.modelo("duplicados-preguntas", model))
    s = llm.run(dup, _items_duplicados(actuales()), batch_size=1, jobs=1, limit=limit,
                validate=validar_duplicados)  # fmt: skip
    fallidos += s["lotes_fallidos"]

    estados = actuales()
    aprobadas = sum(aprobada(e) for e in estados.values())
    sin_nota = sum(e["nota"] is None for e in estados.values())
    print(f"{aprobadas} aprobadas de {len(estados)}; {sin_nota} sin puntuar")
    preguntas.REVIEW.write_text(preguntas.render_review())
    return 1 if fallidos else 0
