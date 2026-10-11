import os
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
DATA = Path(os.environ.get("AQPV_DATA", REPO / "data")).resolve()

RAW = DATA / "raw"
CLEAN = DATA / "clean"
CURATED = DATA / "curated"
