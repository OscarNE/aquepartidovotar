"""Selección determinista de las preguntas del test entre las candidatas.

Misma entrada (candidatas, revisión, packs, parámetros), misma selección. Escribe una
PROPUESTA (data/proposals/seleccion_preguntas.{json,md}); entrar en el test sigue
siendo ``aqpv adopt --seleccion``, que ejecuta una persona.

Usa la versión actual de cada candidata y su nota (``aqpv llm mejorar-preguntas``).

1. Filtro: la versión actual está puntuada y aprobada (claridad y neutralidad >= 4,
   respuestas excluyentes), y se apoya en al menos una votación del pack.
2. Duplicados: de cada grupo de ``duplicados_preguntas`` se queda la de mejor puntuación.
3. Puntuación = (división + calidad + relevancia) / 3, las tres en [0, 1]:
   - división: en sus votaciones, media del bando menor entre sí y no, sobre la
     mitad de los partidos con datos (1 = la votación parte a los partidos en dos);
   - calidad: (claridad + neutralidad) / 10;
   - relevancia: la de la revisión / 5 (cuánto le importa a un votante corriente).
4. Cupos: primero la mejor de cada tema; luego, hasta N, las mejores restantes con
   como mucho MAX_POR_TEMA por tema. Empates: por id.
"""

from __future__ import annotations

import json
import os

from aqpv import packs
from aqpv.paths import DATA
from aqpv.stages import mejora

OUT = DATA / "proposals" / "seleccion_preguntas"
N = 30
MAX_POR_TEMA = 2
MIN_CALIDAD = mejora.MIN_CALIDAD


def division(votacion: dict) -> float:
    vals = [p for p in votacion["posiciones"].values() if p]
    mitad = len(vals) / 2
    return min(vals.count("si"), vals.count("no")) / mitad if mitad else 0.0


def evaluar(q: dict, tema: str, rev: dict | None, pack: dict, grupo: str, ronda: int) -> dict:
    votos = {v["votacion"]: v for v in pack.get("votaciones", [])}
    ligadas = [votos[v] for v in q["votaciones"] if v in votos]
    div = sum(division(v) for v in ligadas) / len(ligadas) if ligadas else 0.0
    motivo = None
    tras = f" tras {ronda} reformulación(es)" if ronda else ""
    if rev is None:
        motivo = "sin puntuar"
    elif rev["claridad"] < MIN_CALIDAD or rev["neutralidad"] < MIN_CALIDAD:
        motivo = (
            f"calidad baja (claridad {rev['claridad']}, neutralidad {rev['neutralidad']}){tras}"
        )
    elif not rev["respuestas_ok"]:
        motivo = f"respuestas no excluyentes o incompletas{tras}"
    elif not ligadas:
        motivo = "sin votaciones en el pack"
    calidad = (rev["claridad"] + rev["neutralidad"]) / 10 if rev else 0.0
    relevancia = rev["relevancia"] / 5 if rev else 0.0
    return {
        "id": q["id"],
        "tema": tema,
        "grupo": grupo,
        "division": round(div, 3),
        "calidad": round(calidad, 3),
        "relevancia": round(relevancia, 3),
        "puntuacion": round((div + calidad + relevancia) / 3, 3),
        "ronda": ronda,
        "problemas": rev["problemas"] if rev else "",
        "descartada": motivo,
    }


def seleccionar(evals: list[dict], temas: list[str], n: int, max_por_tema: int) -> list[dict]:
    def clave(e):
        return (-e["puntuacion"], e["id"])

    aptas = sorted((e for e in evals if not e["descartada"]), key=clave)
    vistos_grupo: set[str] = set()
    for e in aptas:
        if e["grupo"] in vistos_grupo:
            e["descartada"] = f"duplicada (grupo {e['grupo']})"
        vistos_grupo.add(e["grupo"])
    aptas = [e for e in aptas if not e["descartada"]]

    elegidas: list[dict] = []
    for t in temas:  # la mejor de cada tema
        mejor = next((e for e in aptas if e["tema"] == t), None)
        if mejor and len(elegidas) < n:
            elegidas.append(mejor)
    for e in aptas:  # el resto, por puntuación
        if len(elegidas) >= n:
            break
        if e not in elegidas and sum(x["tema"] == e["tema"] for x in elegidas) < max_por_tema:
            elegidas.append(e)
    for e in aptas:
        if e not in elegidas:
            e["descartada"] = "fuera de cupo"
    orden_tema = {t: i for i, t in enumerate(temas)}
    return sorted(elegidas, key=lambda e: (orden_tema[e["tema"]], clave(e)))


def run(n: int = N, max_por_tema: int = MAX_POR_TEMA) -> int:
    estados = mejora.actuales()
    if not any(e["nota"] for e in estados.values()):
        print("No hay notas: ejecuta `aqpv llm mejorar-preguntas`.")
        return 1
    grupos = mejora.grupos()
    pks = packs.load("preguntas")
    temas = [t["tema"] for t in packs.temas()]  # orden de temas.csv
    evals = [
        evaluar(
            e["pregunta"],
            e["tema"],
            e["nota"],
            pks.get(e["tema"], {}),
            grupos.get(qid, qid),
            e["ronda"],
        )  # fmt: skip
        for qid, e in sorted(estados.items())
    ]
    elegidas = seleccionar(evals, temas, n, max_por_tema)
    result = {
        "parametros": {"n": n, "max_por_tema": max_por_tema, "min_calidad": MIN_CALIDAD},
        "seleccion": [e["id"] for e in elegidas],
        "evaluaciones": sorted(evals, key=lambda e: e["id"]),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n")
    os.replace(tmp, OUT.with_suffix(".json"))
    OUT.with_suffix(".md").write_text(render(result, estados))
    n_temas = len({e["tema"] for e in elegidas})
    md = OUT.with_suffix(".md").relative_to(DATA.parent)
    print(f"{len(elegidas)} preguntas de {len(evals)} candidatas en {n_temas} temas -> {md}")
    return 0


def render(result: dict, estados: dict) -> str:
    by_id = {e["id"]: e for e in result["evaluaciones"]}
    p = result["parametros"]
    lines = [
        "# Selección propuesta de preguntas",
        "",
        f"Generado por `aqpv select preguntas` (N={p['n']}, máx. {p['max_por_tema']} por tema, "
        f"calidad mínima {p['min_calidad']}); no editar. ✏️ = reformulada tras la revisión. "
        "Para adoptarla: `aqpv adopt --seleccion`.",
        "",
        "| # | Pregunta | Tema | División | Calidad | Relevancia | Puntuación |",
        "|---|---|---|---|---|---|---|",
    ]
    for i, qid in enumerate(result["seleccion"], 1):
        e = by_id[qid]
        texto = estados[qid]["pregunta"]["texto"].replace("|", "/")
        marca = " ✏️" if e["ronda"] else ""
        lines.append(f"| {i} | `{qid}`{marca}<br>{texto} | {e['tema']} | {e['division']} | "
                     f"{e['calidad']} | {e['relevancia']} | {e['puntuacion']} |")  # fmt: skip
    lines += ["", "## Descartadas", "", "| Pregunta | Motivo | Problemas según la revisión |",
              "|---|---|---|"]  # fmt: skip
    for e in result["evaluaciones"]:
        if e["descartada"]:
            prob = e["problemas"].replace("|", "/")
            lines.append(f"| `{e['id']}` | {e['descartada']} | {prob} |")
    return "\n".join(lines) + "\n"
