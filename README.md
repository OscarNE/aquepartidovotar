# aquepartidovotar

Quiz político hecho con React, TypeScript y Vite.

## Arrancar

Requisitos: Node 24 (ver `.nvmrc`) y pnpm 11 o superior.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Vite indica en consola la URL (por defecto http://localhost:5173).

También en segundo plano, sin ocupar una terminal:

```sh
./scripts/services/up.sh      # instala si hace falta y arranca vite (log: .services/web.log)
./scripts/services/status.sh
./scripts/services/stop.sh
```

El puerto sale de `WEB_PORT` (por defecto 5173). Para tener varias copias en
paralelo (una por worktree), `worktree.toml` declara qué puertos varían.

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
Antes de activar la recogida, leer [protección de datos](docs/proteccion-datos.md):
el consentimiento no basta para tratar datos de ideología en España.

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

## HTML inicial y SEO

`pnpm build` genera la portada en `dist/index.html` con React durante la
compilación (`scripts/prerender.mjs`). El contenido principal se puede leer sin
JavaScript; el navegador lo hidrata para activar el test, el tema y el cubo.
El test y sus resultados siguen calculándose en el navegador.

La portada usa el mismo componente (`webpage/App.tsx`) en ambos entornos.
El render inicial es determinista; las preferencias del navegador se aplican
tras la hidratación. El build verifica que el HTML incluye el encabezado,
las dos fuentes de comparación y las tres longitudes del test.

`index.html` contiene el título, la descripción, la URL canónica de producción
y los metadatos Open Graph y Twitter. No se necesita un servidor Node en
producción. En desarrollo Vite mantiene el renderizado de cliente.

## Boceto de expansión SEO

Contexto para retomar el trabajo: [docs/seo-contexto.md](docs/seo-contexto.md).
Propuesta técnica: [docs/seo-architecture.md](docs/seo-architecture.md).
`pnpm build` genera un boceto navegable en `dist/boceto-seo/index.html`;
con el preview de Vite se abre en `/boceto-seo/index.html`. Es un borrador
no indexable con seis vistas por anclas, sin atribuciones políticas provisionales.
