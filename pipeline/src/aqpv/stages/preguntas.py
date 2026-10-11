"""Etapa LLM: proponer preguntas candidatas por tema, a partir de su pack.

Entrada: data/packs/preguntas/<tema>.json (``aqpv packs preguntas``).
Salida: data/proposals/preguntas.jsonl, y para leerlo, data/proposals/preguntas.md.

Las candidatas no entran solas en el test: ``aqpv adopt <id>`` copia una a
data/curated/preguntas/, y a partir de ahí la edita una persona.
"""

from __future__ import annotations

import json
import re

from aqpv import llm, packs
from aqpv.paths import CURATED, DATA

SLUG = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
REVIEW = DATA / "proposals" / "preguntas.md"


def validate(entrada: dict, salida: dict) -> str | None:
    errores = []
    ids_pack = {v["votacion"] for v in entrada["votaciones"]}
    vistos = set()
    for q in salida["preguntas"]:
        qid = q["id"]
        prefijo = entrada["tema"] + "-"  # el id del tema puede llevar guion bajo
        if not qid.startswith(prefijo) or not SLUG.match(qid.removeprefix(prefijo)):
            errores.append(f"id {qid!r} no es <tema>-<slug>")
        if qid in vistos:
            errores.append(f"id repetido {qid!r}")
        vistos.add(qid)
        rids = [r["id"] for r in q["respuestas"]]
        if len(set(rids)) != len(rids) or not all(SLUG.match(r) for r in rids):
            errores.append(f"{qid}: ids de respuesta repetidos o no slug: {rids}")
        if fuera := sorted(set(q["votaciones"]) - ids_pack):
            errores.append(f"{qid}: votaciones que no están en el pack: {fuera}")
    return "; ".join(errores) or None


def items() -> list[tuple[str, dict]]:
    return [(t, p) for t, p in packs.load("preguntas").items() if p["votaciones"]]


def candidatas() -> dict[str, tuple[dict, dict]]:
    """id de pregunta -> (pregunta, registro de proposals)."""
    out = {}
    for r in llm.Proposals("preguntas").records.values():
        for q in r["output"]["preguntas"]:
            out[q["id"]] = (q, r)
    return out


def render_review() -> str:
    pks = packs.load("preguntas")
    adoptadas = {p.stem for p in (CURATED / "preguntas").glob("*.toml")}
    lines = [
        "# Preguntas candidatas",
        "",
        "Generado por `aqpv llm preguntas`; no editar. Para usar una: `aqpv adopt <id>`.",
        "",
    ]
    from aqpv.stages.mejora import actuales, suspendida

    por_tema: dict[str, list] = {}
    for e in actuales().values():
        por_tema.setdefault(e["tema"], []).append(e)
    for tema in sorted(por_tema):
        pack = pks.get(tema, {"nombre": tema, "votaciones": [], "partidos": []})
        votos = {v["votacion"]: v for v in pack["votaciones"]}
        lines += [f"## {pack['nombre']}", ""]
        for e in sorted(por_tema[tema], key=lambda x: x["pregunta"]["id"]):
            q, r, nota = e["pregunta"], e["registro"], e["nota"]
            marca = " ✅ adoptada" if q["id"] in adoptadas else ""
            if e["ronda"]:
                marca += f" ✏️ reformulada ({e['ronda']})"
            if nota and suspendida(nota):
                marca += " ❌ suspendida"
            lines += [f"### `{q['id']}`{marca}", "", f"**{q['texto']}**", ""]
            if q["contexto"]:
                lines += [f"_{q['contexto']}_", ""]
            lines += [f"- `{a['id']}`: {a['texto']}" for a in q["respuestas"]] + [""]
            lines += [f"Por qué: {q['justificacion']}", ""]
            if q.get("cambios"):
                lines += [f"Cambios tras la revisión: {q['cambios']}", ""]
            if nota:
                resumen = (
                    f"Nota: claridad {nota['claridad']}, neutralidad {nota['neutralidad']}, "
                    f"relevancia {nota['relevancia']}, "
                    f"respuestas {'bien' if nota['respuestas_ok'] else 'mal'}"
                )
                if nota["problemas"]:
                    resumen += f". {nota['problemas']}"
                lines += [resumen, ""]
            else:
                lines += ["Nota: sin puntuar (`aqpv llm mejorar-preguntas`)", ""]
            partidos = pack["partidos"]
            lines += ["| Votación | Sí significa | " + " | ".join(partidos) + " |",
                      "|---|---|" + "---|" * len(partidos)]  # fmt: skip
            for vid in q["votaciones"]:
                v = votos.get(vid)
                if v is None:
                    continue
                cells = [{"si": "sí", "no": "no", "abstencion": "abs"}.get(v["posiciones"][p], "·")
                         for p in partidos]  # fmt: skip
                sig = v["significado_si"].replace("|", "/")
                lines.append(f"| {vid} | {sig} | " + " | ".join(cells) + " |")
            lines += ["", f"<sub>{r['model']} · prompt {r['prompt_sha']}</sub>", ""]
    return "\n".join(lines) + "\n"


def run(model: str, limit: int | None, jobs: int, batch_size: int) -> int:
    stage = llm.Stage.load("preguntas", model)
    stats = llm.run(stage, items(), batch_size=batch_size, jobs=jobs, limit=limit,
                    validate=validate)  # fmt: skip
    REVIEW.write_text(render_review())
    n = len(candidatas())
    print(f"{n} preguntas candidatas -> {REVIEW.relative_to(DATA.parent)}")
    print(stats)
    return 1 if stats["lotes_fallidos"] else 0


def _toml_str(s: str) -> str:
    return json.dumps(s, ensure_ascii=False)  # una cadena JSON es una cadena básica TOML


def adopt_seleccion() -> int:
    """Adopta todas las preguntas de data/proposals/seleccion_preguntas.json, con orden
    10, 20, 30… según la selección. Las que ya existan se dejan como están."""
    path = DATA / "proposals" / "seleccion_preguntas.json"
    if not path.exists():
        print("No hay selección: ejecuta `aqpv select preguntas`.")
        return 1
    seleccion = json.loads(path.read_text())["seleccion"]
    nuevas = 0
    for i, qid in enumerate(seleccion, 1):
        if (CURATED / "preguntas" / f"{qid}.toml").exists():
            print(f"  {qid}: ya adoptada, la dejo como está")
            continue
        if adopt(qid, i * 10) != 0:
            return 1
        nuevas += 1
    print(f"{nuevas} preguntas adoptadas de {len(seleccion)}.")
    return 0


def adopt(pregunta_id: str, orden: int) -> int:
    """Copia una candidata a data/curated/preguntas/<id>.toml. Nunca sobrescribe."""
    from aqpv.stages.mejora import actuales

    e = actuales().get(pregunta_id)
    if e is None:
        print(f"No hay ninguna candidata {pregunta_id!r} en data/proposals/preguntas.jsonl.")
        return 1
    q, r = e["pregunta"], e["registro"]
    path = CURATED / "preguntas" / f"{pregunta_id}.toml"
    if path.exists():
        print(f"{path.relative_to(DATA.parent)} ya existe: no lo sobrescribo.")
        return 1
    lines = [
        f"# Adoptada de data/proposals/preguntas.jsonl ({r['model']}, prompt {r['prompt_sha']})"
        + (f" y reformulada {e['ronda']} vez/veces tras la revisión." if e["ronda"] else "."),
        f"# Votaciones en que se apoyó: {', '.join(q['votaciones'])}",
        f"# Por qué: {' '.join(q['justificacion'].split())}",
        "",
        f"id = {_toml_str(q['id'])}",
        f"tema = {_toml_str(r['id'])}",
        f"orden = {orden}",
        f"texto = {_toml_str(q['texto'])}",
    ]
    if q["contexto"]:
        lines.append(f"contexto = {_toml_str(q['contexto'])}")
    for a in q["respuestas"]:
        lines += [
            "",
            "[[respuestas]]",
            f"id = {_toml_str(a['id'])}",
            f"texto = {_toml_str(a['texto'])}",
        ]
    path.write_text("\n".join(lines) + "\n")
    REVIEW.write_text(render_review())
    print(f"Adoptada: {path.relative_to(DATA.parent)}. Revísala y edítala a mano.")
    return 0
