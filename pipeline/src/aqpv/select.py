"""Selección determinista de las preguntas del test de votaciones, en orden.

Misma entrada (candidatas, adoptadas, notas, packs), misma selección. Escribe una
PROPUESTA (data/proposals/seleccion_preguntas.{json,md}); pasa al test con
``aqpv adopt --seleccion``.

El usuario elige 10, 30 o 50 preguntas (``release.NIVELES``): el test de N son las N
primeras de la selección. Una sola regla para las tres longitudes:

1. Filtro: la mejor versión está puntuada y es apta (claridad, neutralidad y
   distinguibles >= 3) y se apoya en al menos una votación del pack. Las adoptadas
   pasan el mismo filtro, con su texto actual. Las de ``excluidas.csv`` (decisión de
   una revisión) no entran nunca.
2. Duplicados: de cada grupo de ``agrupar_preguntas`` se queda la de mejor
   puntuación (en empate, la adoptada).
3. Puntuación = (división + calidad + relevancia) / 3, las tres en [0, 1]:
   - división: en sus votaciones, media del bando menor entre sí y no, sobre la
     mitad de los partidos con datos (1 = la votación parte a los partidos en dos). En
     el banco de programas, cobertura: qué parte de los partidos con programa tienen
     alguna propuesta citada en la pregunta;
   - calidad: (claridad + neutralidad + distinguibles + 5 si las respuestas son
     excluyentes y completas) / 20: lo que no descarta, resta;
   - relevancia: la de la nota / 5 (cuánto le importa a un votante corriente).
4. Round robin por temas con variedad de asuntos: en cada vuelta, cada tema aporta una
   pregunta; se elige una a una la de mayor puntuación AJUSTADA entre los temas que aún
   no han aportado en la vuelta. Ajustada = puntuación - PENALIZACION por cada pregunta
   ya elegida que comparte un asunto con ella (``agrupar_preguntas``): la segunda sobre
   Israel baja puestos, la tercera más. Hasta N. Un tema sin aptas deja de aportar y
   los demás siguen: no hay cupo fijo por tema. Empates: la adoptada, luego por id.
"""

from __future__ import annotations

import csv
import json
import os
from collections import Counter

from aqpv import banco, packs
from aqpv.paths import DATA
from aqpv.release import NIVELES, nivel
from aqpv.stages import mejora


def out(ext: str):
    return banco.actual().proposal("seleccion_preguntas", ext)


PENALIZACION = (
    0.1  # por pregunta ya elegida que comparte un asunto (las puntuaciones van de ~0,5 a ~0,9)
)
N = NIVELES[-1]
MIN_CALIDAD = mejora.MIN_APTA


def division(votacion: dict) -> float:
    vals = [p for p in votacion["posiciones"].values() if p]
    mitad = len(vals) / 2
    return min(vals.count("si"), vals.count("no")) / mitad if mitad else 0.0


def evaluar(estado: dict, pack: dict, grupo: str, asuntos: list[str] | None = None) -> dict:
    q, rev, ronda = estado["pregunta"], estado["nota"], estado["ronda"]
    b = banco.actual()
    evs = {v[b.id_evidencia]: v for v in pack.get(b.evidencias, [])}
    ligadas = [evs[v] for v in q.get(b.evidencias, []) if v in evs]
    if b.evidencias == "votaciones":
        div = sum(division(v) for v in ligadas) / len(ligadas) if ligadas else 0.0
    else:  # programas: cuántos partidos con programa se pronuncian en lo que cita
        con_programa = pack.get("con_programa") or []
        div = len({v["partido"] for v in ligadas}) / len(con_programa) if con_programa else 0.0
    motivo = None
    tras = f" tras {ronda} reformulación(es)" if ronda else ""
    if rev is None:
        motivo = "sin puntuar"
    elif not mejora.apta(rev):
        notas = ", ".join(f"{k} {rev[k]}" for k in ("claridad", "neutralidad", "distinguibles"))
        motivo = f"no apta ({notas}){tras}"
    elif not ligadas:
        motivo = f"sin {b.evidencias} del pack"
    if motivo and estado["adoptada"]:
        motivo = f"adoptada, pero {motivo}: edítala o déjala fuera"
    calidad = mejora.valor(rev) / 20 if rev else 0.0
    relevancia = rev["relevancia"] / 5 if rev else 0.0
    return {
        "id": q["id"],
        "tema": estado["tema"],
        "grupo": grupo,
        "asuntos": asuntos or [],
        "adoptada": estado["adoptada"],
        "division": round(div, 3),
        "calidad": round(calidad, 3),
        "relevancia": round(relevancia, 3),
        "puntuacion": round((div + calidad + relevancia) / 3, 3),
        "ronda": ronda,
        "problemas": rev["problemas"] if rev else "",
        "descartada": motivo,
    }


def seleccionar(evals: list[dict], temas: list[str], n: int = N) -> list[dict]:
    """Las elegidas en el orden del test, con ``posicion`` y ``nivel``. Marca
    ``descartada`` en las demás."""

    def clave(e):
        return (-e["puntuacion"], not e["adoptada"], e["id"])

    aptas = sorted((e for e in evals if not e["descartada"]), key=clave)
    grupos: set[str] = set()
    for e in aptas:
        if e["grupo"] in grupos:
            e["descartada"] = f"duplicada (grupo {e['grupo']})"
        grupos.add(e["grupo"])
    por_tema = {t: [e for e in aptas if e["tema"] == t and not e["descartada"]] for t in temas}

    elegidas: list[dict] = []
    cuenta: Counter[str] = Counter()  # asunto -> preguntas ya elegidas que lo tocan

    def ajustada(e):
        return e["puntuacion"] - PENALIZACION * sum(cuenta[a] for a in e.get("asuntos", []))

    while len(elegidas) < n and any(por_tema.values()):
        sin_turno = {t for t, xs in por_tema.items() if xs}  # temas que aún eligen en esta vuelta
        while sin_turno and len(elegidas) < n:
            e = min((x for t in sin_turno for x in por_tema[t]),
                    key=lambda x: (-ajustada(x), not x["adoptada"], x["id"]))  # fmt: skip
            e["ajustada"] = round(ajustada(e), 3)
            elegidas.append(e)
            por_tema[e["tema"]].remove(e)
            sin_turno.discard(e["tema"])
            cuenta.update(e.get("asuntos", []))
    for e in aptas:
        if not e["descartada"] and e not in elegidas:
            e["descartada"] = "fuera de cupo"
    for i, e in enumerate(elegidas, 1):
        e["posicion"], e["nivel"] = i, nivel(i)
    return elegidas


def excluidas() -> dict[str, str]:
    """id -> motivo, de curated/tests/<test>/excluidas.csv: preguntas que no pueden entrar
    en el test (lo decide una revisión, p. ej. respuestas que no aportan nada)."""
    path = banco.actual().dir / "excluidas.csv"
    if not path.exists():
        return {}
    with open(path, newline="") as f:
        return {r["pregunta"]: r["motivo"] for r in csv.DictReader(f)}


def run() -> int:
    estados = mejora.todas()
    if not any(e["nota"] for e in estados.values()):
        print("No hay notas: ejecuta `aqpv llm preguntas` (o `aqpv llm mejorar-preguntas`).")
        return 1
    grupos, asuntos = mejora.grupos(), mejora.asuntos()
    pks = packs.load(banco.actual().pack)
    temas = [t["tema"] for t in packs.temas()]
    evals = [
        evaluar(e, pks.get(e["tema"], {}), grupos.get(qid, qid), asuntos.get(qid))
        for qid, e in sorted(estados.items())
    ]
    fuera = excluidas()
    for e in evals:
        if e["id"] in fuera:
            e["descartada"] = f"excluida en la revisión: {fuera[e['id']]}"
    elegidas = seleccionar(evals, temas)
    result = {
        "parametros": {
            "n": N,
            "niveles": list(NIVELES),
            "min_calidad": MIN_CALIDAD,
            "penalizacion": PENALIZACION,
        },
        "seleccion": [e["id"] for e in elegidas],
        "evaluaciones": sorted(evals, key=lambda e: e["id"]),
    }
    out(".json").parent.mkdir(parents=True, exist_ok=True)
    tmp = out(".json.tmp")
    tmp.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n")
    os.replace(tmp, out(".json"))
    out(".md").write_text(render(result, estados))
    n_temas = len({e["tema"] for e in elegidas})
    md = out(".md").relative_to(DATA.parent)
    nuevas = sum(not e["adoptada"] for e in elegidas)
    print(f"{len(elegidas)} preguntas en {n_temas} temas ({nuevas} sin adoptar) -> {md}")
    for e in evals:
        if e["adoptada"] and e["descartada"]:
            print(f"  {e['id']}: {e['descartada']}")
    return 0


def render(result: dict, estados: dict) -> str:
    by_id = {e["id"]: e for e in result["evaluaciones"]}
    p = result["parametros"]
    lines = [
        "# Selección propuesta de preguntas",
        "",
        f"Generado por `aqpv select preguntas` (N={p['n']}, round robin por temas, calidad "
        f"mínima {p['min_calidad']}); no editar. El test de N son las N primeras "
        f"(niveles {p['niveles']}). ✅ = ya adoptada · ✏️ = reformulada tras la revisión. "
        "Para adoptarla: `aqpv adopt --seleccion`.",
        "",
        "| # | Pregunta | Tema | Asuntos | División | Calidad | Relevancia | Puntuación "
        "| Ajustada |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for i, qid in enumerate(result["seleccion"], 1):
        e = by_id[qid]
        texto = estados[qid]["pregunta"]["texto"].replace("|", "/")
        marca = (" ✅" if e["adoptada"] else "") + (" ✏️" if e["ronda"] else "")
        notas = (f"{e['division']} | {e['calidad']} | {e['relevancia']} | {e['puntuacion']} | "
                 f"{e.get('ajustada', '')}")  # fmt: skip
        temas_q = ", ".join(e["asuntos"])
        lines.append(f"| {i} | `{qid}`{marca}<br>{texto} | {e['tema']} | {temas_q} | {notas} |")
        if i in NIVELES[:-1]:
            lines.append(f"| | **— fin del test de {i} —** | | | | | | | |")
    lines += ["", "## Descartadas", "", "| Pregunta | Motivo | Problemas según la revisión |",
              "|---|---|---|"]  # fmt: skip
    for e in result["evaluaciones"]:
        if e["descartada"]:
            prob = e["problemas"].replace("|", "/")
            lines.append(f"| `{e['id']}` | {e['descartada']} | {prob} |")
    return "\n".join(lines) + "\n"
