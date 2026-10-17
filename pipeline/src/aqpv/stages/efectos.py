"""Efectos con doble codificación: cuánto encaja cada respuesta con cada partido.

Para cada pregunta del test de votaciones (las de curated/tests/votaciones/seleccion.csv):

1. **Dos codificadores independientes** (``efectos_a``, ``efectos_b``; modelos distintos
   en modelos.toml, mismo prompt) puntúan cada (partido, respuesta) de -2 a +2 con
   confianza y pruebas, sin ver al otro.
2. **Comparación determinista** por casilla:
   - mismo valor: ``acuerdo``;
   - difieren en 1 sin cambiar de signo (p. ej. -1 y 0): ``leve``, se queda el valor más
     cercano a 0 (el prudente);
   - signo opuesto o diferencia >= 2: ``conflicto``, va al árbitro.
3. **Árbitro** (``efectos_arbitro``) decide los conflictos con el pack delante; lo que
   no ve claro lo marca como no ``seguro`` y queda para una persona.

El pack del tema va como contexto compartido (``llm.CONTEXTO``): las preguntas de un
mismo tema comparten caché.

Salidas: data/proposals/efectos_{a,b,arbitro}.jsonl, y la propuesta combinada en
data/proposals/efectos.csv (mismas columnas que su efectos.csv en curated) con su vista
data/proposals/efectos.md. ``aqpv adopt --efectos`` la pasa a curated.
"""

from __future__ import annotations

import csv
import io
import json
import tomllib

from aqpv import llm, packs
from aqpv.paths import DATA, test_dir
from aqpv.stages.preguntas import leer_seleccion

TEST = test_dir("votaciones")
PROPUESTA = DATA / "proposals" / "efectos.csv"
REVIEW = DATA / "proposals" / "efectos.md"
COLUMNAS = ["pregunta", "respuesta", "partido", "valor", "confianza", "pruebas", "nota"]


def preguntas_adoptadas() -> list[dict]:
    """Las preguntas del test, en su orden. Las adoptadas que no están en la selección
    no se codifican."""
    d = TEST / "preguntas"
    return [
        tomllib.loads((d / f"{q}.toml").read_text()) for q in leer_seleccion(TEST / "seleccion.csv")
    ]


def _contexto(pack: dict) -> str:
    return "Pack del tema (votaciones):\n" + json.dumps(
        pack["votaciones"], ensure_ascii=False, sort_keys=True
    )


def _pack_de(entrada: dict) -> list[dict]:
    return json.loads(entrada[llm.CONTEXTO].split("\n", 1)[1])


def items() -> list[tuple[str, dict]]:
    pks = packs.load("preguntas")
    out = []
    for q in preguntas_adoptadas():
        pack = pks[q["tema"]]
        pregunta = {
            "texto": q["texto"],
            "contexto": q.get("contexto", ""),
            "respuestas": [{"id": r["id"], "texto": r["texto"]} for r in q["respuestas"]],
        }
        out.append(
            (
                q["id"],
                {"pregunta": pregunta, "partidos": pack["partidos"], llm.CONTEXTO: _contexto(pack)},
            )
        )
    return out


def _comprobar_pruebas(e: dict, pack: dict[str, dict]) -> str | None:
    for vid in e["pruebas"]:
        if vid not in pack:
            return f"{e['partido']}/{e['respuesta']}: prueba {vid} no está en el pack"
        if pack[vid]["posiciones"].get(e["partido"]) is None:
            return f"{e['partido']}/{e['respuesta']}: en {vid} no consta la posición del partido"
    if e["confianza"] == "documentada" and not e["pruebas"]:
        return f"{e['partido']}/{e['respuesta']}: documentada sin pruebas"
    return None


def validar_codificacion(entrada: dict, salida: dict) -> str | None:
    esperadas = {
        (p, r["id"]) for p in entrada["partidos"] for r in entrada["pregunta"]["respuestas"]
    }
    devueltas = [(e["partido"], e["respuesta"]) for e in salida["efectos"]]
    if set(devueltas) != esperadas or len(devueltas) != len(esperadas):
        faltan = sorted(esperadas - set(devueltas))[:5]
        return f"faltan o sobran casillas (faltan {faltan}…)"
    pack = {v["votacion"]: v for v in _pack_de(entrada)}
    for e in salida["efectos"]:
        if err := _comprobar_pruebas(e, pack):
            return err
    return None


def comparar(a: dict, b: dict) -> tuple[str, dict | None]:
    """(tipo, efecto combinado o None si es conflicto)."""
    va, vb = a["valor"], b["valor"]
    pruebas = sorted(set(a["pruebas"]) | set(b["pruebas"]))
    confianza = "documentada" if a["confianza"] == b["confianza"] == "documentada" else "estimada"
    if va == vb:
        return "acuerdo", {
            "valor": va,
            "confianza": confianza,
            "pruebas": pruebas,
            "nota": "acuerdo A/B",
        }
    if abs(va - vb) == 1 and va * vb >= 0:
        valor = va if abs(va) < abs(vb) else vb
        return "leve", {
            "valor": valor,
            "confianza": confianza,
            "pruebas": pruebas,
            "nota": f"diferencia leve (A={va}, B={vb}): el más cercano a 0",
        }
    return "conflicto", None


def _por_casilla(record: dict | None) -> dict[tuple[str, str], dict]:
    if not record:
        return {}
    return {(e["partido"], e["respuesta"]): e for e in record["output"]["efectos"]}


def items_arbitro(cods: list[tuple[str, dict]]) -> list[tuple[str, dict]]:
    ra, rb = llm.Proposals("efectos_a").records, llm.Proposals("efectos_b").records
    out = []
    for qid, entrada in cods:
        a, b = _por_casilla(ra.get(qid)), _por_casilla(rb.get(qid))
        if not a or not b:
            continue
        desacuerdos = [
            {
                "partido": p,
                "respuesta": r,
                "a": {k: a[(p, r)][k] for k in ("valor", "confianza", "pruebas", "razon")},
                "b": {k: b[(p, r)][k] for k in ("valor", "confianza", "pruebas", "razon")},
            }
            for (p, r) in sorted(a)
            if comparar(a[(p, r)], b[(p, r)])[0] == "conflicto"
        ]
        if desacuerdos:
            out.append(
                (
                    qid,
                    {
                        "pregunta": entrada["pregunta"],
                        "desacuerdos": desacuerdos,
                        llm.CONTEXTO: entrada[llm.CONTEXTO],
                    },
                )
            )
    return out


def validar_arbitraje(entrada: dict, salida: dict) -> str | None:
    esperadas = {(d["partido"], d["respuesta"]) for d in entrada["desacuerdos"]}
    devueltas = [(d["partido"], d["respuesta"]) for d in salida["decisiones"]]
    if set(devueltas) != esperadas or len(devueltas) != len(esperadas):
        return "decisiones distintas de los desacuerdos enviados"
    pack = {v["votacion"]: v for v in _pack_de(entrada)}
    for d in salida["decisiones"]:
        if err := _comprobar_pruebas(d, pack):
            return err
    return None


def combinar(cods: list[tuple[str, dict]]) -> tuple[list[dict], dict[str, dict]]:
    """Filas para el efectos.csv del test y un resumen por pregunta."""
    ra, rb = llm.Proposals("efectos_a").records, llm.Proposals("efectos_b").records
    rarb = llm.Proposals("efectos_arbitro").records
    filas, resumen = [], {}
    for qid, entrada in cods:
        a, b = _por_casilla(ra.get(qid)), _por_casilla(rb.get(qid))
        if not a or not b:
            resumen[qid] = {"estado": "sin codificar"}
            continue
        arb = {
            (d["partido"], d["respuesta"]): d
            for d in (rarb[qid]["output"]["decisiones"] if qid in rarb else [])
        }
        cuenta = {"acuerdo": 0, "leve": 0, "arbitrado": 0, "dudoso": 0, "pendiente": 0}
        for r in entrada["pregunta"]["respuestas"]:
            for p in entrada["partidos"]:
                tipo, ef = comparar(a[(p, r["id"])], b[(p, r["id"])])
                if tipo == "conflicto":
                    d = arb.get((p, r["id"]))
                    if d is None:
                        cuenta["pendiente"] += 1
                        continue
                    tipo = "arbitrado" if d["seguro"] else "dudoso"
                    nota = (
                        f"árbitro (A={a[(p, r['id'])]['valor']}, B={b[(p, r['id'])]['valor']}): "
                        f"{d['razon']}"
                    )
                    if not d["seguro"]:
                        nota = "DUDOSO, revisar: " + nota
                    ef = {
                        "valor": d["valor"],
                        "confianza": d["confianza"],
                        "pruebas": sorted(d["pruebas"]),
                        "nota": nota,
                    }
                cuenta[tipo] += 1
                filas.append(
                    {
                        "pregunta": qid,
                        "respuesta": r["id"],
                        "partido": p,
                        "valor": ef["valor"],
                        "confianza": ef["confianza"],
                        "pruebas": "|".join(f"congreso:{v}" for v in ef["pruebas"]),
                        "nota": ef["nota"],
                    }
                )
        resumen[qid] = cuenta
    return filas, resumen


def _csv(filas: list[dict]) -> str:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=COLUMNAS, lineterminator="\n")
    w.writeheader()
    w.writerows(filas)
    return buf.getvalue()


def render(cods: list[tuple[str, dict]], filas: list[dict], resumen: dict) -> str:
    qs = {q["id"]: q for q in preguntas_adoptadas()}
    marca = {"acuerdo": "", "leve": "~", "arbitrado": "⚖", "dudoso": "❓"}
    lines = [
        "# Efectos propuestos",
        "",
        "Generado por `aqpv llm efectos`; no editar. Para adoptarlos: `aqpv adopt --efectos`.",
        "",
        "Leyenda: ~ diferencia leve entre codificadores · ⚖ decidido por el árbitro · "
        "❓ el árbitro no lo ve claro (revisar) · valores en *cursiva*: confianza estimada.",
        "",
    ]
    total = {
        k: sum(r.get(k, 0) for r in resumen.values() if isinstance(r.get(k), int))
        for k in ("acuerdo", "leve", "arbitrado", "dudoso", "pendiente")
    }
    lines += [", ".join(f"{k}: {v}" for k, v in total.items()), ""]
    por_q: dict[str, dict] = {}
    for f in filas:
        por_q.setdefault(f["pregunta"], {})[(f["partido"], f["respuesta"])] = f
    for qid, entrada in cods:
        q = qs[qid]
        lines += [f"## `{qid}`", "", f"**{q['texto']}**", ""]
        if qid not in por_q:
            lines += [f"_{resumen.get(qid, {}).get('estado', 'sin datos')}_", ""]
            continue
        partidos = entrada["partidos"]
        lines += ["| Respuesta | " + " | ".join(partidos) + " |", "|---|" + "---|" * len(partidos)]
        for r in q["respuestas"]:
            cells = []
            for p in partidos:
                f = por_q[qid].get((p, r["id"]))
                if f is None:
                    cells.append("?")
                    continue
                tipo = (
                    "dudoso"
                    if f["nota"].startswith("DUDOSO")
                    else "arbitrado"
                    if f["nota"].startswith("árbitro")
                    else "leve"
                    if f["nota"].startswith("diferencia")
                    else "acuerdo"
                )
                v = f"{f['valor']:+d}" if f["valor"] else "0"
                v = v if f["confianza"] == "documentada" else f"*{v}*"
                cells.append(v + marca[tipo])
            lines.append(f"| {r['texto'].replace('|', '/')} | " + " | ".join(cells) + " |")
        dudosos = [f for f in por_q[qid].values() if f["nota"].startswith("DUDOSO")]
        if dudosos:
            lines += ["", "Para revisar:"]
            lines += [f"- {f['partido']} / {f['respuesta']}: {f['nota']}" for f in dudosos]
        lines.append("")
    return "\n".join(lines) + "\n"


def run(model: str | None, limit: int | None, jobs: int, batch_size: int) -> int:
    """``model`` sustituye a los de modelos.toml para las tres subetapas."""
    cods = items()
    fallidos = 0
    for etapa, clave_modelo in (("efectos_a", "efectos-a"), ("efectos_b", "efectos-b")):
        stage = llm.Stage.load(
            etapa,
            llm.modelo(clave_modelo, model),
            prompt="efectos",
            effort=llm.esfuerzo(clave_modelo),
        )
        s = llm.run(
            stage, cods, batch_size=1, jobs=jobs, limit=limit, validate=validar_codificacion
        )
        fallidos += s["lotes_fallidos"]
    arbitro = llm.Stage.load(
        "efectos_arbitro",
        llm.modelo("efectos-arbitro", model),
        effort=llm.esfuerzo("efectos-arbitro"),
    )
    s = llm.run(
        arbitro,
        items_arbitro(cods),
        batch_size=1,
        jobs=jobs,
        limit=limit,
        validate=validar_arbitraje,
    )
    fallidos += s["lotes_fallidos"]

    filas, resumen = combinar(cods)
    PROPUESTA.write_text(_csv(filas))
    REVIEW.write_text(render(cods, filas, resumen))
    dudosos = sum(r.get("dudoso", 0) for r in resumen.values())
    print(
        f"{len(filas)} efectos propuestos ({dudosos} dudosos) -> {REVIEW.relative_to(DATA.parent)}"
    )
    return 1 if fallidos else 0


def adopt() -> int:
    """Añade al efectos.csv del test las filas propuestas que aún no estén. Nunca cambia
    una fila que ya exista: lo de curated lo ha decidido una persona."""
    if not PROPUESTA.exists():
        print("No hay propuesta: ejecuta `aqpv llm efectos`.")
        return 1
    destino = TEST / "efectos.csv"
    with open(destino, newline="") as f:
        actuales = list(csv.DictReader(f))
    hay = {(r["pregunta"], r["respuesta"], r["partido"]) for r in actuales}
    with open(PROPUESTA, newline="") as f:
        nuevas = [
            r for r in csv.DictReader(f) if (r["pregunta"], r["respuesta"], r["partido"]) not in hay
        ]
    destino.write_text(_csv(actuales + nuevas))
    dudosas = sum(r["nota"].startswith("DUDOSO") for r in nuevas)
    print(
        f"{len(nuevas)} efectos añadidos a curated/tests/votaciones/efectos.csv "
        f"({len(actuales)} ya estaban, sin tocar). {dudosas} marcados DUDOSO en la nota: revísalos."
    )
    return 0
