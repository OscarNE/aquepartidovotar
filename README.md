# aquepartidovotar

Quiz político hecho con React, TypeScript y Vite.

## Arrancar

Requisitos: Node 24 (ver `.nvmrc`) y pnpm 11 o superior.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Vite indica en consola la URL (por defecto http://localhost:5173).

## Otros comandos

- `pnpm check` — comprobaciones completas (typecheck + build).
- `pnpm build` — build de producción en `dist/`.
- `pnpm preview` — sirve el build.

## Pipeline de datos

Descarga, limpia y procesa con un LLM los datos de los partidos. Requisitos: uv
(instala Python 3.13 solo) y, para las etapas LLM, Claude Code.

```sh
cd pipeline
uv sync --frozen
uv run aqpv fetch congreso        # votaciones y diputados -> data/raw
uv run aqpv clean congreso        # -> data/clean (Parquet)
uv run aqpv llm temas-votaciones  # -> data/proposals (solo lo nuevo)
```

Detalle en [docs/data-architecture.md](docs/data-architecture.md).

## Infraestructura

La arquitectura propuesta, la recogida opcional de respuestas y las prioridades de
privacidad y metodología se resumen en
[Investigación de infraestructura](docs/infrastructure-research.md).
