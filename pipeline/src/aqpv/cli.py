"""Punto de entrada: ``uv run aqpv <etapa> <fuente>``."""

from __future__ import annotations

import argparse
import sys

from aqpv.http import Http
from aqpv.paths import TESTS
from aqpv.raw import RawStore


def cmd_fetch(args: argparse.Namespace) -> int:
    from aqpv.sources import congreso

    if args.source == "iniciativas":
        return fetch_iniciativas(args)
    if args.source == "programas":
        return fetch_programas()
    if args.source == "corrientes":
        return fetch_corrientes()
    http = Http()
    try:
        with RawStore("congreso") as store:
            print("Diputados:")
            for key, new in congreso.fetch_diputados(store, http).items():
                print(f"  {key}: {'captura nueva' if new else 'sin cambios'}")
            print(f"Votaciones (legislatura {args.leg}):")
            s = congreso.fetch_votaciones(store, http, leg=args.leg)
            print(
                f"{s['dias']} días, {s['votaciones']} votaciones; "
                f"descargadas ahora: {s['votaciones_nuevas']} votaciones, {s['dias_nuevos']} días."
            )
    finally:
        http.close()
    return 0


def fetch_programas() -> int:
    from aqpv.sources import programas

    http = Http(min_interval=1.0)
    try:
        with RawStore("programas") as store:
            for k, estado in programas.fetch(store, http).items():
                print(f"  {k}: {estado}")
    finally:
        http.close()
    return 0


def fetch_corrientes() -> int:
    from aqpv.sources import corrientes

    http = Http(min_interval=1.0)
    try:
        with RawStore("corrientes") as store:
            estados = corrientes.fetch(store, http)
    finally:
        http.close()
    for k, estado in estados.items():
        print(f"  {k}: {estado}")
    return 1 if any(e.startswith("error") for e in estados.values()) else 0


def fetch_iniciativas(args: argparse.Namespace) -> int:
    from aqpv.sources import congreso, iniciativas

    leg = congreso._ROMAN[args.leg]
    http = Http()
    try:
        with RawStore("congreso") as store:
            print(f"Listados de iniciativas (legislatura {args.leg}):")
            xs = iniciativas.fetch_listados(store, http, leg, args.leg)
            ids = sorted({x["id_iniciativa"] for x in xs})
            print(f"{len(ids)} iniciativas. Fichas y boletines:")
            s = iniciativas.fetch_fichas_y_boletines(store, http, leg, args.leg, ids)
            print(
                f"{s['fichas']} fichas ({s['fichas_nuevas']} nuevas), "
                f"{s['boletines']} boletines ({s['boletines_nuevos']} nuevos)."
            )
    finally:
        http.close()
    return 0


def cmd_clean(args: argparse.Namespace) -> int:
    from aqpv.clean import congreso, corrientes, iniciativas, programas

    runs = {"congreso": congreso.run, "iniciativas": iniciativas.run, "programas": programas.run,
            "corrientes": corrientes.run}  # fmt: skip
    return runs[args.source]()


def cmd_status(args: argparse.Namespace) -> int:
    from aqpv.paths import RAW

    for manifest in sorted(RAW.glob("*/manifest.jsonl")):
        store = RawStore(manifest.parent.name)
        keys = store.keys()
        missing = [k for k in keys if not store.is_present(k)]
        print(f"{manifest.parent.name}: {len(keys)} recursos, {len(missing)} sin fichero en disco")
    return 0


def cmd_llm(args: argparse.Namespace) -> int:
    from aqpv.stages import (
        corrientes,
        efectos,
        entradillas,
        mejora,
        posiciones,
        preguntas,
        puntos_iniciativas,
        revision,
        temas_votaciones,
    )

    stages = {
        "temas-votaciones": temas_votaciones.run,
        "puntos-iniciativas": puntos_iniciativas.run,
        "preguntas": preguntas.run,
        "mejorar-preguntas": mejora.run,
        "efectos": efectos.run,
        "posiciones-programas": posiciones.run,
        "efectos-corrientes": corrientes.run,
        "revision-preguntas": lambda model, limit, jobs, _: (
            1 if revision.revisar_preguntas(model, limit, jobs) else 0
        ),
        "entradillas-temas": entradillas.run,
    }
    batch = args.batch_size or {
        "temas-votaciones": 20,
        "puntos-iniciativas": 3,
        "mejorar-preguntas": 10,
        "posiciones-programas": posiciones.TEMAS_POR_LLAMADA,
        "efectos-corrientes": corrientes.PREGUNTAS_POR_LLAMADA,
        "entradillas-temas": entradillas.TEMAS_POR_LLAMADA,
    }.get(args.stage, 1)
    from aqpv import llm

    # Las etapas compuestas eligen el modelo de cada subetapa en modelos.toml.
    compuestas = {"mejorar-preguntas", "efectos", "efectos-corrientes", "revision-preguntas"}
    model = args.model if args.stage in compuestas else llm.modelo(args.stage, args.model)
    # preguntas genera con su modelo y mejora con los de modelos.toml.
    return stages[args.stage](model, args.limit, args.jobs, batch)


def cmd_adopt(args: argparse.Namespace) -> int:
    from aqpv.stages import preguntas

    if args.efectos:
        from aqpv.stages import efectos

        return efectos.adopt()
    if args.efectos_corrientes:
        from aqpv.stages import corrientes

        return corrientes.adopt()
    if args.entradillas:
        from aqpv.stages import entradillas

        return entradillas.adopt()
    if args.seleccion:
        return preguntas.adopt_seleccion()
    if not args.id:
        print("Indica un id o --seleccion.", file=sys.stderr)
        return 2
    return preguntas.adopt(args.id)


def cmd_select(args: argparse.Namespace) -> int:
    from aqpv import select

    return select.run()


def cmd_packs(args: argparse.Namespace) -> int:
    from aqpv import packs

    return packs.run(args.kind)


def cmd_raw(args: argparse.Namespace) -> int:
    from pathlib import Path

    from aqpv import archivo

    if args.accion == "pack":
        return archivo.pack(Path(args.fichero).resolve())
    return archivo.unpack(Path(args.fichero).resolve())


def cmd_runs(args: argparse.Namespace) -> int:
    from aqpv import llm

    rs = llm.ejecuciones()[-args.n :]
    if not rs:
        print("Aún no hay ejecuciones registradas (data/runs/llm.jsonl).")
        return 0
    print(f"{'inicio':19}  {'etapa':22} {'modelo':7} {'hechos':>9} {'fallos':>6} "
          f"{'entregas':>8} {'min':>5} {'coste':>7}")  # fmt: skip
    for r in rs:
        hechos = f"{r['hechos']}/{r['pendientes']}"
        print(f"{r['inicio'][:19]}  {r['etapa'][:22]:22} {r['modelo'][:7]:7} {hechos:>9} "
              f"{r['lotes_fallidos']:>6} {r['uso'].get('entregas', 0):>8} "
              f"{r['segundos'] / 60:>5.1f} {r['coste_usd']:>7.2f}")  # fmt: skip
        for e in r["errores"][:2]:
            print(f"    ! {e[:150]}")
    print(f"Total: ${sum(r['coste_usd'] for r in rs):.2f} en {len(rs)} ejecuciones")
    return 0


def cmd_pipeline(args: argparse.Namespace) -> int:
    from aqpv import pipeline

    return pipeline.run(descargar=not args.sin_descargas, tests=args.test)


def cmd_release(args: argparse.Namespace) -> int:
    from aqpv import release

    return release.run(args.version, args.test)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="aqpv", description=__doc__)
    sub = p.add_subparsers(dest="cmd", required=True)

    f = sub.add_parser("fetch", help="descarga a data/raw (idempotente)")
    f.add_argument("source", choices=["congreso", "iniciativas", "programas", "corrientes"])
    f.add_argument("--leg", default="XV", help="legislatura en romanos (por defecto XV)")
    f.set_defaults(func=cmd_fetch)

    c = sub.add_parser("clean", help="data/raw -> data/clean (determinista)")
    c.add_argument("source", choices=["congreso", "iniciativas", "programas", "corrientes"])
    c.set_defaults(func=cmd_clean)

    k = sub.add_parser("packs", help="contexto para el LLM -> data/packs (determinista)")
    k.add_argument("kind", choices=["preguntas", "programas"])
    k.set_defaults(func=cmd_packs)

    m = sub.add_parser("llm", help="etapas con claude -p -> data/proposals (con caché)")
    m.add_argument(
        "stage",
        choices=[
            "temas-votaciones",
            "puntos-iniciativas",
            "preguntas",
            "mejorar-preguntas",
            "efectos",
            "posiciones-programas",
            "efectos-corrientes",
            "revision-preguntas",
            "entradillas-temas",
        ],
    )
    m.add_argument("--model", help="sustituye al de pipeline/modelos.toml en esta ejecución")
    m.add_argument("--test", choices=TESTS, default="votaciones",
                   help="banco de preguntas (preguntas, mejorar-preguntas, efectos)")  # fmt: skip
    m.add_argument("--limit", type=int, help="como mucho N elementos (para probar)")
    m.add_argument("--jobs", type=int, default=4, help="llamadas en paralelo")
    m.add_argument("--batch-size", type=int, help="elementos por llamada (según la etapa)")
    m.set_defaults(func=cmd_llm)

    pi = sub.add_parser("pipeline", help="todo el flujo, sin supervisión (idempotente)")
    pi.add_argument("--sin-descargas", action="store_true",
                    help="no vuelve a mirar las fuentes (fetch); lo demás, igual")  # fmt: skip
    pi.add_argument("--test", action="append", choices=TESTS,
                    help="solo este test (repetible); por defecto, todos")  # fmt: skip
    pi.set_defaults(func=cmd_pipeline)

    r = sub.add_parser("release", help="data/curated -> public/data/quiz-<test>.json")
    r.add_argument("--version", help="congela una versión en data/release/<versión>/")
    r.add_argument("--test", action="append", choices=TESTS,
                   help="solo este test (repetible); por defecto, todos con preguntas")  # fmt: skip
    r.set_defaults(func=cmd_release)

    a = sub.add_parser(
        "adopt", help="pasa una propuesta a data/curated/ (la pipeline lo hace sola)"
    )
    a.add_argument("id", nargs="?")
    a.add_argument("--test", choices=TESTS, default="votaciones")
    a.add_argument("--seleccion", action="store_true",
                   help="adopta las nuevas de la selección y fija el orden del test")  # fmt: skip
    a.add_argument("--efectos", action="store_true", help="añade los efectos propuestos")
    a.add_argument("--efectos-corrientes", action="store_true",
                   help="añade los efectos de las corrientes propuestos")  # fmt: skip
    a.add_argument("--entradillas", action="store_true",
                   help="lleva a curated las entradillas de los temas al día")  # fmt: skip
    a.set_defaults(func=cmd_adopt)

    se = sub.add_parser("select", help="selección determinista -> data/proposals/seleccion_*")
    se.add_argument("kind", choices=["preguntas"])
    se.add_argument("--test", choices=TESTS, default="votaciones")
    se.set_defaults(func=cmd_select)

    rw = sub.add_parser("raw", help="empaqueta o restaura el contenido de data/raw")
    rw.add_argument("accion", choices=["pack", "unpack"])
    rw.add_argument("fichero", help="el .tar.xz (p. ej. data/release/<versión>/raw.tar.xz)")
    rw.set_defaults(func=cmd_raw)

    ru = sub.add_parser("runs", help="últimas ejecuciones de etapas LLM: resultado y coste")
    ru.add_argument("-n", type=int, default=30, help="cuántas (por defecto 30)")
    ru.set_defaults(func=cmd_runs)

    s = sub.add_parser("status", help="qué hay en data/raw")
    s.set_defaults(func=cmd_status)

    args = p.parse_args(argv)
    if isinstance(getattr(args, "test", None), str):  # release y pipeline: lista
        from aqpv import banco

        banco.usar(args.test)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
