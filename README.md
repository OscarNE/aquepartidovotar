# aquepartidovotar

Quiz político hecho con React, TypeScript y Vite.

## Arrancar

Requisitos: Node 24.22.1 o superior dentro de la rama 24 LTS (ver `.nvmrc`)
y pnpm 11 o superior.

```sh
nvm install
nvm use
pnpm install --frozen-lockfile
pnpm dev
```

Las dos `.nvmrc` siguen la rama 24: `nvm install` descarga la última versión
disponible de esa rama; `nvm use` solo selecciona una versión ya instalada.
Ejecuta `nvm install` para actualizar tu entorno local. En CI, `check-latest: true`
selecciona la última versión de Node 24 en cada ejecución. Los `engines` de ambos
proyectos (`^24.22.1`) establecen la versión mínima y permiten futuras versiones
24.x.

Vite indica en consola la URL (por defecto http://localhost:5173).

En desarrollo (`pnpm dev`), activa «Depuración: mostrar puntuaciones por partido»
en el cuestionario para ver el efecto de cada respuesta sobre todos los partidos.
Los valores positivos llevan signo `+`; los efectos ausentes cuentan como `0`, igual
que en el cálculo. El control y las puntuaciones no aparecen en producción.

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

La aplicación AWS CDK en TypeScript está en [`infra/`](infra/README.md), con stacks
separados de frontend y backend, cuenta y región configurables. El consumidor
Lambda queda pendiente y la recogida de respuestas está deshabilitada.
Es un proyecto pnpm independiente: sus dependencias se instalan desde `infra/`
con `pnpm install --frozen-lockfile`.

El [workflow de despliegue](.github/workflows/deploy.yml) usa OIDC para asumir el
rol AWS existente con credenciales temporales. Configuración y ejecución de los
mismos pasos localmente en [docs/deployment.md](docs/deployment.md).
Para crear el proveedor OIDC y el rol IAM y preparar el primer despliegue del
frontend, seguir [docs/aws-oidc-setup.md](docs/aws-oidc-setup.md).
