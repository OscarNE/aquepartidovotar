"""Etapas LLM sobre ``claude -p``, idempotentes por elemento.

Una etapa es un directorio ``pipeline/prompts/<etapa>/`` con:

- ``prompt.md``: el system prompt. ``{{nombre}}`` se sustituye por el contexto que
  pase la etapa (p. ej. la taxonomía de temas).
- ``schema.json``: el esquema de la salida de UN elemento.

El resultado va a ``data/proposals/<etapa>.jsonl`` (en git), un registro por elemento
con el hash de su entrada y el del prompt. Un elemento se vuelve a mandar al LLM solo
si cambió su entrada, el prompt renderizado, el esquema o el modelo; si no, se reutiliza.
Así relanzar una etapa no cuesta nada y su diff en git es exactamente lo que cambió.
"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
import tempfile
import threading
from collections.abc import Callable, Iterable
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from aqpv.paths import DATA, REPO

PROMPTS = REPO / "pipeline" / "prompts"
PROPOSALS = DATA / "proposals"


def sha(obj) -> str:
    data = obj if isinstance(obj, bytes) else json.dumps(obj, ensure_ascii=False, sort_keys=True)
    if isinstance(data, str):
        data = data.encode()
    return hashlib.sha256(data).hexdigest()[:16]


@dataclass(frozen=True)
class Stage:
    name: str
    system: str
    item_schema: dict
    model: str

    @classmethod
    def load(
        cls, name: str, model: str, context: dict[str, str] | None = None, prompt: str | None = None
    ) -> Stage:
        """``prompt``: directorio de prompts si no es el de la etapa (dos etapas con el
        mismo prompt sobre entradas distintas guardan sus resultados por separado)."""
        d = PROMPTS / (prompt or name)
        system = (d / "prompt.md").read_text()
        for k, v in (context or {}).items():
            system = system.replace("{{" + k + "}}", v)
        if "{{" in system:
            raise ValueError(f"{name}/prompt.md tiene variables sin sustituir")
        return cls(name, system, json.loads((d / "schema.json").read_text()), model)

    @property
    def prompt_sha(self) -> str:
        return sha({"system": self.system, "schema": self.item_schema, "model": self.model})

    def batch_schema(self) -> dict:
        item = dict(self.item_schema)
        props = {"id": {"type": "string"}, **item.get("properties", {})}
        item["properties"] = props
        item["required"] = ["id", *(r for r in item.get("required", []) if r != "id")]
        return {
            "type": "object",
            "properties": {"items": {"type": "array", "items": item}},
            "required": ["items"],
            "additionalProperties": False,
        }


class Proposals:
    def __init__(self, stage: str, root: Path = PROPOSALS):
        self.path = root / f"{stage}.jsonl"
        self.records: dict[str, dict] = {}
        if self.path.exists():
            for line in self.path.read_text().splitlines():
                if line.strip():
                    r = json.loads(line)
                    self.records[r["id"]] = r
        self._lock = threading.Lock()

    def is_current(self, item_id: str, input_sha: str, prompt_sha: str) -> bool:
        r = self.records.get(item_id)
        return r is not None and r["input_sha"] == input_sha and r["prompt_sha"] == prompt_sha

    def add(self, records: Iterable[dict]) -> None:
        with self._lock:
            for r in records:
                self.records[r["id"]] = r
            self.save()

    def save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        lines = [
            json.dumps(self.records[k], ensure_ascii=False, sort_keys=True)
            for k in sorted(self.records)
        ]
        tmp = self.path.with_name(self.path.name + ".tmp")
        tmp.write_text("\n".join(lines) + "\n" if lines else "")
        os.replace(tmp, self.path)


def call_claude(stage: Stage, items: list[dict]) -> tuple[list[dict], str]:
    """Una llamada sin herramientas ni configuración del usuario: el modelo solo ve el
    system prompt y los elementos. Devuelve (salidas, modelo exacto usado)."""
    cmd = [
        "claude", "-p",
        "--tools", "",
        "--strict-mcp-config",
        "--setting-sources", "",
        "--no-session-persistence",
        "--model", stage.model,
        "--output-format", "json",
        "--system-prompt", stage.system,
        "--json-schema", json.dumps(stage.batch_schema()),
    ]  # fmt: skip
    user = json.dumps({"items": items}, ensure_ascii=False, indent=1)
    # cwd temporal: que no cargue el CLAUDE.md/AGENTS.md del repo como contexto.
    with tempfile.TemporaryDirectory() as cwd:
        p = subprocess.run(cmd, input=user, capture_output=True, text=True, cwd=cwd, timeout=900)
    if p.returncode != 0:
        raise RuntimeError(
            f"claude -p falló ({p.returncode}): {p.stderr[-500:] or p.stdout[-500:]}"
        )
    out = json.loads(p.stdout)
    if out.get("is_error") or not out.get("structured_output"):
        raise RuntimeError(f"claude -p sin salida estructurada: {str(out.get('result'))[:500]}")
    models = sorted(out.get("modelUsage", {}))
    return out["structured_output"]["items"], ",".join(models) or stage.model


def run(
    stage: Stage,
    items: list[tuple[str, dict]],
    *,
    batch_size: int = 20,
    jobs: int = 4,
    limit: int | None = None,
    validate: Callable[[dict, dict], str | None] | None = None,
    log=print,
) -> dict[str, int]:
    """``validate(entrada, salida)`` devuelve un error o None. Una salida inválida no se
    guarda (y una ya guardada que no valide cuenta como pendiente): se vuelve a pedir."""
    proposals = Proposals(stage.name)
    prompt_sha = stage.prompt_sha

    def valid(i, x):
        r = proposals.records.get(i)
        return validate is None or r is None or validate(x, r["output"]) is None

    pending = [
        (i, x, sha(x))
        for i, x in items
        if not (proposals.is_current(i, sha(x), prompt_sha) and valid(i, x))
    ]
    stats = {"total": len(items), "al_dia": len(items) - len(pending), "pendientes": len(pending)}
    if limit is not None:
        pending = pending[:limit]
    batches = [pending[i : i + batch_size] for i in range(0, len(pending), batch_size)]
    log(f"{stage.name}: {stats['al_dia']} al día, {stats['pendientes']} pendientes; "
        f"mando {len(pending)} en {len(batches)} lotes")  # fmt: skip

    def work(batch):
        outputs, model = call_claude(stage, [{"id": i, **x} for i, x, _ in batch])
        by_id = {o["id"]: {k: v for k, v in o.items() if k != "id"} for o in outputs}
        expected = {i for i, _, _ in batch}
        if set(by_id) != expected:
            raise RuntimeError(
                f"el lote devolvió otros ids: faltan {sorted(expected - set(by_id))}, "
                f"sobran {sorted(set(by_id) - expected)}"
            )
        if validate is not None:
            errors = [f"{i}: {e}" for i, x, _ in batch if (e := validate(x, by_id[i]))]
            if errors:
                raise RuntimeError("salida inválida: " + "; ".join(errors))
        now = datetime.now(UTC).isoformat(timespec="seconds")
        proposals.add(
            {
                "id": i,
                "input_sha": s,
                "prompt_sha": prompt_sha,
                "model": model,
                "generated_at": now,
                "output": by_id[i],
            }
            for i, _, s in batch
        )
        return len(batch)

    done = failed = 0
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        futures = [pool.submit(work, b) for b in batches]
        for f in as_completed(futures):
            try:
                done += f.result()
                log(f"  {done}/{len(pending)}")
            except Exception as e:  # un lote fallido no tira los demás; se reintenta al relanzar
                failed += 1
                log(f"  lote fallido: {e}")
    stats.update(hechos=done, lotes_fallidos=failed)
    return stats
