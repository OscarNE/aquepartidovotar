"""Revisión final (Opus): lo que antes quedaba para una persona, decidido con traza.

Tres etapas, cada una con su prompt y sus proposals (``data/proposals/``):

- ``revision_preguntas``: una pregunta del test cuyos efectos ya codificados tienen
  defectos (``aqpv.defectos``: respuesta nula, respuestas que solo cambian en
  intensidad). Decide ``mantener`` (el defecto es legítimo: esa versión no vuelve a
  avisar), ``reescribir`` (una versión nueva de la pregunta, que se puntúa y se codifica
  como cualquier otra) o ``excluir`` (sale del test; entra la siguiente). Elemento
  ``<id>@<hash>`` (la versión revisada), así que una decisión vale para esa versión y
  relanzar no la repite. Una versión que ya es una reescritura no se puede reescribir
  otra vez (``MAX_REESCRITURAS``): solo mantener o excluir. Así el bucle termina.
- ``revision_efectos``: las casillas que el árbitro de los efectos marcó como no
  ``seguro`` (``DUDOSO``). Fija valor, confianza y pruebas con el pack delante.
- ``revision_corrientes``: lo mismo para las corrientes, con la declaración delante.

Las decisiones no tocan nada por sí mismas: las aplican ``mejora`` (versiones),
``select`` (excluidas), ``efectos.combinar`` y ``corrientes.combinar`` (casillas), y la
adopción las lleva a curated con una referencia a la decisión. ``revision.md`` las
enseña todas: cómo estaba, qué se decidió y por qué.
"""

from __future__ import annotations

import json

from aqpv import banco, llm
from aqpv.paths import DATA
from aqpv.stages.preguntas import SLUG

MAX_REESCRITURAS = 1
DECISIONES = ("mantener", "reescribir", "excluir")


def _registros(base: str) -> dict[str, dict]:
    return llm.Proposals(banco.actual().etapa(base)).records


def stage(base: str, clave_modelo: str, model: str | None = None) -> llm.Stage:
    b = banco.actual()
    return llm.Stage.load(b.etapa(base), llm.modelo(clave_modelo, model), prompt=b.prompt(base),
                          effort=llm.esfuerzo(clave_modelo))  # fmt: skip


# --- Preguntas ------------------------------------------------------------------------


def decisiones() -> dict[str, dict]:
    """clave de versión (``<id>@<hash>``) -> decisión."""
    return {k: r["output"] for k, r in _registros("revision_preguntas").items()}


def item_pregunta(estado: dict, efectos: dict, defectos: list, contexto: str) -> dict:
    q = estado["pregunta"]
    return {
        "tema": estado["tema"],
        "pregunta": {k: q[k] for k in ("texto", "contexto", "respuestas")},
        "efectos": efectos,
        "defectos": [d.texto() for d in defectos],
        "puede_reescribir": estado.get("reescrituras", 0) < MAX_REESCRITURAS,
        llm.CONTEXTO: contexto,
    }


def validar_pregunta(entrada: dict, salida: dict) -> str | None:
    d = salida["decision"]
    if not salida["razon"].strip():
        return "falta la razón"
    if d != "reescribir":
        if salida["respuestas"]:
            return f"con {d}, `respuestas` va vacía (solo se rellena al reescribir)"
        return None
    if not entrada["puede_reescribir"]:
        return "esta versión ya es una reescritura: solo puedes mantener o excluir"
    rs = salida["respuestas"]
    if not 2 <= len(rs) <= 5:
        return "al reescribir, entre 2 y 5 respuestas"
    ids = [r["id"] for r in rs]
    if len(set(ids)) != len(ids) or not all(SLUG.match(i) for i in ids):
        return f"ids de respuesta repetidos o no slug (minúsculas, guiones, sin tildes): {ids}"
    if not salida["texto"].strip() or not all(r["texto"].strip() for r in rs):
        return "la pregunta y cada respuesta necesitan texto"
    nueva = {k: salida[k] for k in ("texto", "contexto", "respuestas")}
    if nueva == entrada["pregunta"]:
        return "la reescritura es igual que la original: si no cambias nada, es mantener"
    return None


def pendientes(estados: dict[str, dict]) -> tuple[list[tuple[str, dict]], dict[str, list]]:
    """(elementos para la revisión, defectos por pregunta) de las preguntas cuya versión
    actual ya tiene sus efectos codificados, tiene defectos y aún no se ha revisado."""
    from aqpv.stages import efectos

    decs = decisiones()
    qs = [{**e["pregunta"], "id": qid, "tema": e["tema"]} for qid, e in sorted(estados.items())
          if not e["excluida"] and e["clave"] not in decs]  # fmt: skip
    cods = efectos.items(qs)
    defs = {q: d for q, d in efectos.defectos_de(cods).items() if d}
    if not defs:
        return [], {}
    filas, _ = efectos.combinar([(q, x) for q, x in cods if q in defs])
    vals = efectos.valores(filas)
    out = [
        (estados[q]["clave"], item_pregunta(estados[q], vals[q], defs[q], x[llm.CONTEXTO]))
        for q, x in cods
        if q in defs
    ]
    return out, defs


def revisar_preguntas(model: str | None, limit: int | None, jobs: int) -> int:
    """Manda a la revisión final las preguntas con defectos sin revisar. Devuelve los
    lotes fallidos."""
    from aqpv.stages import mejora

    items, _ = pendientes(mejora.todas())
    etapa = banco.actual().etapa("revision_preguntas")
    guardar_entradas(etapa, items)
    st = stage("revision_preguntas", "revision-preguntas", model)
    s = llm.run(st, items, batch_size=1, jobs=jobs, limit=limit, validate=validar_pregunta)
    return s["lotes_fallidos"]


# --- Casillas dudosas -----------------------------------------------------------------


def validar_casillas(esperadas: set[tuple], salida: dict, campos: tuple[str, ...]) -> str | None:
    devueltas = [tuple(d[c] for c in campos) for d in salida["decisiones"]]
    if set(devueltas) != esperadas or len(devueltas) != len(esperadas):
        return f"una decisión por casilla enviada: {sorted(esperadas)[:10]}"
    if any(not d["razon"].strip() for d in salida["decisiones"]):
        return "cada decisión necesita su razón"
    return None


# --- Vista ----------------------------------------------------------------------------


def _fmt_pregunta(q: dict) -> list[str]:
    lines = [f"**{q['texto']}**", ""]
    if q.get("contexto"):
        lines += [f"_{q['contexto']}_", ""]
    return lines + [f"- `{r['id']}`: {r['texto']}" for r in q["respuestas"]] + [""]


def render() -> str:
    """Todas las decisiones de la revisión del banco activo: antes, decisión y por qué."""
    b = banco.actual()
    lines = [
        f"# Revisión final: test {b.test}",
        "",
        "Generado por la pipeline (`aqpv pipeline`); no editar. Cada decisión la toma Opus "
        "con solo lo que va en su entrada; su registro completo está en "
        f"`data/proposals/{b.etapa('revision_preguntas')}.jsonl`, "
        f"`{b.etapa('revision_efectos')}.jsonl` y `revision_corrientes.jsonl`.",
        "",
        "## Preguntas con defectos en sus efectos",
        "",
    ]
    preguntas = _registros("revision_preguntas")
    if not preguntas:
        lines += ["_Ninguna._", ""]
    for k, r in sorted(preguntas.items()):
        o = r["output"]
        lines += [f"### `{k}`: {o['decision']}", ""]
        lines += [f"Por qué: {o['razon']}", "", "Antes:", ""]
        entrada = _entrada(b.etapa("revision_preguntas"), k)
        if entrada:
            lines += _fmt_pregunta(entrada["pregunta"])
            lines += [f"- Defecto: {d}" for d in entrada["defectos"]] + [""]
        if o["decision"] == "reescribir":
            lines += ["Después:", ""] + _fmt_pregunta(o)
        lines += [f"<sub>{r['model']} · prompt {r['prompt_sha']} · {r['generated_at']}</sub>", ""]
    lines += ["## Casillas dudosas de los efectos", ""]
    lines += _render_casillas(_registros("revision_efectos"), "partido")
    if b.test == "votaciones":  # las corrientes van en un solo fichero, para los dos tests
        lines += ["## Casillas dudosas de las corrientes", ""]
        lines += _render_casillas(llm.Proposals("revision_corrientes").records, "corriente")
    return "\n".join(lines) + "\n"


def _render_casillas(registros: dict[str, dict], quien: str) -> list[str]:
    if not registros:
        return ["_Ninguna._", ""]
    lines = [f"| Elemento | {quien.capitalize()} / respuesta | Valor | Por qué |",
             "|---|---|---|---|"]  # fmt: skip
    for k, r in sorted(registros.items()):
        for d in r["output"]["decisiones"]:
            q = d.get(quien, k.split("/")[1] if quien == "corriente" else "")
            razon = d["razon"].replace("|", "/")
            lines.append(f"| `{k}` | {q} / {d['respuesta']} | {d['valor']:+d} | {razon} |")
    return lines + [""]


_ENTRADAS: dict[str, dict] = {}


def _entrada(etapa: str, item_id: str) -> dict | None:
    """La entrada con que se decidió un elemento (se guarda aparte: el jsonl de la etapa
    solo lleva su hash)."""
    if etapa not in _ENTRADAS:
        path = entradas_path(etapa)
        _ENTRADAS[etapa] = json.loads(path.read_text()) if path.exists() else {}
    return _ENTRADAS[etapa].get(item_id)


def entradas_path(etapa: str):
    return DATA / "proposals" / f"{etapa}.entradas.json"


def guardar_entradas(etapa: str, items: list[tuple[str, dict]]) -> None:
    """Guarda, sin el contexto (el pack, que ya está en data/packs), la entrada de cada
    elemento revisado: es el «antes» de la traza."""
    path = entradas_path(etapa)
    hay = json.loads(path.read_text()) if path.exists() else {}
    for i, x in items:
        hay[i] = {k: v for k, v in x.items() if k != llm.CONTEXTO}
    path.write_text(json.dumps(hay, ensure_ascii=False, indent=1, sort_keys=True) + "\n")
    _ENTRADAS.pop(etapa, None)


def escribir_vista() -> None:
    banco.actual().proposal("revision", ".md").write_text(render())
