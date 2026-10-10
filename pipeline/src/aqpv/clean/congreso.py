"""data/raw/congreso -> data/clean/congreso. Determinista: misma entrada, misma salida.

El Congreso da el voto por GRUPO parlamentario, no por partido. La regla para
asignar el voto de un diputado a un partido:

1. Su formación electoral (dataset de diputados) da el partido, vía
   ``data/curated/partidos.csv``.
2. Solo si vota desde el grupo natural de ese partido. Un diputado de SUMAR o del
   PSOE que vota desde el Grupo Mixto se ha separado (Podemos, Compromís, Ábalos…)
   y su voto no es la posición de la formación por la que se presentó.
3. ``data/curated/afiliacion.csv`` lo corrige a mano, con fuente, por fechas.

Lo que queda sin asignar se lista al final: es trabajo de revisión, no un error.
"""

from __future__ import annotations

import csv
import json
from dataclasses import dataclass
from datetime import date, datetime

import polars as pl

from aqpv.paths import CLEAN, CURATED
from aqpv.raw import RawStore

# Nombre del grupo en el dataset de diputados -> código en las votaciones.
GRUPOS = {
    "Grupo Parlamentario Popular en el Congreso": "GP",
    "Grupo Parlamentario Socialista": "GS",
    "Grupo Parlamentario VOX": "GVOX",
    "Grupo Parlamentario Plurinacional SUMAR": "GSUMAR",
    "Grupo Parlamentario Republicano": "GR",
    "Grupo Parlamentario Junts per Catalunya": "GJxCAT",
    "Grupo Parlamentario Euskal Herria Bildu": "GEH Bildu",
    "Grupo Parlamentario Vasco (EAJ-PNV)": "GV (EAJ-PNV)",
    "Grupo Parlamentario Mixto": "GMx",
}

VOTOS = {"Sí": "si", "No": "no", "Abstención": "abstencion", "No vota": "no_vota"}


@dataclass(frozen=True)
class Partido:
    partido: str
    nombre: str
    formaciones: tuple[str, ...]
    grupo: str


@dataclass(frozen=True)
class Afiliacion:
    diputado: str
    partido: str
    desde: date | None
    hasta: date | None


def _fecha(s: str | None) -> date | None:
    s = (s or "").strip()
    if not s:
        return None
    for fmt in ("%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            pass
    raise ValueError(f"fecha no reconocida: {s!r}")


def load_partidos(path=CURATED / "partidos.csv") -> list[Partido]:
    with open(path, newline="") as f:
        return [
            Partido(
                r["partido"],
                r["nombre"],
                tuple(x for x in r["formaciones"].split("|") if x),
                r["grupo"],
            )
            for r in csv.DictReader(f)
        ]


def load_alias(path=CURATED / "alias_diputados.csv") -> dict[str, str]:
    """Nombre en las votaciones -> nombre en el dataset de diputados, cuando difieren."""
    with open(path, newline="") as f:
        return {r["nombre_votaciones"]: r["nombre_diputados"] for r in csv.DictReader(f)}


def load_afiliacion(path=CURATED / "afiliacion.csv") -> list[Afiliacion]:
    with open(path, newline="") as f:
        return [
            Afiliacion(r["diputado"], r["partido"], _fecha(r["desde"]), _fecha(r["hasta"]))
            for r in csv.DictReader(f)
        ]


class Asignador:
    def __init__(self, partidos: list[Partido], afiliacion: list[Afiliacion]):
        self.por_formacion = {f: p for p in partidos for f in p.formaciones}
        self.afiliacion = afiliacion

    def partido(self, diputado: str, formacion: str | None, grupo: str, fecha: date) -> str | None:
        for a in self.afiliacion:
            if (
                a.diputado == diputado
                and (a.desde is None or a.desde <= fecha)
                and (a.hasta is None or fecha <= a.hasta)
            ):
                return a.partido
        p = self.por_formacion.get(formacion or "")
        if p is not None and p.grupo == grupo:
            return p.partido
        return None


def load_diputados(store: RawStore) -> pl.DataFrame:
    rows = []
    for key, estado in (("diputados/activos", "activo"), ("diputados/baja", "baja")):
        for r in json.loads(store.read(key)):
            rows.append(
                {
                    "diputado": r["NOMBRE"],
                    "circunscripcion": r.get("CIRCUNSCRIPCION"),
                    "formacion": r.get("FORMACIONELECTORAL"),
                    "grupo": GRUPOS.get(grupo := r.get("GRUPOPARLAMENTARIO", ""), grupo),
                    "alta": _fecha(r.get("FECHAALTA")),
                    "baja": _fecha(r.get("FECHABAJA")),
                    "alta_grupo": _fecha(r.get("FECHAALTAENGRUPOPARLAMENTARIO")),
                    "baja_grupo": _fecha(r.get("FECHABAJAENGRUPOPARLAMENTARIO")),
                    "estado": estado,
                }
            )
    return pl.DataFrame(rows, infer_schema_length=None).unique().sort("diputado", "alta_grupo")


def votacion_id(key: str) -> str:
    # votaciones/leg15/s002/20230919/v001 -> leg15-s002-20230919-v001
    return key.removeprefix("votaciones/").replace("/", "-")


def build(
    store: RawStore, asignador: Asignador, alias: dict[str, str] | None = None
) -> dict[str, pl.DataFrame]:
    alias = alias or {}
    diputados = load_diputados(store)
    formacion = {}
    for d, f in diputados.select("diputado", "formacion").unique().iter_rows():
        if formacion.setdefault(d, f) != f:
            raise ValueError(f"{d} tiene dos formaciones electorales: {formacion[d]!r} y {f!r}")

    votaciones, votos = [], []
    for key in store.keys():
        if not key.startswith("votaciones/") or "/dias/" in key:
            continue
        snap = store.latest(key)
        doc = json.loads(store.read(key))
        info, tot = doc["informacion"], doc.get("totales") or {}
        vid = votacion_id(key)
        fecha = _fecha(info["fecha"])
        votaciones.append(
            {
                "votacion": vid,
                "sesion": info["sesion"],
                "numero": info["numeroVotacion"],
                "fecha": fecha,
                "titulo": info.get("titulo") or "",
                "texto_expediente": info.get("textoExpediente") or "",
                "titulo_subgrupo": info.get("tituloSubGrupo") or "",
                "texto_subgrupo": info.get("textoSubGrupo") or "",
                "asentimiento": tot.get("asentimiento") == "Sí",
                "presentes": tot.get("presentes"),
                "a_favor": tot.get("afavor"),
                "en_contra": tot.get("enContra"),
                "abstenciones": tot.get("abstenciones"),
                "no_votan": tot.get("noVotan"),
                "url": snap.url,
                "sha256": snap.sha256,
            }
        )
        for v in doc.get("votaciones") or []:
            nombre, grupo = alias.get(v["diputado"], v["diputado"]), v["grupo"]
            votos.append(
                {
                    "votacion": vid,
                    "fecha": fecha,
                    "diputado": nombre,
                    "grupo": grupo,
                    "voto": VOTOS.get(v["voto"], v["voto"] or None),
                    "formacion": formacion.get(nombre),
                    "partido": asignador.partido(nombre, formacion.get(nombre), grupo, fecha),
                }
            )

    votaciones_df = pl.DataFrame(votaciones, infer_schema_length=None).sort("votacion")
    votos_df = pl.DataFrame(votos, infer_schema_length=None).sort("votacion", "diputado")
    return {
        "diputados": diputados,
        "votaciones": votaciones_df,
        "votos": votos_df,
        "votos_partido": aggregate(votos_df),
    }


def aggregate(votos: pl.DataFrame) -> pl.DataFrame:
    """Recuento por (votación, partido) y posición mayoritaria entre los votos emitidos."""
    counts = (
        votos.filter(pl.col("partido").is_not_null())
        .group_by("votacion", "partido")
        .agg(
            [(pl.col("voto") == v).sum().alias(v) for v in VOTOS.values()]
            + [pl.len().alias("diputados")]
        )
    )
    emitidos = pl.col("si") + pl.col("no") + pl.col("abstencion")
    mayor = pl.max_horizontal("si", "no", "abstencion")
    return counts.with_columns(
        pl.when(emitidos == 0)
        .then(None)
        # Empate entre opciones: no hay posición de partido, se deja nula.
        .when(
            (pl.col("si") == mayor).cast(pl.Int8)
            + (pl.col("no") == mayor).cast(pl.Int8)
            + (pl.col("abstencion") == mayor).cast(pl.Int8)
            > 1
        )
        .then(None)
        .when(pl.col("si") == mayor)
        .then(pl.lit("si"))
        .when(pl.col("no") == mayor)
        .then(pl.lit("no"))
        .otherwise(pl.lit("abstencion"))
        .alias("posicion"),
        pl.when(emitidos == 0).then(None).otherwise(mayor / emitidos).alias("cohesion"),
    ).sort("votacion", "partido")


def report(tables: dict[str, pl.DataFrame]) -> list[str]:
    votos = tables["votos"]
    lines = []
    sin_formacion = votos.filter(pl.col("formacion").is_null())["diputado"].unique().sort()
    if len(sin_formacion):
        lines.append(
            f"{len(sin_formacion)} nombres de las votaciones no aparecen en el dataset de "
            f"diputados (añadir a data/curated/alias_diputados.csv): "
            f"{', '.join(sin_formacion.to_list()[:10])}"
        )
    sin_partido = (
        votos.filter(pl.col("partido").is_null() & pl.col("formacion").is_not_null())
        .group_by("diputado", "formacion", "grupo")
        .agg(pl.col("fecha").min().alias("desde"), pl.col("fecha").max().alias("hasta"))
        .sort("diputado", "desde")
    )
    if len(sin_partido):
        lines.append(
            "Votos sin partido asignado (votan fuera del grupo de su formación; "
            "añadir a data/curated/afiliacion.csv con fuente si procede):"
        )
        for d, f, g, desde, hasta in sin_partido.iter_rows():
            lines.append(f"  {d} ({f}, vota desde {g}): {desde} – {hasta}")
    return lines


def run() -> int:
    store = RawStore("congreso")
    missing = [k for k in store.keys() if not store.is_present(k)]
    if missing:
        print(f"Faltan {len(missing)} ficheros de raw en disco: ejecuta `aqpv fetch congreso`.")
        return 1
    tables = build(store, Asignador(load_partidos(), load_afiliacion()), load_alias())
    out = CLEAN / "congreso"
    out.mkdir(parents=True, exist_ok=True)
    for name, df in tables.items():
        df.write_parquet(out / f"{name}.parquet")
        print(f"{name}: {len(df)} filas -> {(out / f'{name}.parquet').relative_to(CLEAN.parent)}")
    for line in report(tables):
        print(line)
    return 0
