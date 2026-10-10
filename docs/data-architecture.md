# Arquitectura de datos

Cómo se obtienen, limpian y procesan los datos del test. El código está en
`pipeline/` (Python + uv); los datos, en `data/`.

## Principios

1. **Lo determinista y lo que hace el LLM, separados.** Descargar y limpiar dan
   siempre el mismo resultado; el LLM no. Lo del LLM se guarda, no se recalcula.
2. **El LLM propone, una persona decide.** Ninguna etapa automática escribe en
   `data/curated/`. Así regenerar nunca puede borrar trabajo de revisión.
3. **Todo es idempotente.** Relanzar cualquier etapa sin cambios no descarga, no
   llama al LLM y no cambia ningún fichero.
4. **Todo se puede rastrear.** Una postura apunta a sus pruebas; una prueba, a una
   captura concreta de una fuente (URL, fecha, sha256).

## Capas

```
fuentes ─fetch─▶ raw/ ─clean─▶ clean/ ─packs─▶ packs/ ─llm─▶ proposals/ ─revisión─▶ curated/ ─build─▶ release/
```

| Capa | Qué es | Cómo se produce | En git |
|---|---|---|---|
| `data/raw/<fuente>/` | Capturas tal cual de cada fuente | `aqpv fetch` | Solo `manifest.jsonl` |
| `data/clean/<fuente>/` | Tablas normalizadas (Parquet) | `aqpv clean`, determinista | No: se regenera |
| `data/packs/` | Contexto exacto que recibe el LLM por pregunta | determinista | Sí |
| `data/proposals/` | Salidas del LLM, con hashes de entrada y prompt | `aqpv llm` | Sí |
| `data/curated/` | Decisiones humanas: partidos, temas, preguntas, posturas | a mano | Sí |
| `data/release/` | Lo que lee la web, versionado | determinista desde curated | Sí |

### raw: capturas inmutables

Cada recurso tiene una **clave** estable (`votaciones/leg15/s002/20230919/v001`). El
manifiesto guarda, por captura, la URL, la fecha, el sha256 y la ruta del fichero
(`<clave>/<sha256[:16]>.<ext>`).

- **Inmutable** (una votación, la lista de votaciones de un día pasado): se descarga
  una vez y no se vuelve a pedir.
- **Mutable** (listas de diputados, webs de partidos): se vuelve a pedir en cada
  ejecución, y solo se añade una captura si el contenido cambió. Las anteriores se
  conservan: son el histórico de lo que decía la fuente.

Los ficheros no van en git (pesan). En un clon nuevo, `aqpv fetch` los restaura a
partir del manifiesto; si una fuente inmutable devolviera otra cosa, queda como captura
nueva y se ve en el diff del manifiesto. Para versiones publicadas, el contenido de raw
se archivará como asset de la GitHub Release correspondiente.

### clean: tablas

Funciones puras de raw. No se versionan porque se regeneran en segundos.

### proposals: salidas del LLM

Una etapa LLM es un directorio `pipeline/prompts/<etapa>/` con `prompt.md` (el system
prompt) y `schema.json` (la salida de un elemento). Cada registro de
`data/proposals/<etapa>.jsonl` guarda:

- `input_sha`: hash de la entrada del elemento;
- `prompt_sha`: hash del prompt ya renderizado (con la taxonomía, etc.), del esquema y
  del modelo pedido;
- `model`: el modelo exacto que respondió;
- `output`.

Un elemento solo vuelve al LLM si cambia su `input_sha` o el `prompt_sha`. Por eso
relanzar una etapa es gratis, y cambiar el prompt regenera todo lo de esa etapa (y el
diff de git enseña el efecto del cambio de prompt).

Las llamadas son `claude -p` **sin herramientas, sin MCP, sin configuración del
usuario y desde un directorio temporal**: el modelo solo ve el prompt y los elementos,
con salida validada contra el esquema. Ninguna etapa debe pedir al modelo datos de
memoria: lo que no esté en la entrada no existe.

### curated: decisiones humanas

| Fichero | Qué decide |
|---|---|
| `partidos.csv` | Partidos del test, qué formaciones electorales agrupan y su grupo parlamentario natural |
| `alias_diputados.csv` | Nombres de diputado que difieren entre las votaciones y el dataset de diputados |
| `afiliacion.csv` | Correcciones a mano de a qué partido cuenta el voto de un diputado, por fechas y con fuente |
| `temas.csv` | Taxonomía de temas |

Pendiente: `preguntas` (afirmaciones del test, con id estable separado del texto) y
`posturas` (partido × pregunta, con pruebas).

## Fuentes

### Congreso (`aqpv fetch congreso`)

- Votaciones del Pleno de la XV legislatura: un JSON por votación.
- Diputados activos y de baja: formación electoral y periodos en cada grupo.
- Los ficheros estáticos de congreso.es devuelven 403 a clientes que no se identifican
  como navegador, así que el cliente usa un User-Agent de navegador y va despacio
  (0,3 s entre peticiones).

**De grupo a partido.** El voto viene por grupo parlamentario. La regla
(`pipeline/src/aqpv/clean/congreso.py`):

1. La formación electoral del diputado da el partido (`partidos.csv`).
2. Solo cuenta si vota desde el grupo natural de ese partido. Quien vota desde el
   Mixto habiéndose presentado por otra formación (Podemos tras dejar Sumar,
   Compromís, Ábalos) queda **sin asignar**.
3. `afiliacion.csv` asigna esos casos a mano, con fuente.

`aqpv clean congreso` lista al final los votos sin asignar: es la lista de revisión.

Tablas: `diputados`, `votaciones`, `votos` (uno por diputado y votación) y
`votos_partido` (recuento por partido, posición mayoritaria y cohesión; en un empate
la posición queda vacía).

## Etapas LLM

| Etapa | Entrada | Salida |
|---|---|---|
| `temas-votaciones` | `clean/congreso/votaciones` + `curated/temas.csv` | Temas, relevancia, si es procedimental y qué significa votar sí |

Siguientes, en este orden:

1. **Preguntas**: a partir de temas relevantes, votaciones y (más adelante) programas,
   proponer afirmaciones para el test. Se revisan y pasan a `curated/preguntas`.
   **Las preguntas se congelan antes de asignar posturas**, o cada pregunta nueva
   obliga a recodificarlo todo.
2. **Packs**: por pregunta, juntar de forma determinista las votaciones y los
   fragmentos de programa relacionados.
3. **Posturas**: por pregunta y partido, a partir del pack, una postura propuesta con
   citas a las pruebas del pack. Revisión humana → `curated/posturas`.

## Actualizar y sacar una versión

```sh
cd pipeline
uv run aqpv fetch congreso       # solo baja lo nuevo
uv run aqpv clean congreso       # regenera las tablas
uv run aqpv llm temas-votaciones # solo clasifica lo nuevo o lo cambiado
```

Lo que cambió aparece como diff en git: manifiestos (qué capturas nuevas hay),
proposals (qué dice ahora el LLM) y, tras revisar, curated. Una release congela
curated en `data/release/<versión>/` con la fecha y los manifiestos usados; el diff de
curated entre dos releases son las notas de la versión.

## Licencias

Datos del Congreso: datos abiertos de reutilización. Al incorporar otras fuentes,
revisar su licencia antes (CongresoAbierto CC BY 4.0; HowTheyVote ODbL, share-alike;
CHES y Manifesto, uso académico con cita).
