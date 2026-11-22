# Tests de la web

La web ofrece dos tests, cada uno con sus preguntas y sus efectos:

| Test | Pruebas | Cambia |
|---|---|---|
| `votaciones/` | Lo que votó cada partido en el Congreso | Poco: se añaden votaciones |
| `programas/` | Lo que propone cada partido en su programa electoral | Al salir programas nuevos: se regeneran las preguntas (lo anterior, a `data/archivo/`) |

Cada directorio tiene:

- `test.toml`: título y descripción con que la web presenta el test.
- `preguntas/<id>.toml`: las preguntas adoptadas, una por fichero (abajo).
- `seleccion.csv`: qué preguntas entran en el test y en qué orden (`aqpv adopt --seleccion`).
- `efectos.csv`: cuánto encaja cada respuesta con cada partido, con sus pruebas (ver
  docs/data-architecture.md).
- `efectos_corrientes.csv`: lo mismo para cada corriente ideológica del perfil paralelo
  (`aqpv adopt --efectos-corrientes`).
- `excluidas.csv`: preguntas que una revisión ha sacado del test, con su motivo.

Lo escribe la pipeline (`aqpv pipeline`), tras la revisión final; cada cambio remite a
su decisión en `data/proposals/revision*.md`. Las filas de los efectos llevan la
`version` de la pregunta para la que se codificaron: si la pregunta cambia, se
recodifican.

Lo compartido (partidos, temas, pruebas que no son votaciones) está en `../`.

## Preguntas

Un fichero TOML por pregunta, `<id>.toml`. El id es estable: cambiar el texto no
cambia el id, y los efectos (`../efectos.csv`) se enlazan por id. Un id no se repite
entre los dos tests.

```toml
id = "vivienda-prioridad"          # = nombre del fichero
tema = "vivienda"                  # id de ../../temas.csv
texto = "Si solo pudiera aplicarse una medida de vivienda a corto plazo, ¿cuál priorizarías?"
contexto = "Todas las opciones tendrían un coste público parecido."   # opcional
votaciones = ["leg15-s002-20230919-v001"]   # en las que se ve la postura de los partidos

[[respuestas]]
id = "construccion-publica"
texto = "Construir vivienda pública para alquiler asequible"

[[respuestas]]
id = "bajar-impuestos"
texto = "Bajar impuestos a la compra de primera vivienda"
```

Que una pregunta esté aquí no la mete en el test: la mete `seleccion.csv`. El usuario
elige 10, 30 o 50 preguntas, que son las 10, 30 o 50 primeras de ese fichero; el
orden reparte los temas por igual (ver docs/data-architecture.md, "La selección").

Cómo puntúa cada respuesta a cada partido no va aquí: va en `../efectos.csv`.
