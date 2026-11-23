"""Etapa LLM: la entradilla de cada página de tema (``aqpv.temas``).

Entrada: por tema, sus preguntas de los dos tests con lo que vale cada respuesta para
cada partido (``temas.entrada_entradilla``, sacado de los quiz que construye release).
Salida: data/proposals/entradillas_temas.jsonl, un registro por ``<elección>/<tema>``
con ``entradilla``, ``descripcion`` (para buscadores) y ``afirmaciones``: cada postura
que el texto atribuye a partidos, como (test, pregunta, respuesta, apoya/rechaza).

La entrega se comprueba (``validar``) y los errores vuelven al modelo en la misma
conversación: longitudes, texto plano, que cada partido nombrado esté en una
afirmación, que cada afirmación cuadre con los valores (±2: un +1 «coincide en parte» no
basta para afirmar una postura sin que nadie lo revise) y no se apoye en uno estimado,
y que no use etiquetas que no salen de la entrada (izquierda, gobierno…). Lo escribe
Opus, el modelo de la revisión final: nadie lo revisa antes de publicar, y la traza
queda en proposals.

**Caché.** Lo común a todos los temas (la elección, los tests, los partidos) va en el
system prompt; cada lote lleva varios temas. Como toda etapa, relanzarla solo manda los
temas cuyo contenido cambió.

``adopt`` lleva a ``curated/entradillas.csv`` las entradillas al día, con la huella del
contenido para el que se escribieron: release solo usa una si coincide.
"""

from __future__ import annotations

import csv
import io
import json
import re

from aqpv import llm, release, temas
from aqpv.paths import CURATED, TESTS

ETAPA = "entradillas_temas"
CLAVE_MODELO = "entradillas-temas"
TEMAS_POR_LLAMADA = 4
PALABRAS = (50, 110)
CARACTERES = (80, 160)
COLUMNAS = ["eleccion", "tema", "entrada_sha", "descripcion", "entradilla", "decision"]
# Etiquetas que no salen de los datos: solo valen si están en la entrada del tema.
ETIQUETAS = re.compile(
    r"\b(izquierdas?|derechas?|progresistas?|conservador\w*|liberal\w*|ultra\w*|"
    r"extrem\w*|radical\w*|nacionalistas?|independentistas?|soberanistas?|"
    r"constitucionalistas?|populistas?|gobiern\w*|oposición|coalición|socios?|"
    r"investidura|bloques?)\b",
    re.IGNORECASE,
)
MARCAS = re.compile(r"[*_#`\[\]<>]|https?://|www\.")


def _quizzes() -> dict[str, dict]:
    return {t: release.build(t).quiz for t in TESTS}


def _partidos(quizzes: dict[str, dict]) -> list[dict]:
    return temas._partidos(CURATED, quizzes)


def contexto(quizzes: dict[str, dict]) -> dict[str, str]:
    """Lo que sustituye las variables del prompt (común a todos los temas)."""
    el = temas.eleccion()
    nombres = {p["id"]: p["shortName"] for p in _partidos(quizzes)}
    lineas = []
    for test, q in quizzes.items():
        m = q["metadata"]["test"]
        siglas = ", ".join(nombres[p["id"]] for p in q["parties"])
        lineas.append(f"- `{test}` («{m['title']}»): {m['description']} Partidos: {siglas}.")
    return {
        "eleccion": el["name"],
        "tests": "\n".join(lineas),
        "partidos": "\n".join(f"- {i}: {s}" for i, s in nombres.items()),
    }


def items(quizzes: dict[str, dict]) -> list[tuple[str, dict]]:
    el = temas.eleccion()
    paginas = temas.contenido(quizzes)
    return [(f"{el['id']}/{slug}", temas.entrada_entradilla(p)) for slug, p in paginas.items()]


def _menciones(texto: str, partidos: list[dict]) -> set[str]:
    """Los partidos que nombra el texto (por siglas o nombre, con mayúsculas)."""
    out = set()
    for p in partidos:
        nombres = {p["shortName"], p["name"]}
        if any(re.search(rf"(?<!\w){re.escape(n)}(?!\w)", texto) for n in nombres):
            out.add(p["id"])
    return out


def validador(partidos: list[dict]):
    def validar(entrada: dict, salida: dict) -> str | None:
        errores = []
        texto, desc = salida["entradilla"].strip(), salida["descripcion"].strip()
        n = len(texto.split())
        if not PALABRAS[0] <= n <= PALABRAS[1]:
            errores.append(f"la entradilla tiene {n} palabras: de {PALABRAS[0]} a {PALABRAS[1]}")
        if "\n" in texto:
            errores.append("la entradilla es un solo párrafo, sin saltos de línea")
        if not CARACTERES[0] <= len(desc) <= CARACTERES[1]:
            errores.append(f"la descripción tiene {len(desc)} caracteres: de {CARACTERES[0]} "
                           f"a {CARACTERES[1]}")  # fmt: skip
        for campo, t in (("entradilla", texto), ("descripcion", desc)):
            if m := MARCAS.search(t):
                errores.append(f"{campo}: texto plano, sin markdown ni enlaces ({m.group()!r})")
        if nombrados := sorted(_menciones(desc, partidos)):
            errores.append(f"la descripción no nombra partidos: {nombrados}")
        fuente = json.dumps(entrada, ensure_ascii=False).casefold()
        for campo, t in (("entradilla", texto), ("descripcion", desc)):
            for m in ETIQUETAS.finditer(t):
                if m.group().casefold() not in fuente:
                    errores.append(f"{campo}: «{m.group()}» no sale de la entrada; quítalo")
        afirmados: set[str] = set()
        for k, a in enumerate(salida["afirmaciones"], 1):
            where = f"afirmación {k}"
            preguntas = {q["id"]: q for q in entrada["tests"].get(a["test"], [])}
            if a["test"] not in entrada["tests"]:
                errores.append(f"{where}: el test {a['test']!r} no tiene preguntas de este tema")
                continue
            q = preguntas.get(a["pregunta"])
            if q is None:
                errores.append(f"{where}: la pregunta {a['pregunta']!r} no está en {a['test']}")
                continue
            r = next((r for r in q["respuestas"] if r["id"] == a["respuesta"]), None)
            if r is None:
                errores.append(f"{where}: {a['pregunta']} no tiene la respuesta {a['respuesta']!r}")
                continue
            for p in a["partidos"]:
                v = r["valores"].get(p)
                if v is None:
                    errores.append(f"{where}: {p} no tiene postura conocida en esa respuesta")
                elif p in r["estimados"]:
                    errores.append(f"{where}: el valor de {p} es estimado; no lo afirmes")
                elif v != (2 if a["postura"] == "apoya" else -2):
                    errores.append(
                        f"{where}: {p} vale {v} ahí; «{a['postura']}» pide "
                        f"{'+2' if a['postura'] == 'apoya' else '-2'}"
                    )
                else:
                    afirmados.add(p)
        sobran = _menciones(texto, partidos) - afirmados
        if sobran:
            errores.append(f"la entradilla nombra {sorted(sobran)} sin una afirmación válida "
                           "que lo respalde")  # fmt: skip
        return "; ".join(errores) or None

    return validar


def stage(quizzes: dict[str, dict], model: str | None = None) -> llm.Stage:
    return llm.Stage.load(ETAPA, llm.modelo(CLAVE_MODELO, model), context=contexto(quizzes),
                          effort=llm.esfuerzo(CLAVE_MODELO))  # fmt: skip


def run(model: str | None, limit: int | None, jobs: int, batch_size: int) -> int:
    quizzes = _quizzes()
    s = llm.run(stage(quizzes, model), items(quizzes), batch_size=batch_size, jobs=jobs,
                limit=limit, validate=validador(_partidos(quizzes)))  # fmt: skip
    return 1 if s["lotes_fallidos"] else 0


def _csv(filas: list[dict]) -> str:
    out = io.StringIO()
    w = csv.DictWriter(out, COLUMNAS, lineterminator="\n")
    w.writeheader()
    w.writerows(filas)
    return out.getvalue()


def adopt() -> int:
    """Lleva a curated/entradillas.csv las entradillas al día (escritas para el
    contenido actual de su tema). Las demás filas se quedan: release avisa de las
    desfasadas."""
    quizzes = _quizzes()
    regs = llm.Proposals(ETAPA).records
    path = CURATED / "entradillas.csv"
    filas = {(r["eleccion"], r["tema"]): r for r in temas._csv(path)} if path.exists() else {}
    n = 0
    for i, entrada in items(quizzes):
        r = regs.get(i)
        if r is None or r["input_sha"] != llm.sha(entrada):
            continue
        el, slug = i.split("/", 1)
        previa = filas.get((el, slug), {})
        if previa.get("entrada_sha") == r["input_sha"] and previa["decision"].startswith("a mano"):
            continue  # corrección a mano para este mismo contenido: se queda
        fila = {"eleccion": el, "tema": slug, "entrada_sha": r["input_sha"],
                "descripcion": r["output"]["descripcion"].strip(),
                "entradilla": r["output"]["entradilla"].strip(),
                "decision": f"proposals/{ETAPA}.jsonl#{i}"}  # fmt: skip
        n += filas.get((el, slug)) != fila
        filas[(el, slug)] = fila
    path.write_text(_csv([filas[k] for k in sorted(filas)]))
    print(f"curated/entradillas.csv: {n} nuevas o cambiadas, {len(filas)} en total")
    return 0
