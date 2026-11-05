"""Etapa LLM: proponer preguntas candidatas por tema, a partir de su pack.

Entrada: data/packs/preguntas/<tema>.json (``aqpv packs preguntas``).
Salida: data/proposals/preguntas.jsonl, y para leerlo, data/proposals/preguntas.md.

**Por rondas, hasta tener N aptas repartidas por igual entre los temas.** La primera
pide MAX_POR_RONDA a cada tema, siempre igual: así su entrada no depende de las notas
y no se regenera si cambia un listón. Antes de cada ronda siguiente se puntúa lo que
hay (``mejora``) y se calcula la cuota ``c``: la menor tal que,
si cada tema no agotado llegara a ``c`` aptas, habría N en total. Los temas por debajo
de ``c`` reciben una ronda más, con las preguntas que ya tienen (``existentes``) para
que propongan asuntos distintos. Un tema se agota cuando una ronda no le da ninguna
apta nueva, o tras MAX_RONDAS. Así se cubre todo lo que se pueda de forma uniforme y,
cuando un tema se queda sin contenido, los demás compensan.

Para la cuota cuentan también las adoptadas (curated), así que no se generan preguntas
para un tema que ya tiene las suyas; pero la ENTRADA de una ronda solo depende de las
candidatas de rondas anteriores, nunca de curated: adoptar no regenera nada. El
elemento de la ronda r de un tema es ``<tema>#<r>`` (la 0, ``<tema>``); para decidir
la ronda r solo cuenta lo de rondas anteriores, así que relanzar da el mismo plan y todo
sale de la caché.

Las candidatas no entran solas en el test: ``aqpv select`` y ``aqpv adopt``.
"""

from __future__ import annotations

import csv
import io
import json
import re
import tomllib
from pathlib import Path

from aqpv import banco, llm, packs
from aqpv.paths import DATA

SLUG = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
N = 50  # preguntas del test más largo (release.NIVELES[-1])
MAX_RONDAS = 4  # rondas por tema, contando la primera
MAX_POR_RONDA = 4  # = maxItems del esquema
RONDA = "#"


def tema_de(item_id: str) -> str:
    return item_id.split(RONDA)[0]


def ronda_de(item_id: str) -> int:
    return int(item_id.split(RONDA)[1]) if RONDA in item_id else 0


def review() -> Path:
    return banco.actual().proposal("preguntas", ".md")


def contenido(q: dict) -> dict:
    """Lo que el visitante ve de una pregunta: lo que se codifica y lo que se revisa."""
    return {
        "texto": q["texto"],
        "contexto": q.get("contexto", ""),
        "respuestas": [{"id": r["id"], "texto": r["texto"]} for r in q["respuestas"]],
    }


def version(q: dict) -> str:
    """Hash corto de ``contenido``: en efectos.csv dice para qué versión de la pregunta se
    codificó cada casilla. Si la pregunta cambia, sus casillas se recodifican."""
    return llm.sha(contenido(q))[:8]


def adoptadas() -> list[dict]:
    """Las preguntas de curated/tests/<test>/preguntas/."""
    d = banco.actual().dir / "preguntas"
    return [tomllib.loads(p.read_text()) for p in sorted(d.glob("*.toml"))]


def validate(entrada: dict, salida: dict) -> str | None:
    errores = []
    b = banco.actual()
    ids_pack = {v[b.id_evidencia] for v in entrada[b.evidencias]}
    vistos = set()
    for q in salida["preguntas"]:
        qid = q["id"]
        prefijo = entrada["tema"] + "-"  # el id del tema puede llevar guion bajo
        if not qid.startswith(prefijo) or not SLUG.match(qid.removeprefix(prefijo)):
            errores.append(f"id {qid!r} no es <tema>-<slug>")
        if qid in vistos or qid in entrada.get("ids_ocupados", []):
            errores.append(f"id repetido {qid!r}")
        vistos.add(qid)
        rids = [r["id"] for r in q["respuestas"]]
        if len(set(rids)) != len(rids) or not all(SLUG.match(r) for r in rids):
            errores.append(f"{qid}: ids de respuesta repetidos o no slug: {rids}")
        if fuera := sorted(set(q[b.evidencias]) - ids_pack):
            errores.append(f"{qid}: {b.evidencias} que no están en el pack: {fuera}")
    return "; ".join(errores) or None


def cuota(aptas: dict[str, int], agotados: set[str], n: int | None = None) -> int | None:
    """La menor c tal que, si cada tema no agotado llegara a c aptas, habría n (N) en
    total. None si ni así se llega (todos agotados)."""
    n = N if n is None else n
    abiertos = [t for t in aptas if t not in agotados]
    fijas = sum(aptas[t] for t in agotados)
    if fijas + sum(aptas[t] for t in abiertos) >= n:
        return 0
    if not abiertos:
        return None
    c = 0
    while fijas + sum(max(aptas[t], c) for t in abiertos) < n:
        c += 1
    return c


def plan(ronda: int, estados: dict[str, dict], temas: list[str]) -> dict[str, int]:
    """tema -> cuántas preguntas pedirle en esta ronda. Solo cuenta lo de rondas
    anteriores (y las adoptadas): el plan de una ronda no cambia al relanzar."""
    if ronda == 0:
        return {t: MAX_POR_RONDA for t in temas}
    previas = {
        q: e for q, e in estados.items() if e["adoptada"] or ronda_de(e["registro"]["id"]) < ronda
    }
    from aqpv.stages.mejora import aprobada

    aptas = {t: 0 for t in temas}
    de_la_anterior = {t: 0 for t in temas}
    for e in previas.values():
        if aprobada(e):
            aptas[e["tema"]] += 1
            if not e["adoptada"] and ronda_de(e["registro"]["id"]) == ronda - 1:
                de_la_anterior[e["tema"]] += 1
    hechas = {e["registro"]["id"] for e in previas.values() if not e["adoptada"]}
    anterior = f"{RONDA}{ronda - 1}" if ronda > 1 else ""
    agotados = {
        t
        for t in temas
        if ronda >= MAX_RONDAS or (ronda > 0 and t + anterior in hechas and not de_la_anterior[t])
    }
    c = cuota(aptas, agotados)
    if not c:
        return {}
    return {
        t: min(MAX_POR_RONDA, c - aptas[t] + 1)  # una de margen: no todas aprobarán
        for t in temas
        if t not in agotados and aptas[t] < c
    }


def items(
    ronda: int, cuantas: dict[str, int], saturados: list[str] | None = None
) -> list[tuple[str, dict]]:
    pks = packs.load(banco.actual().pack)
    originales = list(candidatas().values())
    out = []
    for t, k in sorted(cuantas.items()):
        # Lo que ya hay sobre el tema: las candidatas originales de rondas previas. Ni sus
        # reformulaciones ni las adoptadas: así la entrada no cambia al mejorar o adoptar
        # (si cambiara, se regeneraría la ronda entera).
        previas = [
            q for q, r in originales
            if tema_de(r["id"]) == t and ronda_de(r["id"]) < ronda
        ]  # fmt: skip
        existentes = []
        for q in sorted(previas, key=lambda q: q["id"]):
            existentes.append(
                {
                    "id": q["id"],
                    "texto": q["texto"],
                    "respuestas": [r["texto"] for r in q["respuestas"]],
                }
            )
        item_id = t if ronda == 0 else f"{t}{RONDA}{ronda}"
        out.append(
            (
                item_id,
                {
                    **pks[t],
                    "cuantas": k,
                    "existentes": existentes,
                    "ids_ocupados": sorted(x["id"] for x in existentes),
                    **({"asuntos_muy_cubiertos": saturados} if saturados else {}),
                },
            )
        )
    return out


def candidatas() -> dict[str, tuple[dict, dict]]:
    """id de pregunta -> (pregunta, registro de proposals)."""
    out = {}
    for r in llm.Proposals(banco.actual().etapa("preguntas")).records.values():
        for q in r["output"]["preguntas"]:
            out[q["id"]] = (q, r)
    return out


def render_review() -> str:
    b = banco.actual()
    pks = packs.load(b.pack)
    adoptadas = {p.stem for p in (b.dir / "preguntas").glob("*.toml")}
    lines = [
        "# Preguntas candidatas",
        "",
        "Generado por `aqpv llm preguntas`; no editar. Para usar una: `aqpv adopt <id>`.",
        "",
    ]
    from aqpv.stages.mejora import actuales, apta

    por_tema: dict[str, list] = {}
    for e in actuales().values():
        por_tema.setdefault(e["tema"], []).append(e)
    for tema in sorted(por_tema):
        pack = pks.get(tema, {"nombre": tema, b.evidencias: [], "partidos": []})
        evidencias = {v[b.id_evidencia]: v for v in pack[b.evidencias]}
        lines += [f"## {pack['nombre']}", ""]
        for e in sorted(por_tema[tema], key=lambda x: x["pregunta"]["id"]):
            q, r, nota = e["pregunta"], e["registro"], e["nota"]
            marca = " ✅ adoptada" if q["id"] in adoptadas else ""
            if e["ronda"]:
                marca += f" ✏️ reformulada ({e['ronda']})"
            if nota and not apta(nota):
                marca += " ❌ no apta"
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
            lines += _tabla_evidencias(b, pack, evidencias, q[b.evidencias])
            lines += ["", f"<sub>{r['model']} · prompt {r['prompt_sha']}</sub>", ""]
    return "\n".join(lines) + "\n"


def _tabla_evidencias(b: banco.Banco, pack: dict, evidencias: dict, ids: list[str]) -> list[str]:
    if b.evidencias != "votaciones":
        return [f"- `{i}` ({evidencias[i]['partido']}): {evidencias[i]['resumen']}"
                for i in ids if i in evidencias]  # fmt: skip
    partidos = pack["partidos"]
    lines = ["| Votación | Sí significa | " + " | ".join(partidos) + " |",
             "|---|---|" + "---|" * len(partidos)]  # fmt: skip
    for vid in ids:
        v = evidencias.get(vid)
        if v is None:
            continue
        cells = [{"si": "sí", "no": "no", "abstencion": "abs"}.get(v["posiciones"][p], "·")
                 for p in partidos]  # fmt: skip
        sig = v["significado_si"].replace("|", "/")
        lines.append(f"| {vid} | {sig} | " + " | ".join(cells) + " |")
    return lines


def run(model: str, limit: int | None, jobs: int, batch_size: int) -> int:
    """Rondas de generación y mejora hasta tener N aptas repartidas (ver arriba), y al
    final el agrupamiento (duplicados y asuntos)."""
    from aqpv.stages import mejora

    b = banco.actual()
    stage = llm.Stage.load(b.etapa("preguntas"), model, prompt=b.prompt("preguntas"))
    temas = [t for t, p in packs.load(b.pack).items() if p[b.evidencias]]
    fallidos = 0
    for ronda in range(MAX_RONDAS):
        fallidos += mejora.mejorar(None, limit, jobs, batch_size)
        estados = mejora.todas()
        cuantas = plan(ronda, estados, temas)
        if not cuantas:
            break
        n = sum(cuantas.values())
        print(f"Generación, ronda {ronda}: {n} preguntas en {len(cuantas)} temas")
        saturados = None
        if ronda > 0:  # los asuntos ya muy cubiertos en lo generado hasta aquí
            fallidos += mejora.agrupar(None, limit, hasta_ronda=ronda)
            saturados = mejora.saturados(ronda)
        s = llm.run(stage, items(ronda, cuantas, saturados), batch_size=1, jobs=jobs, limit=limit,
                    validate=validate)  # fmt: skip
        fallidos += s["lotes_fallidos"]
    fallidos += mejora.mejorar(None, limit, jobs, batch_size)
    fallidos += mejora.agrupar(None, limit)
    review().write_text(render_review())
    estados = mejora.todas()
    aptas = sum(mejora.aprobada(e) for e in estados.values())
    md = review().relative_to(DATA.parent)
    print(f"{aptas} aptas de {len(estados)} (adoptadas incluidas) -> {md}")
    return 1 if fallidos else 0


def _toml_str(s: str) -> str:
    return json.dumps(s, ensure_ascii=False)  # una cadena JSON es una cadena básica TOML


def seleccion_csv() -> Path:
    return banco.actual().dir / "seleccion.csv"


def leer_seleccion(path: Path | None = None) -> list[str]:
    """Los ids del test, en orden (las N primeras son el test de N)."""
    path = path or seleccion_csv()
    if not path.exists():
        return []
    with open(path, newline="") as f:
        return [r["pregunta"] for r in csv.DictReader(f)]


def adopt_seleccion() -> int:
    """Adopta la selección propuesta (data/proposals/seleccion_preguntas.json): copia
    las preguntas que aún no estén en curated y escribe el orden del test en
    curated/tests/<test>/seleccion.csv, que sí se sustituye entero: la composición del
    test es una decisión que se adopta en bloque. Las que salen del test se quedan en
    curated. Aplica además la revisión final a lo ya adoptado: reescribe las adoptadas
    que reescribió (con la decisión en un comentario) y añade a excluidas.csv las que
    excluyó."""
    path = banco.actual().proposal("seleccion_preguntas", ".json")
    if not path.exists():
        print("No hay selección: ejecuta `aqpv select preguntas`.")
        return 1
    seleccion = json.loads(path.read_text())["seleccion"]
    antes = set(leer_seleccion())
    nuevas = 0
    for qid in seleccion:
        if not (banco.actual().dir / "preguntas" / f"{qid}.toml").exists():
            if adopt(qid) != 0:
                return 1
            nuevas += 1
    aplicar_revision()
    seleccion_csv().write_text(
        "posicion,pregunta\n" + "".join(f"{i},{q}\n" for i, q in enumerate(seleccion, 1))
    )
    entran, salen = set(seleccion) - antes, antes - set(seleccion)
    print(f"{nuevas} preguntas adoptadas; el test tiene {len(seleccion)} "
          f"({len(entran)} entran, {len(salen)} salen) -> {seleccion_csv().name}")  # fmt: skip
    for q in sorted(salen):
        print(f"  sale: {q}")
    return 0


def aplicar_revision() -> None:
    """Lleva a curated lo que la revisión final decidió sobre preguntas ya adoptadas."""
    from aqpv.stages.mejora import todas

    b = banco.actual()
    excluidas = b.dir / "excluidas.csv"
    filas = []
    if excluidas.exists():
        with open(excluidas, newline="") as f:
            filas = list(csv.DictReader(f))
    ya = {r["pregunta"] for r in filas}
    for qid, e in sorted(todas().items()):
        if not e["adoptada"]:
            continue
        path = b.dir / "preguntas" / f"{qid}.toml"
        if e["reescrituras"]:
            q = {k: v for k, v in e["pregunta"].items() if k != "justificacion"}
            viejos = cabecera(path)
            escribir(path, q, e["tema"], viejos + [t for t in e["traza"] if t not in viejos])
            print(f"Reescrita por la revisión final: {path.relative_to(DATA.parent)}.")
        if e["excluida"] and qid not in ya:
            filas.append({"pregunta": qid, "motivo": f"revisión final: {e['excluida']}"})
            print(f"Excluida por la revisión final: {qid}.")
    if filas:
        buf = io.StringIO()
        w = csv.DictWriter(buf, fieldnames=["pregunta", "motivo"], lineterminator="\n")
        w.writeheader()
        w.writerows(filas)
        excluidas.write_text(buf.getvalue())


def adopt(pregunta_id: str) -> int:
    """Copia una candidata a curated/tests/<test>/preguntas/<id>.toml. Nunca
    sobrescribe. No la mete en el test: eso lo hace ``seleccion.csv``."""
    from aqpv.stages.mejora import actuales

    e = actuales().get(pregunta_id)
    if e is None:
        print(f"No hay ninguna candidata {pregunta_id!r}.")
        return 1
    b = banco.actual()
    q, r = e["pregunta"], e["registro"]
    path = b.dir / "preguntas" / f"{pregunta_id}.toml"
    if path.exists():
        print(f"{path.relative_to(DATA.parent)} ya existe: no lo sobrescribo.")
        return 1
    origen = (f"# Adoptada de data/proposals/{b.etapa('preguntas')}.jsonl ({r['model']}, "
              f"prompt {r['prompt_sha']})")  # fmt: skip
    if reformulada := e["ronda"] - e["reescrituras"]:
        origen += f" y reformulada {reformulada} vez/veces tras la revisión."
    else:
        origen += "."
    escribir(path, q, e["tema"], [origen, *e.get("traza", [])])
    review().write_text(render_review())
    print(f"Adoptada: {path.relative_to(DATA.parent)}.")
    return 0


def cabecera(path: Path) -> list[str]:
    """Los comentarios de procedencia con que empieza el TOML de una adoptada."""
    out = []
    for line in path.read_text().splitlines():
        if not line.startswith("#"):
            break
        out.append(line)
    return out


def escribir(path: Path, q: dict, tema: str, comentarios: list[str]) -> None:
    """El TOML de una pregunta adoptada, con sus comentarios de procedencia arriba (y el
    porqué, si ``q`` trae ``justificacion``)."""
    b = banco.actual()
    j = " ".join(q.get("justificacion", "").split())
    por_que = [f"# Por qué: {j}"] if j else []
    lines = [
        *comentarios,
        *por_que,
        "",
        f"id = {_toml_str(q['id'])}",
        f"tema = {_toml_str(tema)}",
        f"texto = {_toml_str(q['texto'])}",
    ]
    if q["contexto"]:
        lines.append(f"contexto = {_toml_str(q['contexto'])}")
    lines.append(f"{b.evidencias} = [{', '.join(_toml_str(v) for v in q[b.evidencias])}]")
    for a in q["respuestas"]:
        lines += [
            "",
            "[[respuestas]]",
            f"id = {_toml_str(a['id'])}",
            f"texto = {_toml_str(a['texto'])}",
        ]
    path.write_text("\n".join(lines) + "\n")
