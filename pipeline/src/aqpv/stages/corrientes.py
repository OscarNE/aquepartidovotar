"""Efectos de las corrientes ideológicas: cuánto encaja cada respuesta con cada corriente,
según su declaración de principios (``aqpv fetch/clean corrientes``).

Es un resultado paralelo al de los partidos, sobre las mismas preguntas: las preguntas no
salen de las declaraciones y no cambian por ellas. Cada casilla (pregunta, respuesta,
corriente) tiene un ``nivel``:

- ``explicita``: la declaración trata el asunto, con cita;
- ``deducida``: la pregunta es un caso particular evidente de un principio general de
  la declaración, con cita y el paso explicado;
- ``no_consta``: vale 0. Sin cita no hay nada.

Como con los partidos, **dos codificadores independientes** (modelos distintos) y una
comparación determinista por casilla:

- los dos ``no_consta``: no consta;
- mismo valor (y ninguno ``no_consta``): acuerdo; es ``deducida`` si alguno dedujo;
- los dos ``explicita``, distinto valor: diferencia leve (1, mismo signo) -> el más
  cercano a 0; si no, árbitro;
- uno ``explicita`` y el otro ``no_consta``: árbitro (¿lo dice el texto o no?);
- cualquier otro desacuerdo en que haya una deducción: no consta. Una deducción solo
  cuenta si los dos la hacen por su cuenta y llegan al mismo valor; el árbitro no deduce.

**Caché.** La etapa va por corriente, no por test: la declaración es el contexto
compartido (``llm.CONTEXTO``, al final del system prompt) y las preguntas de LOS DOS
tests son los elementos. Así cada declaración se escribe en caché una vez por modelo y
todas las llamadas de esa corriente la leen a ~0,1x.

Lo que el árbitro no ve claro (``DUDOSO``) lo decide la revisión final
(``revision_corrientes``, Opus), con la misma regla que el árbitro: sin deducciones.

Salidas: data/proposals/efectos_corrientes_{a,b,arbitro}.jsonl y revision_corrientes.jsonl (ids
``<test>/<corriente>/<pregunta>``) y, por test, la propuesta combinada en
data/proposals/efectos_corrientes[_programas].csv con su vista .md.
"""

from __future__ import annotations

import csv
import io
import tomllib
from collections import Counter

import polars as pl

from aqpv import banco, llm
from aqpv.paths import CLEAN, DATA, TESTS, test_dir
from aqpv.sources import corrientes as src
from aqpv.stages import revision
from aqpv.stages.posiciones import _paginas_de_contexto, canon
from aqpv.stages.preguntas import version

PREGUNTAS_POR_LLAMADA = 10
COLUMNAS = ["pregunta", "respuesta", "corriente", "valor", "nivel", "cita", "pagina", "razon",
            "nota", "version"]  # fmt: skip
NIVELES = ("explicita", "deducida", "no_consta")


# --- Entradas -------------------------------------------------------------------------


def preguntas_del_test(test: str) -> list[dict]:
    """Las preguntas de la selección del test, en su orden."""
    d = test_dir(test)
    with open(d / "seleccion.csv", newline="") as f:
        ids = [r["pregunta"] for r in csv.DictReader(f)]
    return [tomllib.loads((d / "preguntas" / f"{q}.toml").read_text()) for q in ids]


def _contexto(c: dict, paginas: list[str]) -> str:
    cuerpo = "\n".join(f"[p. {i}] {t}" for i, t in enumerate(paginas, 1))
    cabecera = f"Declaración de principios de {c['nombre']} ({c['siglas']}): {c['titulo']}"
    return f"{cabecera}\n\n{cuerpo}"


def _paginas() -> dict[str, list[str]]:
    d = pl.read_parquet(CLEAN / "corrientes" / "paginas.parquet").sort(["corriente", "pagina"])
    out: dict[str, list[str]] = {}
    for r in d.iter_rows(named=True):
        out.setdefault(r["corriente"], []).append(r["texto"])
    return out


def items(tests: tuple[str, ...] = TESTS) -> list[tuple[str, dict]]:
    """Un elemento por (test, corriente, pregunta). En el orden del test y, dentro de cada
    pregunta, por corriente: ``--limit`` toma las primeras preguntas de todas."""
    paginas = _paginas()
    cs = [c for c in src.corrientes() if c["corriente"] in paginas]
    ctx = {c["corriente"]: _contexto(c, paginas[c["corriente"]]) for c in cs}
    out = []
    for test in tests:
        for q in preguntas_del_test(test):
            pregunta = {
                "texto": q["texto"],
                "contexto": q.get("contexto", ""),
                "respuestas": [{"id": r["id"], "texto": r["texto"]} for r in q["respuestas"]],
            }
            for c in cs:
                k = c["corriente"]
                out.append((f"{test}/{k}/{q['id']}", {**pregunta, llm.CONTEXTO: ctx[k]}))
    return out


def _comprobar(e: dict, paginas: list[str], niveles: tuple[str, ...] = NIVELES) -> str | None:
    r = e["respuesta"]
    if e["nivel"] not in niveles:
        return f"{r}: nivel {e['nivel']!r} no vale aquí ({', '.join(niveles)})"
    if e["nivel"] == "no_consta":
        if e["valor"] != 0 or e["cita"]:
            return f"{r}: con no_consta el valor es 0 y la cita va vacía"
        return None
    if not e["cita"] or not e["razon"]:
        return f"{r}: con {e['nivel']} hacen falta cita y razón"
    i = e["pagina"]
    if not 1 <= i <= len(paginas):
        return f"{r}: la página {i} no existe (hay {len(paginas)})"
    if canon(e["cita"]) not in " ".join(paginas[i - 1 : i + 1]):
        return f"{r}: la cita no está literal en la página {i}; cópiala exacta, en su idioma"
    return None


def validar_codificacion(entrada: dict, salida: dict) -> str | None:
    esperadas = [r["id"] for r in entrada["respuestas"]]
    devueltas = [e["respuesta"] for e in salida["efectos"]]
    if sorted(devueltas) != sorted(esperadas):
        return f"tiene que haber una entrada por respuesta: {esperadas}"
    paginas = _paginas_de_contexto(entrada[llm.CONTEXTO])
    errores = [err for e in salida["efectos"] if (err := _comprobar(e, paginas))]
    return "; ".join(errores) or None


# --- Comparación y árbitro ------------------------------------------------------------


def comparar(a: dict, b: dict) -> tuple[str, dict | None]:
    """(tipo, casilla combinada o None si va al árbitro)."""
    na, nb, va, vb = a["nivel"], b["nivel"], a["valor"], b["valor"]
    vacia = {"valor": 0, "nivel": "no_consta", "cita": "", "pagina": 1, "razon": ""}
    if na == nb == "no_consta":
        return "no_consta", {**vacia, "nota": "no consta (A y B)"}
    if "no_consta" not in (na, nb) and va == vb:
        base = a if na == "explicita" or nb != "explicita" else b
        nivel = "explicita" if na == nb == "explicita" else "deducida"
        return "acuerdo", {**_casilla(base), "nivel": nivel, "nota": f"acuerdo A/B ({na}/{nb})"}
    if na == nb == "explicita":
        if abs(va - vb) == 1 and va * vb >= 0:
            base = a if abs(va) < abs(vb) else b
            nota = f"diferencia leve (A={va}, B={vb}): el más cercano a 0"
            return "leve", {**_casilla(base), "nota": nota}
        return "conflicto", None
    if {na, nb} == {"explicita", "no_consta"}:
        return "conflicto", None
    nota = f"deducción sin acuerdo (A={na} {va}, B={nb} {vb}): no consta"
    return "sin_acuerdo", {**vacia, "nota": nota}


def _casilla(e: dict) -> dict:
    return {k: e[k] for k in ("valor", "nivel", "cita", "pagina", "razon")}


def _registros(base: str) -> dict[str, dict]:
    return llm.Proposals(base).records


def _por_respuesta(record: dict | None) -> dict[str, dict]:
    return {e["respuesta"]: e for e in record["output"]["efectos"]} if record else {}


def items_arbitro(cods: list[tuple[str, dict]]) -> list[tuple[str, dict]]:
    ra, rb = _registros("efectos_corrientes_a"), _registros("efectos_corrientes_b")
    out = []
    for iid, entrada in cods:
        a, b = _por_respuesta(ra.get(iid)), _por_respuesta(rb.get(iid))
        if not a or not b:
            continue
        desacuerdos = [
            {"respuesta": r, "a": _casilla(a[r]), "b": _casilla(b[r])}
            for r in sorted(a)
            if comparar(a[r], b[r])[0] == "conflicto"
        ]
        if desacuerdos:
            pregunta = {k: entrada[k] for k in ("texto", "contexto", "respuestas")}
            out.append((iid, {"pregunta": pregunta, "desacuerdos": desacuerdos,
                              llm.CONTEXTO: entrada[llm.CONTEXTO]}))  # fmt: skip
    return out


def validar_arbitraje(entrada: dict, salida: dict) -> str | None:
    esperadas = sorted(d["respuesta"] for d in entrada["desacuerdos"])
    if sorted(d["respuesta"] for d in salida["decisiones"]) != esperadas:
        return f"una decisión por desacuerdo: {esperadas}"
    paginas = _paginas_de_contexto(entrada[llm.CONTEXTO])
    niveles = ("explicita", "no_consta")
    errores = [err for d in salida["decisiones"] if (err := _comprobar(d, paginas, niveles))]
    return "; ".join(errores) or None


# --- Combinación ----------------------------------------------------------------------


def _celdas(cods: list[tuple[str, dict]]) -> dict[str, list[tuple[str, str, dict]]]:
    """iid -> [(respuesta, tipo, casilla)] de los elementos con las dos codificaciones al
    día. ``tipo``: no_consta, acuerdo, leve, sin_acuerdo, arbitrado o dudoso; las dudosas
    traen ``a``, ``b`` y ``arbitro``."""
    ra, rb = _registros("efectos_corrientes_a"), _registros("efectos_corrientes_b")
    rarb = _registros("efectos_corrientes_arbitro")
    out = {}
    for iid, entrada in cods:
        s = llm.sha(entrada)
        if iid not in ra or iid not in rb or {ra[iid]["input_sha"], rb[iid]["input_sha"]} != {s}:
            continue
        a, b = _por_respuesta(ra[iid]), _por_respuesta(rb[iid])
        arb = {d["respuesta"]: d for d in (rarb[iid]["output"]["decisiones"]
                                           if iid in rarb else [])}  # fmt: skip
        celdas = []
        for r in entrada["respuestas"]:
            tipo, c = comparar(a[r["id"]], b[r["id"]])
            if tipo == "conflicto":
                d = arb.get(r["id"])
                if d is None:
                    continue  # pendiente: el árbitro aún no ha decidido
                quien = f"A={a[r['id']]['nivel']} {a[r['id']]['valor']}, "
                quien += f"B={b[r['id']]['nivel']} {b[r['id']]['valor']}"
                tipo = "arbitrado" if d["seguro"] else "dudoso"
                c = {**_casilla(d), "nota": f"árbitro ({quien})"}
                if tipo == "dudoso":
                    c |= {"a": _casilla(a[r["id"]]), "b": _casilla(b[r["id"]]),
                          "arbitro": _casilla(d), "quien": quien}  # fmt: skip
            celdas.append((r["id"], tipo, c))
        out[iid] = celdas
    return out


def items_revision(cods: list[tuple[str, dict]], celdas: dict) -> list[tuple[str, dict]]:
    out = []
    for iid, entrada in cods:
        dudosas = [{"respuesta": r, **{k: c[k] for k in ("a", "b", "arbitro")}}
                   for r, tipo, c in celdas.get(iid, []) if tipo == "dudoso"]  # fmt: skip
        if dudosas:
            pregunta = {k: entrada[k] for k in ("texto", "contexto", "respuestas")}
            out.append((iid, {"pregunta": pregunta, "casillas": dudosas,
                              llm.CONTEXTO: entrada[llm.CONTEXTO]}))  # fmt: skip
    return out


def validar_revision(entrada: dict, salida: dict) -> str | None:
    esperadas = {(c["respuesta"],) for c in entrada["casillas"]}
    if err := revision.validar_casillas(esperadas, salida, ("respuesta",)):
        return err
    paginas = _paginas_de_contexto(entrada[llm.CONTEXTO])
    niveles = ("explicita", "no_consta")
    errores = [err for d in salida["decisiones"] if (err := _comprobar(d, paginas, niveles))]
    return "; ".join(errores) or None


def combinar(cods: list[tuple[str, dict]]) -> dict[str, list[dict]]:
    """Filas del efectos_corrientes.csv de cada test. Una dudosa con decisión de la
    revisión final (sobre su entrada actual) toma esa decisión."""
    celdas = _celdas(cods)
    rev = llm.Proposals("revision_corrientes").records
    revisables = dict(items_revision(cods, celdas))
    filas: dict[str, list[dict]] = {}
    for iid, entrada in cods:
        if iid not in celdas:
            continue
        test, corriente, pregunta = iid.split("/")
        decididas = {}
        if iid in rev and iid in revisables and rev[iid]["input_sha"] == llm.sha(revisables[iid]):
            decididas = {d["respuesta"]: d for d in rev[iid]["output"]["decisiones"]}
        v = version(entrada)
        for r, tipo, c in celdas[iid]:
            if tipo == "dudoso":
                d = decididas.get(r)
                if d is None:
                    c = {**_casilla(c), "nota": f"DUDOSO, revisar: {c['nota']}"}
                else:
                    nota = (f"revisión final ({c['quien']}, árbitro={c['arbitro']['nivel']} "
                            f"{c['arbitro']['valor']} sin estar seguro): {d['razon']}")  # fmt: skip
                    c = {**_casilla(d), "nota": nota}
            filas.setdefault(test, []).append(
                {
                    "pregunta": pregunta,
                    "respuesta": r,
                    "corriente": corriente,
                    **{k: c[k] for k in ("valor", "nivel", "cita", "pagina", "razon", "nota")},
                    "version": v,
                }  # fmt: skip
            )
    return filas


def _csv(filas: list[dict]) -> str:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=COLUMNAS, lineterminator="\n")
    w.writeheader()
    w.writerows(filas)
    return buf.getvalue()


def cobertura(filas: list[dict]) -> dict[str, dict]:
    """Por corriente: preguntas codificadas, en cuántas distingue entre respuestas (su
    mejor y su peor valor difieren) y casillas por nivel."""
    por_q: dict[tuple[str, str], list[dict]] = {}
    for f in filas:
        por_q.setdefault((f["corriente"], f["pregunta"]), []).append(f)
    out: dict[str, dict] = {}
    for (c, _), fs in por_q.items():
        o = out.setdefault(c, {"preguntas": 0, "distingue": 0, **dict.fromkeys(NIVELES, 0)})
        o["preguntas"] += 1
        valores = [int(f["valor"]) for f in fs]
        o["distingue"] += max(valores) != min(valores)
        for f in fs:
            o[f["nivel"]] += 1
    return out


def render(test: str, filas: list[dict]) -> str:
    cob = cobertura(filas)
    lines = [
        f"# Efectos de las corrientes propuestos: test {test}",
        "",
        "Generado por `aqpv llm efectos-corrientes`; no editar.",
        "",
        "| Corriente | Preguntas | Distingue | Explícitas | Deducidas | No consta |",
        "|---|---|---|---|---|---|",
    ]
    for c, o in sorted(cob.items(), key=lambda x: -x[1]["distingue"]):
        lines.append(f"| {c} | {o['preguntas']} | {o['distingue']} | {o['explicita']} | "
                     f"{o['deducida']} | {o['no_consta']} |")  # fmt: skip
    dudosas = [f for f in filas if f["nota"].startswith("DUDOSO")]
    if dudosas:
        lines += ["", "## Para revisar", ""]
        lines += [f"- {f['corriente']} / {f['pregunta']} / {f['respuesta']}: {f['nota']}"
                  for f in dudosas]  # fmt: skip
    return "\n".join(lines) + "\n"


def run(model: str | None, limit: int | None, jobs: int, batch_size: int) -> int:
    """Los dos tests a la vez (``--test`` no cuenta): comparten la caché de cada
    declaración. ``model`` sustituye a los de modelos.toml para las tres subetapas."""
    cods = items()
    fallidos = 0
    for etapa, clave in (("efectos_corrientes_a", "efectos-corrientes-a"),
                         ("efectos_corrientes_b", "efectos-corrientes-b")):  # fmt: skip
        stage = llm.Stage.load(etapa, llm.modelo(clave, model), prompt="efectos_corrientes",
                               effort=llm.esfuerzo(clave))  # fmt: skip
        s = llm.run(stage, cods, batch_size=batch_size, jobs=jobs, limit=limit,
                    validate=validar_codificacion)  # fmt: skip
        fallidos += s["lotes_fallidos"]
    arbitro = llm.Stage.load(
        "efectos_corrientes_arbitro",
        llm.modelo("efectos-corrientes-arbitro", model),
        effort=llm.esfuerzo("efectos-corrientes-arbitro"),
    )
    s = llm.run(arbitro, items_arbitro(cods), batch_size=batch_size, jobs=jobs, limit=limit,
                validate=validar_arbitraje)  # fmt: skip
    fallidos += s["lotes_fallidos"]
    pendientes = items_revision(cods, _celdas(cods))
    revision.guardar_entradas("revision_corrientes", pendientes)
    st = llm.Stage.load("revision_corrientes", llm.modelo("revision-corrientes", model),
                        effort=llm.esfuerzo("revision-corrientes"))  # fmt: skip
    s = llm.run(st, pendientes, batch_size=batch_size, jobs=jobs, limit=limit,
                validate=validar_revision)  # fmt: skip
    fallidos += s["lotes_fallidos"]

    por_test = combinar(cods)
    for test in TESTS:
        b = banco.BANCOS[test]
        filas = por_test.get(test, [])
        b.proposal("efectos_corrientes", ".csv").write_text(_csv(filas))
        md = b.proposal("efectos_corrientes", ".md")
        md.write_text(render(test, filas))
        n = Counter(f["nivel"] for f in filas)
        print(f"{test}: {len(filas)} casillas ({dict(n)}) -> {md.relative_to(DATA.parent)}")
    return 1 if fallidos else 0


def adopt() -> int:
    """Lleva al efectos_corrientes.csv del test (``--test``) las filas propuestas, con la
    misma regla que los efectos de los partidos (``efectos.sincronizar``)."""
    from aqpv.stages.efectos import respuestas_adoptadas, sincronizar

    b = banco.actual()
    propuesta = b.proposal("efectos_corrientes", ".csv")
    if not propuesta.exists():
        print("No hay propuesta: ejecuta `aqpv llm efectos-corrientes`.")
        return 1
    destino = b.dir / "efectos_corrientes.csv"
    actuales = []
    if destino.exists():
        with open(destino, newline="") as f:
            actuales = list(csv.DictReader(f))
    with open(propuesta, newline="") as f:
        propuestas = list(csv.DictReader(f))
    clave = ("pregunta", "respuesta", "corriente")
    filas, n = sincronizar(actuales, propuestas, clave, respuestas_adoptadas())
    destino.write_text(_csv(filas))
    dudosas = sum(r["nota"].startswith("DUDOSO") for r in filas)
    print(f"curated/tests/{b.test}/efectos_corrientes.csv: {n}. {dudosas} DUDOSO en total.")
    return 0
