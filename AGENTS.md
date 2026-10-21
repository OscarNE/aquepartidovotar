# aquepartidovotar

## Toolchain

- Node 24 (`.nvmrc`), pnpm ≥ 11. **Nunca npm.**
- Dependencias fijadas por `pnpm-lock.yaml`: instala siempre con
  `pnpm install --frozen-lockfile`.
- No toques las protecciones por defecto de pnpm 11 (`minimumReleaseAge`,
  `blockExoticSubdeps`). `allowBuilds` en `pnpm-workspace.yaml` es una lista de
  paquetes autorizados a ejecutar código al instalar: no añadas nada sin preguntar
  y explicar por qué lo necesita.

## Servidor de desarrollo

- `scripts/services/{up,wait,status,stop}.sh` arrancan, esperan, informan y paran
  vite en segundo plano. Sin argumentos arrancan todo; el puerto es `WEB_PORT`
  (por defecto 5173, o el de `.env.worktree` si existe). No pongas puertos fijos en
  otro sitio.
- Varios worktrees en paralelo: cada uno recibe su puerto vía `worktree.toml`.

## Convenciones

- TypeScript estricto (`tsconfig.json`); nada de `any` para salir del paso.
- Este fichero es la única fuente de instrucciones para agentes; `CLAUDE.md` y
  similares son symlinks a él, no copias.

## Pipeline de datos (`pipeline/`, `data/`)

Python 3.13 + uv. Arquitectura y reglas: [docs/data-architecture.md](docs/data-architecture.md).
Léelo antes de tocar `pipeline/` o `data/`.

- Instala con `uv sync --frozen` (dentro de `pipeline/`). `exclude-newer = "1 day"`
  en `pyproject.toml` es el equivalente al `minimumReleaseAge` de pnpm: no lo quites.
- Comprobaciones: `uv run ruff check . && uv run ruff format --check . && uv run pytest`.
- **Ninguna etapa escribe en `data/curated/` por su cuenta.** Las etapas escriben en
  `data/proposals/`; a `curated/` solo se llega con `aqpv adopt` (solo añade, nunca
  cambia lo que hay) o editando a mano. No adoptes ni edites `curated/` sin que te lo
  pida una persona, y si lo haces, actualiza la tabla de procedencia de
  `docs/data-architecture.md`.
- No edites a mano `data/raw/**/manifest.jsonl` ni `data/proposals/*.jsonl`: los
  generan `aqpv fetch` y `aqpv llm`.
- Una etapa LLM no puede pedir al modelo datos de memoria: solo lo que va en su entrada.
- `public/data/quiz-<test>.json` (un fichero por test: `votaciones`, `programas`) lo
  genera `aqpv release` desde `data/curated/`; no lo edites a mano.
