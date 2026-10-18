"""Etapas LLM sobre el Claude Agent SDK, idempotentes por elemento.

Una etapa es un directorio ``pipeline/prompts/<etapa>/`` con:

- ``prompt.md``: el system prompt. ``{{nombre}}`` se sustituye por el contexto que
  pase la etapa (p. ej. la taxonomía de temas).
- ``schema.json``: el esquema de la salida de UN elemento.

El resultado va a ``data/proposals/<etapa>.jsonl`` (en git), un registro por elemento
con el hash de su entrada y el del prompt. Un elemento se vuelve a mandar al LLM solo
si cambió su entrada, el prompt renderizado, el esquema o el modelo; si no, se reutiliza.
Así relanzar una etapa no cuesta nada y su diff en git es exactamente lo que cambió.

**Caché de prompts.** La API cachea por prefijo: lo que se repite al principio de
varias llamadas se cobra a ~0,1x. Claude Code (lo que ejecuta el SDK) pone un punto de
caché al final del system prompt (medido: no pone ninguno intermedio). Por eso:

- lo fijo de la etapa va en ``prompt.md`` (el principio del system prompt);
- lo que comparten varios elementos (el pack de un tema, el programa de un partido) va
  en el campo ``_contexto`` de cada elemento: se añade al FINAL del system prompt y los
  elementos con el mismo contexto se mandan juntos, así que comparten caché;
- lo propio de cada elemento va en el mensaje.

Se lanza primero un lote por cada contexto distinto (escribe la caché) y luego el resto
en paralelo (la leen). Lanzarlo todo a la vez haría que cada llamada escribiera la suya.
"""

from __future__ import annotations

import functools
import hashlib
import json
import os
import tempfile
import threading
import tomllib
from collections.abc import Callable, Iterable
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from aqpv.paths import DATA, REPO

PROMPTS = REPO / "pipeline" / "prompts"
MODELOS = REPO / "pipeline" / "modelos.toml"
CONTEXTO = "_contexto"


def modelo(etapa: str, override: str | None = None) -> str:
    """El modelo de una etapa según pipeline/modelos.toml (o ``override``)."""
    if override:
        return override
    etapas = tomllib.loads(MODELOS.read_text())["etapas"]
    if etapa not in etapas:
        raise KeyError(f"{etapa!r} no tiene modelo en pipeline/modelos.toml")
    return etapas[etapa]


def esfuerzo(etapa: str) -> str | None:
    """El esfuerzo (``--effort``) de una etapa según modelos.toml, o None (el del modelo)."""
    return tomllib.loads(MODELOS.read_text()).get("esfuerzo", {}).get(etapa)


PROPOSALS = DATA / "proposals"
RUNS = DATA / "runs" / "llm.jsonl"  # una línea por ejecución de etapa; no va en git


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
    effort: str | None = None

    @classmethod
    def load(
        cls,
        name: str,
        model: str,
        context: dict[str, str] | None = None,
        prompt: str | None = None,
        effort: str | None = None,
    ) -> Stage:
        """``prompt``: directorio de prompts si no es el de la etapa (dos etapas con el
        mismo prompt sobre entradas distintas guardan sus resultados por separado)."""
        d = PROMPTS / (prompt or name)
        system = (d / "prompt.md").read_text()
        for k, v in (context or {}).items():
            system = system.replace("{{" + k + "}}", v)
        if "{{" in system:
            raise ValueError(f"{name}/prompt.md tiene variables sin sustituir")
        return cls(name, system, json.loads((d / "schema.json").read_text()), model, effort)

    @property
    def prompt_sha(self) -> str:
        base = {"system": self.system, "schema": self.item_schema, "model": self.model}
        # El esfuerzo solo entra si se fija: así las etapas sin él no cambian de hash.
        return sha({**base, "effort": self.effort} if self.effort else base)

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


MAX_ENTREGAS = 4  # intentos de entregar por llamada
MAX_TURNOS = 8  # vueltas del agente por llamada: tope por si se queda dando vueltas
MAX_USD = 3.0  # tope de gasto por llamada
ENTREGAR = "mcp__aqpv__entregar"


def call_claude(
    stage: Stage,
    items: list[dict],
    contexto: str = "",
    revisar: Callable[[list[dict]], list[str]] | None = None,
) -> tuple[list[dict], str, dict]:
    """Una llamada al modelo, sin más herramientas que ``entregar`` y sin la
    configuración del usuario: solo ve el system prompt (+ el contexto compartido) y los
    elementos.

    El modelo entrega el resultado llamando a ``entregar``, que lo valida (esquema y
    ``revisar``, que devuelve los errores de los elementos) y le contesta con los errores
    para que los corrija en la misma conversación. Como mucho MAX_ENTREGAS intentos y
    MAX_TURNOS vueltas. Devuelve (salidas, modelo exacto usado, uso de tokens)."""
    import asyncio

    from claude_agent_sdk import (
        ClaudeAgentOptions,
        ResultMessage,
        create_sdk_mcp_server,
        query,
        tool,
    )
    from jsonschema import Draft202012Validator

    schema = stage.batch_schema()
    validador = Draft202012Validator(schema)
    entrega: dict = {"items": None, "intentos": 0, "errores": []}

    @tool(
        "entregar",
        "Entrega el resultado de TODOS los elementos. Si tiene errores, te los devuelve: "
        "corrígelos y vuelve a llamarla con el resultado completo.",
        schema,
    )
    async def entregar(args: dict) -> dict:
        entrega["intentos"] += 1
        errores = [
            f"{'/'.join(map(str, e.absolute_path)) or 'raíz'}: {e.message}"
            for e in validador.iter_errors(args)
        ][:20]
        if not errores and revisar is not None:
            errores = revisar(args["items"])[:20]
        if not errores:
            entrega["items"] = args["items"]
            return {"content": [{"type": "text", "text": "Aceptado. Has terminado."}]}
        entrega["errores"] = errores
        quedan = MAX_ENTREGAS - entrega["intentos"]
        fin = f"Te quedan {quedan} intentos." if quedan > 0 else "No quedan intentos: termina."
        texto = "Errores; corrígelos y vuelve a entregar:\n- " + "\n- ".join(errores)
        return {"content": [{"type": "text", "text": f"{texto}\n{fin}"}], "is_error": True}

    system = stage.system + (f"\n\n{contexto}" if contexto else "")
    user = (
        json.dumps({"items": items}, ensure_ascii=False, indent=1)
        + "\n\nEntrega el resultado llamando a la herramienta `entregar` con todos los "
        "elementos, cada uno con su `id`."
    )

    async def correr(cwd: str) -> ResultMessage | None:
        # Por fichero: un programa electoral entero no cabe en un argumento (128 KB).
        fichero = Path(cwd) / "system.md"
        fichero.write_text(system)
        options = ClaudeAgentOptions(
            system_prompt={"type": "file", "path": str(fichero)},
            tools=[],  # ninguna herramienta integrada
            mcp_servers={"aqpv": create_sdk_mcp_server("aqpv", "1.0.0", [entregar])},
            allowed_tools=[ENTREGAR],
            strict_mcp_config=True,
            setting_sources=[],
            permission_mode="dontAsk",
            model=stage.model,
            effort=stage.effort,  # type: ignore[arg-type]
            max_turns=MAX_TURNOS,
            max_budget_usd=MAX_USD,
            cwd=cwd,
            env={"ENABLE_TOOL_SEARCH": "false"},  # una sola herramienta: cargada desde el inicio
        )
        final = None
        async for m in query(prompt=user, options=options):
            if isinstance(m, ResultMessage):
                final = m
        return final

    # cwd temporal: que no cargue el CLAUDE.md/AGENTS.md del repo como contexto.
    with tempfile.TemporaryDirectory() as cwd:
        try:
            final = asyncio.run(correr(cwd))
        except Exception as e:  # el SDK lanza tras un resultado de error (p. ej. max_turns)
            if entrega["items"] is None:
                raise RuntimeError(f"la llamada falló: {e}; {_ultimos(entrega)}") from e
            final = None
    if entrega["items"] is None:
        motivo = final.subtype if final else "sin resultado"
        raise RuntimeError(f"sin entrega válida ({motivo}); {_ultimos(entrega)}")
    u = (final.usage if final else None) or {}
    usage = {
        "entrada": u.get("input_tokens", 0),
        "cache_escrita": u.get("cache_creation_input_tokens", 0),
        "cache_leida": u.get("cache_read_input_tokens", 0),
        "salida": u.get("output_tokens", 0),
        "coste_usd": (final.total_cost_usd if final else 0.0) or 0.0,
        "entregas": entrega["intentos"],
    }
    models = sorted((final.model_usage or {}) if final else {})
    return entrega["items"], ",".join(models) or stage.model, usage


def _ultimos(entrega: dict) -> str:
    errores = entrega["errores"]
    return (
        f"{entrega['intentos']} entregas; últimos errores: {errores[:3]}"
        if errores
        else (f"{entrega['intentos']} entregas")
    )


def lotes(pending: list, batch_size: int) -> tuple[list[list], list[list]]:
    """Agrupa por ``_contexto`` (sin mezclar contextos en un lote) y separa en dos fases:
    el primer lote de cada contexto (calienta la caché) y el resto."""
    grupos: dict[str, list] = {}
    for p in pending:
        grupos.setdefault(p[1].get(CONTEXTO, ""), []).append(p)
    primeros, resto = [], []
    for g in grupos.values():
        bs = [g[i : i + batch_size] for i in range(0, len(g), batch_size)]
        primeros.append(bs[0])
        resto.extend(bs[1:])
    return primeros, resto


def run(
    stage: Stage,
    items: list[tuple[str, dict]],
    *,
    batch_size: int = 20,
    jobs: int = 4,
    limit: int | None = None,
    validate: Callable[[dict, dict], str | None] | None = None,
    log=None,
) -> dict[str, int]:
    """``validate(entrada, salida)`` devuelve un error o None. Una salida inválida no se
    guarda (y una ya guardada que no valide cuenta como pendiente): se vuelve a pedir.
    El ``_contexto`` de un elemento forma parte de su entrada (y de su ``input_sha``).
    Cada ejecución que llama al modelo queda en data/runs/llm.jsonl (``aqpv runs``)."""
    log = log or functools.partial(print, flush=True)
    proposals = Proposals(stage.name)
    prompt_sha = stage.prompt_sha
    inicio = datetime.now(UTC)
    errores: list[str] = []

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
    primeros, resto = lotes(pending, batch_size)
    log(f"{stage.name} ({stage.model}): {stats['al_dia']} al día, {stats['pendientes']} "
        f"pendientes; mando {len(pending)} en {len(primeros) + len(resto)} lotes")  # fmt: skip
    uso = {"entrada": 0, "cache_escrita": 0, "cache_leida": 0, "salida": 0, "coste_usd": 0.0,
           "entregas": 0}  # fmt: skip
    lock = threading.Lock()

    def work(batch):
        contexto = batch[0][1].get(CONTEXTO, "")
        # El modelo ve ids cortos (e1, e2…): los largos (``<id>@<hash>``) los recorta a
        # veces.
        alias = {f"e{n}": i for n, (i, _, _) in enumerate(batch, 1)}
        entradas = {i: x for i, x, _ in batch}
        enviar = [
            {"id": a, **{k: v for k, v in x.items() if k != CONTEXTO}}
            for a, (_, x, _) in zip(alias, batch, strict=True)
        ]

        def leer(outputs: list[dict]) -> tuple[dict[str, dict], list[str]]:
            """(salidas por id real, errores)."""
            if len(batch) == len(outputs) == 1:
                # Un solo elemento: no hay confusión posible. Pasa en etapas cuya salida
                # ya tiene su propio ``id`` (p. ej. el de la pregunta) y el modelo pone ese.
                outputs = [{**outputs[0], "id": "e1"}]
            by_id = {
                alias.get(o["id"], o["id"]): {k: v for k, v in o.items() if k != "id"}
                for o in outputs
            }
            expected = set(entradas)
            if set(by_id) != expected:
                faltan = sorted(a for a, i in alias.items() if i not in by_id)
                sobran = sorted(o["id"] for o in outputs if o["id"] not in alias)
                return by_id, [f"tienen que estar todos los ids: faltan {faltan}, sobran {sobran}"]
            if validate is None:
                return by_id, []
            inverso = {i: a for a, i in alias.items()}
            return by_id, [
                f"{inverso[i]}: {e}" for i, x in entradas.items() if (e := validate(x, by_id[i]))
            ]

        outputs, model, u = call_claude(stage, enviar, contexto, lambda o: leer(o)[1])
        with lock:
            for k in uso:
                uso[k] += u.get(k, 0)
        by_id, errors = leer(outputs)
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
        for fase in (primeros, resto):  # primero calentar la caché de cada contexto
            futures = [pool.submit(work, b) for b in fase]
            for f in as_completed(futures):
                try:
                    done += f.result()
                    log(f"  {done}/{len(pending)}")
                except Exception as e:  # un lote fallido no tira los demás; se reintenta
                    failed += 1
                    errores.append(str(e)[:300])
                    log(f"  lote fallido: {e}")
    if done or failed:
        total_in = uso["entrada"] + uso["cache_escrita"] + uso["cache_leida"]
        pct = 100 * uso["cache_leida"] / total_in if total_in else 0
        log(f"  tokens: {total_in} de entrada ({pct:.0f} % leídos de caché), "
            f"{uso['salida']} de salida; coste estimado ${uso['coste_usd']:.2f}")  # fmt: skip
    stats.update(hechos=done, lotes_fallidos=failed, coste_usd=round(uso["coste_usd"], 4))
    if done or failed:
        registrar(
            {
                "inicio": inicio.isoformat(timespec="seconds"),
                "segundos": round((datetime.now(UTC) - inicio).total_seconds()),
                "etapa": stage.name,
                "modelo": stage.model,
                "prompt_sha": prompt_sha,
                **stats,
                "lotes": len(primeros) + len(resto),
                "uso": uso,
                "errores": errores[:10],
            }
        )
    return stats


def registrar(r: dict, path: Path | None = None) -> None:
    path = path or RUNS
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "a") as f:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")


def ejecuciones(path: Path | None = None) -> list[dict]:
    path = path or RUNS
    if not path.exists():
        return []
    return [json.loads(x) for x in path.read_text().splitlines() if x.strip()]
