"""Archivo de data/raw: el contenido que no va en git, empaquetado para guardarlo junto a
una versión (asset de la GitHub Release) y restaurarlo en otra máquina.

- ``pack``: un .tar.xz con los manifiestos y TODAS las capturas que citan. Determinista
  (orden fijo, fechas y propietarios a cero): mismo raw, mismo fichero byte a byte.
- ``unpack``: extrae solo rutas que citan los manifiestos y comprueba el sha256 de cada
  captura contra su manifiesto. Distingue lo verificado de lo que falta o no cuadra.
"""

from __future__ import annotations

import hashlib
import io
import json
import lzma
import tarfile
from pathlib import Path

from aqpv.paths import DATA, RAW


def _capturas(root: Path) -> list[tuple[Path, str]]:
    """(ruta relativa a data/, sha256 esperado) de cada captura, más los manifiestos."""
    out = []
    for m in sorted(root.glob("*/manifest.jsonl")):
        out.append((m.relative_to(DATA), ""))
        for line in m.read_text().splitlines():
            if line.strip():
                s = json.loads(line)
                out.append(((m.parent / s["path"]).relative_to(DATA), s["sha256"]))
    return out


def pack(destino: Path, root: Path = RAW) -> int:
    capturas = _capturas(root)
    faltan = [rel for rel, _ in capturas if not (DATA / rel).exists()]
    if faltan:
        print(f"Faltan {len(faltan)} capturas en disco (p. ej. {faltan[0]}): `aqpv fetch` antes.")
        return 1
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w", format=tarfile.PAX_FORMAT) as tar:
        for rel, _ in sorted(capturas):
            data = (DATA / rel).read_bytes()
            info = tarfile.TarInfo(str(rel))
            info.size, info.mtime, info.mode = len(data), 0, 0o644
            tar.addfile(info, io.BytesIO(data))
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(lzma.compress(buf.getvalue(), preset=6))
    sha = hashlib.sha256(destino.read_bytes()).hexdigest()
    mb = destino.stat().st_size / 1e6
    print(f"{destino}: {len(capturas)} ficheros, {mb:.1f} MB, sha256 {sha}")
    return 0


def unpack(origen: Path, root: Path = RAW) -> int:
    with tarfile.open(origen, mode="r:xz") as tar:
        miembros = {m.name: m for m in tar.getmembers() if m.isfile()}
        # Primero los manifiestos (de git si ya están; si no, del archivo).
        for name, m in miembros.items():
            if name.endswith("manifest.jsonl") and not (DATA / name).exists():
                (DATA / name).parent.mkdir(parents=True, exist_ok=True)
                (DATA / name).write_bytes(tar.extractfile(m).read())
        verificadas, distintas, ausentes = 0, [], []
        for rel, sha in _capturas(root):
            if not sha:
                continue
            m = miembros.get(str(rel))
            if m is None:
                ausentes.append(rel)
                continue
            data = tar.extractfile(m).read()
            if hashlib.sha256(data).hexdigest() != sha:
                distintas.append(rel)
                continue
            (DATA / rel).parent.mkdir(parents=True, exist_ok=True)
            (DATA / rel).write_bytes(data)
            verificadas += 1
    print(f"{verificadas} capturas restauradas y verificadas contra su manifiesto.")
    if ausentes:
        print(
            f"{len(ausentes)} capturas del manifiesto NO están en el archivo (ej. {ausentes[0]})."
        )
    if distintas:
        print(
            f"{len(distintas)} capturas con sha256 distinto, NO restauradas (ej. {distintas[0]})."
        )
    return 1 if (ausentes or distintas) else 0
