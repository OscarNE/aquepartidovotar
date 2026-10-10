# aquepartidovotar

## Toolchain

- Node 24 (`.nvmrc`), pnpm ≥ 11. **Nunca npm.**
- Dependencias fijadas por `pnpm-lock.yaml`: instala siempre con
  `pnpm install --frozen-lockfile`.
- No toques las protecciones por defecto de pnpm 11 (`minimumReleaseAge`,
  `blockExoticSubdeps`). `allowBuilds` en `pnpm-workspace.yaml` es una lista de
  paquetes autorizados a ejecutar código al instalar: no añadas nada sin preguntar
  y explicar por qué lo necesita.

## Convenciones

- TypeScript estricto (`tsconfig.json`); nada de `any` para salir del paso.
- Este fichero es la única fuente de instrucciones para agentes; `CLAUDE.md` y
  similares son symlinks a él, no copias.
