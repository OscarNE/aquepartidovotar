"""Capa raw: capturas inmutables de lo que devolvió cada fuente, con su manifiesto.

Cada fuente tiene un directorio ``data/raw/<fuente>/`` con:

- ``manifest.jsonl`` (en git): un registro por captura, ordenado por clave y fecha.
- los ficheros capturados (fuera de git), en ``<clave>/<sha256[:16]><ext>``.

Una clave identifica un recurso estable (``votaciones/leg15/s002/20230919/v001``).
Volver a capturar el mismo contenido no añade nada; un contenido distinto añade
una captura nueva y conserva la anterior.
"""

from __future__ import annotations

import hashlib
import json
import os
from collections.abc import Callable
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from pathlib import Path

from aqpv.paths import RAW


@dataclass(frozen=True)
class Snapshot:
    key: str
    url: str
    sha256: str
    bytes: int
    fetched_at: str
    path: str


class RawStore:
    """Manifiesto y ficheros de una fuente. Usar como context manager para que el
    manifiesto se guarde también si la descarga se interrumpe."""

    FLUSH_EVERY = 50

    def __init__(self, source: str, root: Path = RAW):
        self.dir = root / source
        self.manifest_path = self.dir / "manifest.jsonl"
        self._snapshots: dict[str, list[Snapshot]] = {}
        self._pending = 0
        if self.manifest_path.exists():
            for line in self.manifest_path.read_text().splitlines():
                if line.strip():
                    snap = Snapshot(**json.loads(line))
                    self._snapshots.setdefault(snap.key, []).append(snap)

    def __enter__(self) -> RawStore:
        return self

    def __exit__(self, *exc) -> None:
        self.save()

    def keys(self) -> list[str]:
        return sorted(self._snapshots)

    def latest(self, key: str) -> Snapshot | None:
        snaps = self._snapshots.get(key)
        return snaps[-1] if snaps else None

    def file(self, snap: Snapshot) -> Path:
        return self.dir / snap.path

    def read(self, key: str) -> bytes:
        snap = self.latest(key)
        if snap is None:
            raise KeyError(key)
        return self.file(snap).read_bytes()

    def is_present(self, key: str) -> bool:
        """Hay captura en el manifiesto Y su fichero está en disco."""
        snap = self.latest(key)
        return snap is not None and self.file(snap).exists()

    def put(self, key: str, url: str, content: bytes, ext: str) -> tuple[Snapshot, bool]:
        """Guarda una captura. Devuelve (captura, si es nueva)."""
        sha = hashlib.sha256(content).hexdigest()
        latest = self.latest(key)
        if latest is not None and latest.sha256 == sha:
            if not self.file(latest).exists():  # clon nuevo: restaurar el fichero
                self._write(self.file(latest), content)
            return latest, False
        snap = Snapshot(
            key=key,
            url=url,
            sha256=sha,
            bytes=len(content),
            fetched_at=datetime.now(UTC).isoformat(timespec="seconds"),
            path=f"{key}/{sha[:16]}{ext}",
        )
        self._write(self.file(snap), content)
        self._snapshots.setdefault(key, []).append(snap)
        self._pending += 1
        if self._pending >= self.FLUSH_EVERY:
            self.save()
        return snap, True

    def fetch(
        self,
        key: str,
        url: str,
        get: Callable[[str], bytes],
        ext: str,
        *,
        mutable: bool = False,
    ) -> tuple[Snapshot, bool]:
        """Captura ``url`` salvo que sea inmutable y ya esté en disco."""
        if not mutable and self.is_present(key):
            return self.latest(key), False  # type: ignore[return-value]
        return self.put(key, url, get(url), ext)

    def save(self) -> None:
        if self._pending == 0 and self.manifest_path.exists():
            return
        lines = [
            json.dumps(asdict(s), ensure_ascii=False, sort_keys=True)
            for key in sorted(self._snapshots)
            for s in self._snapshots[key]
        ]
        self._write(self.manifest_path, ("\n".join(lines) + "\n").encode() if lines else b"")
        self._pending = 0

    @staticmethod
    def _write(path: Path, content: bytes) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_bytes(content)
        os.replace(tmp, path)
