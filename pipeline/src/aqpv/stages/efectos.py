"""Efectos con doble codificación: cuánto encaja cada respuesta con cada partido.

Para cada pregunta de la selección PROPUESTA del test (``aqpv select``; sin ella, la de
curated/tests/<test>/seleccion.csv), en la versión que va a entrar:

1. **Dos codificadores independientes** (``efectos_a``, ``efectos_b``; modelos distintos
   en modelos.toml, mismo prompt) puntúan cada (partido, respuesta) de -2 a +2 con
   confianza y pruebas, sin ver al otro.
2. **Comparación determinista** por casilla:
   - mismo valor: ``acuerdo``;
   - difieren en 1 sin cambiar de signo (p. ej. -1 y 0): ``leve``, se queda el valor más
     cercano a 0 (el prudente);
   - signo opuesto o diferencia >= 2: ``conflicto``, va al árbitro.
3. **Árbitro** (``efectos_arbitro``) decide los conflictos con el pack delante; lo que
   no ve claro lo marca como no ``seguro`` (``DUDOSO``).
4. **Revisión final** (``revision_efectos``, Opus) fija el valor de las dudosas.

Se codifica antes de adoptar para que la comprobación de defectos (``aqpv.defectos``)
pueda devolver una pregunta a la revisión final antes de que entre en el test. Cada
fila lleva la ``version`` de la pregunta para la que se codificó (``preguntas.version``).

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
from pathlib import Path

from aqpv import banco, defectos, llm, packs
from aqpv.paths import DATA
from aqpv.stages import revision
from aqpv.stages.preguntas import contenido, leer_seleccion, version

COLUMNAS = ["pregunta", "respuesta", "partido", "valor", "confianza", "pruebas", "nota",
            "version"]  # fmt: skip


def propuesta() -> Path:
    return banco.actual().proposal("efectos", ".csv")


def review() -> Path:
    return banco.actual().proposal("efectos", ".md")


def preguntas_adoptadas() -> list[dict]:
    """Las preguntas del test adoptado (curated), en su orden."""
    d = banco.actual().dir / "preguntas"
    return [tomllib.loads((d / f"{q}.toml").read_text()) for q in leer_seleccion()]


def preguntas_test() -> list[dict]:
    """Las preguntas de la selección propuesta, en la versión que entraría (la de
    ``mejora``, con lo decidido en la revisión final); sin selección propuesta, las del
    test adoptado. Cada una con ``id``, ``tema`` y su contenido."""
    path = banco.actual().proposal("seleccion_preguntas", ".json")
    if not path.exists():
        return preguntas_adoptadas()
    from aqpv.stages import mejora

    estados = mejora.todas()
    ids = json.loads(path.read_text())["seleccion"]
    return [{**estados[q]["pregunta"], "id": q, "tema": estados[q]["tema"]} for q in ids]


def _contexto(pack: dict) -> str:
    b = banco.actual()
    return f"Pack del tema ({b.nombre_pack}):\n" + json.dumps(
        pack[b.evidencias], ensure_ascii=False, sort_keys=True
    )


def _por_id(evidencias: list[dict]) -> dict[str, dict]:
    return {v[banco.actual().id_evidencia]: v for v in evidencias}


def _pack_de(entrada: dict) -> list[dict]:
    return json.loads(entrada[llm.CONTEXTO].split("\n", 1)[1])


def items(qs: list[dict] | None = None) -> list[tuple[str, dict]]:
    pks = packs.load(banco.actual().pack)
    out = []
    for q in preguntas_test() if qs is None else qs:
        pack = pks[q["tema"]]
        entrada = {"pregunta": contenido(q), "partidos": pack["partidos"],
                   llm.CONTEXTO: _contexto(pack)}  # fmt: skip
        out.append((q["id"], entrada))
    return out


def _comprobar_pruebas(e: dict, pack: dict[str, dict]) -> str | None:
    for vid in e["pruebas"]:
        if vid not in pack:
            return f"{e['partido']}/{e['respuesta']}: prueba {vid} no está en el pack"
        if not banco.actual().de_partido(pack[vid], e["partido"]):
            return f"{e['partido']}/{e['respuesta']}: {vid} no dice nada de la postura del partido"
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
    pack = _por_id(_pack_de(entrada))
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
    ra, rb = _registros("efectos_a"), _registros("efectos_b")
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
    pack = _por_id(_pack_de(entrada))
    for d in salida["decisiones"]:
        if err := _comprobar_pruebas(d, pack):
            return err
    return None


def _casillas(cods: list[tuple[str, dict]]) -> dict[str, dict]:
    """qid -> {"celdas": {(partido, respuesta): (tipo, efecto)}, "pendiente": n} de las
    preguntas con las dos codificaciones al día (su entrada es la actual). ``tipo``:
    acuerdo, leve, arbitrado o dudoso (el árbitro no está seguro); ``efecto``: valor,
    confianza, pruebas, nota y, en las dudosas, ``a``, ``b`` y ``arbitro``."""
    ra, rb = _registros("efectos_a"), _registros("efectos_b")
    rarb = _registros("efectos_arbitro")
    out = {}
    for qid, entrada in cods:
        s = llm.sha(entrada)
        if qid not in ra or qid not in rb or {ra[qid]["input_sha"], rb[qid]["input_sha"]} != {s}:
            continue
        a, b = _por_casilla(ra[qid]), _por_casilla(rb[qid])
        arb = {
            (d["partido"], d["respuesta"]): d
            for d in (rarb[qid]["output"]["decisiones"] if qid in rarb else [])
        }
        celdas, pendiente = {}, 0
        for r in entrada["pregunta"]["respuestas"]:
            for p in entrada["partidos"]:
                k = (p, r["id"])
                tipo, ef = comparar(a[k], b[k])
                if tipo == "conflicto":
                    d = arb.get(k)
                    if d is None:
                        pendiente += 1
                        continue
                    tipo = "arbitrado" if d["seguro"] else "dudoso"
                    nota = f"árbitro (A={a[k]['valor']}, B={b[k]['valor']}): {d['razon']}"
                    ef = {"valor": d["valor"], "confianza": d["confianza"],
                          "pruebas": sorted(d["pruebas"]), "nota": nota}  # fmt: skip
                    if tipo == "dudoso":
                        campos = ("valor", "confianza", "pruebas", "razon")
                        ef |= {"a": {c: a[k][c] for c in campos}, "b": {c: b[k][c] for c in campos},
                               "arbitro": {c: d[c] for c in campos}}  # fmt: skip
                celdas[k] = (tipo, ef)
        out[qid] = {"celdas": celdas, "pendiente": pendiente}
    return out


def items_revision(cods: list[tuple[str, dict]], casillas: dict) -> list[tuple[str, dict]]:
    """Un elemento por pregunta con casillas dudosas, para la revisión final."""
    out = []
    for qid, entrada in cods:
        dudosas = [
            {"partido": p, "respuesta": r, **{c: ef[c] for c in ("a", "b", "arbitro")}}
            for (p, r), (tipo, ef) in sorted(casillas.get(qid, {"celdas": {}})["celdas"].items())
            if tipo == "dudoso"
        ]
        if dudosas:
            out.append((qid, {"pregunta": entrada["pregunta"], "casillas": dudosas,
                              llm.CONTEXTO: entrada[llm.CONTEXTO]}))  # fmt: skip
    return out


def validar_revision(entrada: dict, salida: dict) -> str | None:
    esperadas = {(c["partido"], c["respuesta"]) for c in entrada["casillas"]}
    if err := revision.validar_casillas(esperadas, salida, ("partido", "respuesta")):
        return err
    pack = _por_id(_pack_de(entrada))
    for d in salida["decisiones"]:
        if err := _comprobar_pruebas(d, pack):
            return err
    return None


def combinar(cods: list[tuple[str, dict]]) -> tuple[list[dict], dict[str, dict]]:
    """Filas para el efectos.csv del test y un resumen por pregunta. Una dudosa con
    decisión de la revisión final (sobre su entrada actual) toma esa decisión."""
    casillas = _casillas(cods)
    rev = _registros("revision_efectos")
    revisables = dict(items_revision(cods, casillas))
    filas, resumen = [], {}
    for qid, entrada in cods:
        if qid not in casillas:
            resumen[qid] = {"estado": "sin codificar"}
            continue
        decididas = {}
        if qid in rev and qid in revisables and rev[qid]["input_sha"] == llm.sha(revisables[qid]):
            ds = rev[qid]["output"]["decisiones"]
            decididas = {(d["partido"], d["respuesta"]): d for d in ds}
        v = version(entrada["pregunta"])
        cuenta = {"acuerdo": 0, "leve": 0, "arbitrado": 0, "revisado": 0, "dudoso": 0,
                  "pendiente": casillas[qid]["pendiente"]}  # fmt: skip
        for r in entrada["pregunta"]["respuestas"]:
            for p in entrada["partidos"]:
                if (p, r["id"]) not in casillas[qid]["celdas"]:
                    continue
                tipo, ef = casillas[qid]["celdas"][(p, r["id"])]
                if tipo == "dudoso":
                    d = decididas.get((p, r["id"]))
                    if d is None:
                        ef = {**ef, "nota": "DUDOSO, revisar: " + ef["nota"]}
                    else:
                        tipo = "revisado"
                        quien = (f"A={ef['a']['valor']}, B={ef['b']['valor']}, "
                                 f"árbitro={ef['arbitro']['valor']} sin estar seguro")  # fmt: skip
                        ef = {"valor": d["valor"], "confianza": d["confianza"],
                              "pruebas": sorted(d["pruebas"]),
                              "nota": f"revisión final ({quien}): {d['razon']}"}  # fmt: skip
                cuenta[tipo] += 1
                filas.append(
                    {
                        "pregunta": qid,
                        "respuesta": r["id"],
                        "partido": p,
                        "valor": ef["valor"],
                        "confianza": ef["confianza"],
                        "pruebas": "|".join(f"{banco.actual().ref}:{x}" for x in ef["pruebas"]),
                        "nota": ef["nota"],
                        "version": v,
                    }
                )
        resumen[qid] = cuenta
    return filas, resumen


def valores(filas: list[dict]) -> dict[str, dict[str, dict[str, int]]]:
    """qid -> respuesta -> partido -> valor, de las filas de ``combinar`` o de un
    efectos.csv."""
    out: dict[str, dict[str, dict[str, int]]] = {}
    for f in filas:
        out.setdefault(f["pregunta"], {}).setdefault(f["respuesta"], {})[f["partido"]] = int(
            f["valor"]
        )
    return out


def defectos_de(cods: list[tuple[str, dict]]) -> dict[str, list[defectos.Defecto]]:
    """qid -> defectos de las preguntas ya codificadas del todo (sin casillas pendientes)."""
    filas, resumen = combinar(cods)
    vs = valores(filas)
    out = {}
    for qid, entrada in cods:
        if resumen[qid].get("pendiente", 1) or qid not in vs:
            continue
        orden = [r["id"] for r in entrada["pregunta"]["respuestas"]]
        out[qid] = defectos.buscar({r: vs[qid].get(r, {}) for r in orden})
    return out


def _csv(filas: list[dict]) -> str:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=COLUMNAS, lineterminator="\n")
    w.writeheader()
    w.writerows(filas)
    return buf.getvalue()


def render(cods: list[tuple[str, dict]], filas: list[dict], resumen: dict) -> str:
    qs = {qid: entrada["pregunta"] for qid, entrada in cods}
    marca = {"acuerdo": "", "leve": "~", "arbitrado": "⚖", "revisado": "🔎", "dudoso": "❓"}
    lines = [
        "# Efectos propuestos",
        "",
        "Generado por `aqpv llm efectos`; no editar. Para adoptarlos: `aqpv adopt --efectos`.",
        "",
        "Leyenda: ~ diferencia leve entre codificadores · ⚖ decidido por el árbitro · "
        "🔎 el árbitro no lo vio claro y lo decidió la revisión final · ❓ pendiente de la "
        "revisión final · valores en *cursiva*: confianza estimada.",
        "",
    ]
    total = {
        k: sum(r.get(k, 0) for r in resumen.values() if isinstance(r.get(k), int))
        for k in ("acuerdo", "leve", "arbitrado", "revisado", "dudoso", "pendiente")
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
                    else "revisado"
                    if f["nota"].startswith("revisión final")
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
        notas = [f for f in por_q[qid].values() if f["nota"].startswith(("DUDOSO", "revisión"))]
        if notas:
            lines += ["", "Dudosas del árbitro:"]
            lines += [f"- {f['partido']} / {f['respuesta']}: {f['nota']}" for f in notas]
        lines.append("")
    return "\n".join(lines) + "\n"


def _registros(base: str) -> dict[str, dict]:
    return llm.Proposals(banco.actual().etapa(base)).records


def run(model: str | None, limit: int | None, jobs: int, batch_size: int) -> int:
    """``model`` sustituye a los de modelos.toml para las cuatro subetapas."""
    b = banco.actual()
    cods = items()
    fallidos = 0
    for etapa, clave_modelo in (("efectos_a", "efectos-a"), ("efectos_b", "efectos-b")):
        stage = llm.Stage.load(
            b.etapa(etapa),
            llm.modelo(clave_modelo, model),
            prompt=b.prompt("efectos"),
            effort=llm.esfuerzo(clave_modelo),
        )
        s = llm.run(
            stage, cods, batch_size=1, jobs=jobs, limit=limit, validate=validar_codificacion
        )
        fallidos += s["lotes_fallidos"]
    arbitro = llm.Stage.load(
        b.etapa("efectos_arbitro"),
        llm.modelo("efectos-arbitro", model),
        prompt=b.prompt("efectos_arbitro"),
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
    pendientes = items_revision(cods, _casillas(cods))
    revision.guardar_entradas(b.etapa("revision_efectos"), pendientes)
    s = llm.run(revision.stage("revision_efectos", "revision-efectos", model), pendientes,
                batch_size=1, jobs=jobs, limit=limit, validate=validar_revision)  # fmt: skip
    fallidos += s["lotes_fallidos"]

    filas, resumen = combinar(cods)
    propuesta().write_text(_csv(filas))
    review().write_text(render(cods, filas, resumen))
    revisadas = sum(r.get("revisado", 0) for r in resumen.values())
    dudosos = sum(r.get("dudoso", 0) for r in resumen.values())
    md = review().relative_to(DATA.parent)
    print(f"{len(filas)} efectos propuestos ({revisadas} decididos en la revisión final, "
          f"{dudosos} aún dudosos) -> {md}")  # fmt: skip
    return 1 if fallidos else 0


def sincronizar(
    actuales: list[dict],
    propuestas: list[dict],
    clave: tuple[str, ...],
    validas: set[tuple[str, str]] | None = None,
) -> tuple[list[dict], dict[str, int]]:
    """Lleva a curated las filas propuestas, pregunta a pregunta. De una pregunta que está
    en la propuesta, una fila de curated se queda si es de la misma ``version`` de la
    pregunta y no es ``DUDOSO`` (así se conserva una corrección a mano); si no, la
    sustituye la propuesta. Las filas de curated de otra versión que la propuesta ya no
    trae (respuestas que han desaparecido) se quitan. Las preguntas que no están en la
    propuesta no se tocan, salvo las filas cuya respuesta ya no está en ``validas`` (las
    (pregunta, respuesta) adoptadas): una pregunta adoptada fuera del test que la revisión
    final reescribió. Devuelve las filas y cuántas se añadieron, sustituyeron, quitaron y
    conservaron."""
    por_q: dict[str, list[dict]] = {}
    for r in propuestas:
        por_q.setdefault(r["pregunta"], []).append(r)
    hay = {tuple(r[c] for c in clave): r for r in actuales}
    n = {"añadidas": 0, "sustituidas": 0, "quitadas": 0, "conservadas": 0}
    out = []
    for r in actuales:
        if r["pregunta"] in por_q:
            continue
        if validas is not None and (r["pregunta"], r["respuesta"]) not in validas:
            n["quitadas"] += 1
        else:
            out.append(r)
    for qid, rs in por_q.items():
        v = rs[0]["version"]
        claves = set()
        for r in rs:
            k = tuple(r[c] for c in clave)
            claves.add(k)
            vieja = hay.get(k)
            if vieja is None:
                n["añadidas"] += 1
                out.append(r)
            elif vieja.get("version") == v and not vieja["nota"].startswith("DUDOSO"):
                n["conservadas"] += 1
                out.append(vieja)
            else:
                n["sustituidas"] += 1
                out.append(r)
        for r in actuales:
            if r["pregunta"] != qid or tuple(r[c] for c in clave) in claves:
                continue
            if r.get("version") == v:
                out.append(r)  # pendiente en la propuesta: se queda la de curated
                n["conservadas"] += 1
            else:
                n["quitadas"] += 1
    return out, n


def respuestas_adoptadas() -> set[tuple[str, str]]:
    from aqpv.stages.preguntas import adoptadas

    return {(q["id"], r["id"]) for q in adoptadas() for r in q["respuestas"]}


def adopt() -> int:
    """Lleva a efectos.csv del test las filas propuestas (``sincronizar``)."""
    if not propuesta().exists():
        print("No hay propuesta: ejecuta `aqpv llm efectos`.")
        return 1
    destino = banco.actual().dir / "efectos.csv"
    actuales = []  # un test que empieza de cero (p. ej. tras archivar el anterior)
    if destino.exists():
        with open(destino, newline="") as f:
            actuales = list(csv.DictReader(f))
    with open(propuesta(), newline="") as f:
        propuestas = list(csv.DictReader(f))
    clave = ("pregunta", "respuesta", "partido")
    filas, n = sincronizar(actuales, propuestas, clave, respuestas_adoptadas())
    destino.write_text(_csv(filas))
    dudosas = sum(r["nota"].startswith("DUDOSO") for r in filas)
    print(f"curated/tests/{banco.actual().test}/efectos.csv: {n}. {dudosas} DUDOSO en total.")
    return 0
