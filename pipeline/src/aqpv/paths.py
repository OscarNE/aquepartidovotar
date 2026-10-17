import os
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
DATA = Path(os.environ.get("AQPV_DATA", REPO / "data")).resolve()

RAW = DATA / "raw"
CLEAN = DATA / "clean"
CURATED = DATA / "curated"

# Cada test de la web tiene sus preguntas y sus efectos en curated/tests/<test>/; lo
# demás de curated (partidos, temas, pruebas…) lo comparten.
TESTS = ("votaciones", "programas")


def test_dir(test: str) -> Path:
    if test not in TESTS:
        raise ValueError(f"test {test!r} no es {TESTS}")
    return CURATED / "tests" / test
