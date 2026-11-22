# Test de programas con los programas de las generales de 2023

Archivado el 2026-11-22, al rehacer el test de programas con los del 29-N (ver
docs/data-architecture.md, "Cambiar de programas"). Es lo que había en
`data/curated/tests/programas/` (`curated/`) y en `data/proposals/*_programas*`
(`proposals/`), movido con `git mv`: el historial de cada fichero sigue en git.

No lo lee ninguna etapa. Las posiciones de 2023 no están aquí: siguen en
`data/proposals/posiciones_programas.jsonl` (claves `generales-2023/...`) y los PDF, en
`data/raw/programas/` (claves `generales-2023/<partido>`). Los ids de propuesta que citan
los efectos (`programa:<partido>-<tema>-<n>`) son los de los packs de 2023, que ya no
existen en `data/packs/programas/`: para reconstruirlos, `packs.build_programas("generales-2023")`.
