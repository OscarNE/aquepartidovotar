"""data/raw/congreso (iniciativas y BOCG) -> data/clean/iniciativas. Determinista.

Enlaza cada votación de PNL o moción con su iniciativa:

1. Exacto: mismo tipo, mismo grupo autor y mismo título una vez quitado el prefijo
   ("Proposición no de Ley del Grupo X, ..." frente a "Proposición no de Ley ...").
2. Por similitud: mismo tipo y grupo, título con ratio >= 0.9 y sin empate.
3. ``data/curated/votacion_iniciativa.csv`` a mano: una fila con UNA votación vale
   para todas las del mismo expediente y día (los puntos de una misma iniciativa).

Requiere ``aqpv clean congreso`` antes.
"""

from __future__ import annotations

import csv
import difflib
import json
import re
from datetime import datetime

import polars as pl

from aqpv.paths import CLEAN, CURATED
from aqpv.raw import RawStore
from aqpv.sources import iniciativas as src

LEG = 15
UMBRAL = 0.9

_PREFIJO = re.compile(
    r"^(proposición no de ley|moción consecuencia de interpelación( urgente)?|"
    r"moción conscuencia de interpelación( urgente)?)\s*",
    re.I,
)
_VOTACION = re.compile(
    r"^(?:(?:proposición no de ley|moción consecuencia de interpelaci[oó]n(?: urgente)?)\s+)?"
    r"(?:del?|el)?\s*(grupo parlamentario .+?),\s*(.*)$",
    re.I | re.S,
)
_SE_VOTA = re.compile(r"\s*se vota\b.*$", re.I | re.S)


def norm(s: str) -> str:
    return " ".join(s.split()).lower().strip().rstrip(".").strip()


def titulo_sin_prefijo(titulo: str) -> str:
    return norm(_PREFIJO.sub("", " ".join(titulo.split())))


def parse_votacion(texto_expediente: str) -> tuple[str, str] | None:
    """(grupo autor, resto del título) de una votación de PNL o moción."""
    first = _SE_VOTA.sub("", texto_expediente.split("\n")[0])
    m = _VOTACION.match(first)
    return (m.group(1).lower(), norm(m.group(2))) if m else None


# Primera palabra tras "Grupo Parlamentario" -> lo que identifica al grupo en el autor
# de la iniciativa (que puede ser el grupo o una lista de diputados con su código).
_GRUPO_CLAVE = {
    "popular": ("popular", "(gp)"),
    "socialista": ("socialista", "(gs)"),
    "vox": ("vox",),
    "plurinacional": ("sumar",),
    "sumar": ("sumar",),
    "mixto": ("mixto", "(gmx)"),
    "republicano": ("republicano", "(gr)"),
    "vasco": ("vasco", "pnv"),
    "junts": ("junts",),
    "euskal": ("euskal", "bildu"),
}


def grupo_claves(grupo: str) -> tuple[str, ...]:
    """'grupo parlamentario mixto (sra. belarra)' -> ('mixto', '(gmx)')."""
    resto = re.sub(r"\(.*?\)", "", grupo.lower()).replace("grupo parlamentario", "").split()
    return _GRUPO_CLAVE.get(resto[0], (resto[0],)) if resto else ()


def tipo_votacion(titulo: str) -> str | None:
    if titulo.startswith("Proposiciones no de Ley"):
        return "pnl"
    if titulo.startswith("Mociones consecuencia"):
        return "mocion"
    return None


def load_iniciativas(store: RawStore) -> pl.DataFrame:
    rows = {}
    for key in store.keys():
        if key.startswith(f"iniciativas/leg{LEG}/listado/"):
            for x in json.loads(store.read(key))["lista_iniciativas"].values():
                id_ = x["id_iniciativa"]
                rows[id_] = {
                    "iniciativa": id_,
                    "tipo": src.TIPOS[id_.split("/")[0]],
                    "titulo": " ".join(x["titulo"].split()),
                    "autor": re.sub(r"\s*<br\s*/?>\s*", " | ", x.get("autor", "")),
                    "presentada": datetime.strptime(x["fecha_presentado"], "%d/%m/%Y").date()
                    if x.get("fecha_presentado")
                    else None,
                    "resultado": x.get("resultado_tram"),
                }
    return pl.DataFrame(list(rows.values()), infer_schema_length=None).sort("iniciativa")


class Enlazador:
    def __init__(self, iniciativas: pl.DataFrame):
        self.por_titulo: dict[tuple[str, str], list[dict]] = {}
        for r in iniciativas.iter_rows(named=True):
            k = (r["tipo"], titulo_sin_prefijo(r["titulo"]))
            self.por_titulo.setdefault(k, []).append(r)

    def enlazar(self, tipo: str, texto_expediente: str) -> tuple[str | None, str, float]:
        parsed = parse_votacion(texto_expediente)
        if parsed is None:
            return None, "sin_analizar", 0.0
        grupo, resto = parsed

        claves = grupo_claves(grupo)

        def del_grupo(cands):
            return [c for c in cands if any(k in c["autor"].lower() for k in claves)]

        exactos = del_grupo(self.por_titulo.get((tipo, resto), []))
        if len(exactos) == 1:
            return exactos[0]["iniciativa"], "exacto", 1.0
        scored = sorted(
            (
                (difflib.SequenceMatcher(None, t, resto).ratio(), c["iniciativa"])
                for (tp, t), cands in self.por_titulo.items()
                if tp == tipo
                for c in del_grupo(cands)
            ),
            reverse=True,
        )
        if scored and scored[0][0] >= UMBRAL and (len(scored) == 1 or scored[1][0] < scored[0][0]):
            return scored[0][1], "similitud", round(scored[0][0], 3)
        return None, "sin_enlace", round(scored[0][0], 3) if scored else 0.0


def load_manual(path=CURATED / "votacion_iniciativa.csv") -> dict[str, str]:
    with open(path, newline="") as f:
        return {r["votacion"]: r["iniciativa"] for r in csv.DictReader(f)}


def enlazar_votaciones(votaciones: pl.DataFrame, enl: Enlazador, manual: dict[str, str]):
    rows = []
    cache: dict[tuple[str, str], tuple] = {}
    for r in votaciones.iter_rows(named=True):
        tipo = tipo_votacion(r["titulo"])
        if tipo is None:
            continue
        k = (tipo, r["texto_expediente"])
        if k not in cache:
            cache[k] = enl.enlazar(tipo, r["texto_expediente"])
        ini, metodo, ratio = cache[k]
        grupo = (r["fecha"], r["texto_expediente"].split("\n")[0])
        rows.append({"votacion": r["votacion"], "_grupo": grupo, "iniciativa": ini,
                     "metodo": metodo, "ratio": ratio})  # fmt: skip
    # Una corrección manual vale para todos los puntos del mismo expediente y día.
    manual_por_grupo = {
        row["_grupo"]: manual[row["votacion"]] for row in rows if row["votacion"] in manual
    }
    for row in rows:
        if row["_grupo"] in manual_por_grupo:
            row.update(iniciativa=manual_por_grupo[row["_grupo"]], metodo="manual", ratio=1.0)
        del row["_grupo"]
    return pl.DataFrame(rows, infer_schema_length=None).sort("votacion")


def textos(store: RawStore, ids: list[str]) -> tuple[pl.DataFrame, pl.DataFrame]:
    """(textos de cada iniciativa y la URL de su ficha, boletines usados con su texto
    entero y su PDF).

    El texto de una iniciativa son sus bloques de cada boletín, cada uno precedido por
    ``[BOCG-…]`` y con las marcas ``[Página N]``: con eso una cita se sitúa en su página
    del PDF (``aqpv.citas``)."""
    boletines: dict[str, dict] = {}
    rows = []
    for id_ in ids:
        key = src.ficha_key(LEG, id_)
        if not store.is_present(key):
            continue
        partes, usados = [], []
        for bocg in src.parse_bocg_links(store.read(key).decode()):
            bkey = src.bocg_key(bocg)
            if not store.is_present(bkey):
                continue
            if bocg not in boletines:
                html = store.read(bkey).decode()
                boletines[bocg] = {
                    "bocg": bocg,
                    "pdf": src.pdf_boletin(html, bocg),
                    "lineas": src.texto_boletin(html),
                }
            for s in src.secciones(boletines[bocg]["lineas"], id_):
                partes.append(f"[{bocg}]\n{s}")
                usados.append(bocg)
        rows.append({"iniciativa": id_, "ficha": store.latest(key).url,
                     "boletines": sorted(set(usados)), "texto": "\n\n".join(partes)})  # fmt: skip
    tx = pl.DataFrame(rows, schema={"iniciativa": pl.String, "ficha": pl.String,
                                    "boletines": pl.List(pl.String), "texto": pl.String}
                      ).sort("iniciativa")  # fmt: skip
    bs = pl.DataFrame(
        [
            {"bocg": b["bocg"], "pdf": b["pdf"], "texto": "\n".join(b["lineas"])}
            for b in boletines.values()
        ],  # fmt: skip
        schema={"bocg": pl.String, "pdf": pl.String, "texto": pl.String},
    ).sort("bocg")
    return tx, bs


def run() -> int:
    vpath = CLEAN / "congreso" / "votaciones.parquet"
    if not vpath.exists():
        print("Falta data/clean/congreso: ejecuta antes `aqpv clean congreso`.")
        return 1
    store = RawStore("congreso")
    inis = load_iniciativas(store)
    enlaces = enlazar_votaciones(pl.read_parquet(vpath), Enlazador(inis), load_manual())
    ids = sorted(set(enlaces["iniciativa"].drop_nulls()))
    tx, bs = textos(store, ids)
    out = CLEAN / "iniciativas"
    out.mkdir(parents=True, exist_ok=True)
    tablas = {"iniciativas": inis, "votacion_iniciativa": enlaces, "textos": tx, "boletines": bs}
    for name, df in tablas.items():
        df.write_parquet(out / f"{name}.parquet")
        print(f"{name}: {len(df)} filas")
    print(enlaces.group_by("metodo").len().sort("metodo"))
    sin_texto = tx.filter(pl.col("texto") == "")["iniciativa"].to_list()
    faltan_fichas = sorted(set(ids) - set(tx["iniciativa"]))
    if faltan_fichas:
        print(f"{len(faltan_fichas)} iniciativas sin ficha descargada: `aqpv fetch iniciativas`.")
    if sin_texto:
        print(f"{len(sin_texto)} iniciativas sin texto en el BOCG: {', '.join(sin_texto[:10])}")
    if sin_pdf := bs.filter(pl.col("pdf").is_null())["bocg"].to_list():
        print(f"{len(sin_pdf)} boletines sin enlace a su PDF: {', '.join(sin_pdf[:10])}")
    sin = enlaces.filter(pl.col("iniciativa").is_null())
    if len(sin):
        v = pl.read_parquet(vpath).select("votacion", "texto_expediente")
        first = (
            sin.join(v, on="votacion").group_by("texto_expediente").agg(pl.col("votacion").min())
        )
        print("Votaciones sin iniciativa (añadir una a data/curated/votacion_iniciativa.csv):")
        for texto, vid in first.sort("votacion").iter_rows():
            print(f"  {vid}: {texto.splitlines()[0][:110]}")
    return 0
