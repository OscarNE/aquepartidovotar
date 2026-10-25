"""``aqpv pipeline``: todo el flujo, de las fuentes a public/data, sin supervisión.

Cada paso es idempotente (las descargas solo bajan lo nuevo, las etapas LLM solo mandan
lo que cambió), así que relanzar la pipeline entera cuesta solo lo nuevo. Para cada
test:

1. Generar y mejorar el banco (``preguntas``).
2. Bucle, como mucho MAX_VUELTAS:
   a. la revisión final (Opus) de las preguntas cuyos efectos ya codificados tienen
      defectos y aún no se han revisado (``revision``);
   b. puntuar las versiones nuevas y agrupar (``mejora``);
   c. la selección (``select``), que deja fuera lo excluido y lo defectuoso sin revisar;
   d. los efectos de la selección (``efectos``), con su revisión final de dudosas.
   Termina cuando ninguna pregunta de la selección tiene defectos sin revisar.
3. Adoptar: la selección (con lo que la revisión final decidió sobre lo ya adoptado) y
   los efectos.

Después las corrientes (los dos tests a la vez), las entradillas de las páginas de tema
y la release (que escribe también las páginas de tema). Un paso que falla para la
pipeline: lo que ya está hecho queda guardado y relanzar sigue desde ahí.

Lo que decide la revisión final queda en data/proposals/revision*.{jsonl,md} y en la
nota o los comentarios de lo que cambia en curated: quien audite puede ir de lo
publicado a la decisión y de ahí al prompt.
"""

from __future__ import annotations

from collections.abc import Callable

from aqpv import banco, llm
from aqpv.paths import TESTS

MAX_VUELTAS = 3
JOBS = 4
LOTE_PUNTUAR = 10


class Fallo(Exception):
    pass


def _paso(nombre: str, f: Callable[[], int]) -> None:
    print(f"\n=== {nombre}", flush=True)
    if (rc := f()) != 0:
        raise Fallo(f"{nombre}: terminó con código {rc}")


def _cli(*args: str) -> Callable[[], int]:
    from aqpv.cli import main

    return lambda: main(list(args))


def fuentes(descargar: bool) -> None:
    pasos = [
        ("fetch congreso", True),
        ("clean congreso", False),
        ("fetch iniciativas", True),
        ("clean iniciativas", False),
        ("llm temas-votaciones", False),
        ("llm puntos-iniciativas", False),
        ("packs preguntas", False),
        ("fetch programas", True),
        ("clean programas", False),
        ("llm posiciones-programas", False),
        ("packs programas", False),
    ]
    for nombre, es_descarga in pasos:
        if descargar or not es_descarga:
            _paso(nombre, _cli(*nombre.split()))


def defectuosas_en_seleccion() -> list[str]:
    """Las preguntas de la selección propuesta con defectos sin revisar."""
    import json

    from aqpv.stages import mejora, revision

    path = banco.actual().proposal("seleccion_preguntas", ".json")
    seleccion = set(json.loads(path.read_text())["seleccion"]) if path.exists() else set()
    _, defs = revision.pendientes(mejora.todas())
    return sorted(seleccion & set(defs))


def test(nombre: str) -> None:
    from aqpv import select
    from aqpv.stages import efectos, mejora, preguntas, revision

    banco.usar(nombre)
    print(f"\n##### Test {nombre}", flush=True)
    modelo = llm.modelo("preguntas")
    _paso("preguntas", lambda: preguntas.run(modelo, None, JOBS, LOTE_PUNTUAR))
    for vuelta in range(1, MAX_VUELTAS + 1):
        print(f"\n--- Vuelta {vuelta} de {MAX_VUELTAS}", flush=True)
        _paso("revisión final de preguntas",
              lambda: 1 if revision.revisar_preguntas(None, None, JOBS) else 0)  # fmt: skip
        _paso("mejorar", lambda: 1 if mejora.mejorar(None, None, JOBS, LOTE_PUNTUAR) else 0)
        _paso("agrupar", lambda: 1 if mejora.agrupar(None, None) else 0)
        _paso("selección", select.run)
        _paso("efectos", lambda: efectos.run(None, None, JOBS, 1))
        if not (quedan := defectuosas_en_seleccion()):
            break
        print(f"{len(quedan)} preguntas de la selección con defectos sin revisar: {quedan}")
    else:
        # Lo que queda sin revisar sale de la selección; entra lo siguiente, sin revisar.
        _paso("selección", select.run)
        _paso("efectos", lambda: efectos.run(None, None, JOBS, 1))
        if quedan := defectuosas_en_seleccion():
            print(f"AVISO: tras {MAX_VUELTAS} vueltas, con defectos sin revisar: {quedan}")
    revision.escribir_vista()
    _paso("adoptar selección", preguntas.adopt_seleccion)
    _paso("adoptar efectos", efectos.adopt)


def corrientes(descargar: bool) -> None:
    from aqpv.stages import corrientes as etapa
    from aqpv.stages import revision

    if descargar:
        _paso("fetch corrientes", _cli("fetch", "corrientes"))
    _paso("clean corrientes", _cli("clean", "corrientes"))
    _paso("efectos de las corrientes",
          lambda: etapa.run(None, None, JOBS, etapa.PREGUNTAS_POR_LLAMADA))  # fmt: skip
    for t in TESTS:
        banco.usar(t)
        _paso(f"adoptar corrientes ({t})", etapa.adopt)
        revision.escribir_vista()


def entradillas() -> None:
    from aqpv.stages import entradillas as etapa

    _paso("entradillas de los temas",
          lambda: etapa.run(None, None, JOBS, etapa.TEMAS_POR_LLAMADA))  # fmt: skip
    _paso("adoptar entradillas", etapa.adopt)


def run(descargar: bool = True, tests: list[str] | None = None) -> int:
    try:
        fuentes(descargar)
        for t in tests or TESTS:
            test(t)
        corrientes(descargar)
        entradillas()
        _paso("release", _cli("release"))
    except Fallo as e:
        print(f"\nLa pipeline se ha parado: {e}. Lo hecho queda guardado; relanzar sigue "
              "desde ahí sin repetirlo.")  # fmt: skip
        return 1
    print("\nPipeline completa.")
    return 0
