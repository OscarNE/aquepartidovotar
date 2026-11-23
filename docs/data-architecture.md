# Arquitectura de datos

Cómo se obtienen, limpian y procesan los datos del test. El código está en
`pipeline/` (Python + uv); los datos, en `data/`.

## Principios

1. **Lo determinista y lo que hace el LLM, separados.** Descargar y limpiar dan
   siempre el mismo resultado; el LLM no. Lo del LLM se guarda, no se recalcula.
2. **Autónoma, con traza.** `aqpv pipeline` va de las fuentes a la web sin
   supervisión: lo que antes quedaba para una persona lo decide una revisión final
   (Opus), y la pipeline adopta sola (`aqpv adopt`). Cada cambio en `data/curated/`
   remite a la decisión que lo causó (`data/proposals/revision*.{jsonl,md}`: cómo
   estaba, qué se decidió y por qué) y queda en git, así que una persona puede auditar
   y depurar después, ajustando etapas y prompts. Una corrección a mano en curated se
   conserva mientras no cambie lo que corrige (ver [Revisión
   final](#revisión-final-y-adopción)). Ojo: "adoptado" no significa "revisado por una
   persona"; ver [Procedencia](#procedencia-de-lo-adoptado).
3. **Todo es idempotente.** Relanzar cualquier etapa sin cambios no descarga, no
   llama al LLM y no cambia ningún fichero.
4. **Todo se puede rastrear.** Una postura apunta a sus pruebas; una prueba, a una
   captura concreta de una fuente (URL, fecha, sha256).

## Capas

```
fuentes ─fetch─▶ raw/ ─clean─▶ clean/ ─packs─▶ packs/ ─llm─▶ proposals/ ─adopt─▶ curated/ ─build─▶ release/
```

| Capa | Qué es | Cómo se produce | En git |
|---|---|---|---|
| `data/raw/<fuente>/` | Capturas tal cual de cada fuente | `aqpv fetch` | Solo `manifest.jsonl` |
| `data/clean/<fuente>/` | Tablas normalizadas (Parquet) | `aqpv clean`, determinista | No: se regenera |
| `data/packs/` | Contexto exacto que recibe el LLM por pregunta | determinista | Sí |
| `data/proposals/` | Salidas del LLM, con hashes de entrada y prompt | `aqpv llm` | Sí |
| `data/curated/` | Lo adoptado para los tests: partidos, temas, preguntas, efectos, entradillas | `aqpv adopt` (la pipeline, tras la revisión final) o a mano | Sí |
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

Los ficheros no van en git (pesan). Hay dos formas de tenerlos en un clon nuevo:

- `aqpv fetch` los vuelve a descargar a partir del manifiesto. Lo inmutable sale
  igual; lo mutable puede haber cambiado, y entonces queda como captura nueva y se ve
  en el diff del manifiesto.
- `aqpv raw unpack <raw.tar.xz>` los restaura del archivo de una versión, verificando
  el sha256 de cada captura contra su manifiesto: así se reproduce una versión exacta.

`aqpv release --version X` empaqueta raw en `data/release/X/raw.tar.xz` (determinista:
mismo raw, mismo fichero; ~4 MB para la XV legislatura) y dice cómo subirlo como asset
de la GitHub Release. Ese fichero no va en git. A mano: `aqpv raw pack <fichero>`.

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

Las llamadas van por el Claude Agent SDK (`pipeline/src/aqpv/llm.py`), con la sesión
de Claude Code del usuario, **sin herramientas integradas, sin otros MCP, sin
configuración del usuario y desde un directorio temporal**: el modelo solo ve el prompt
y los elementos. Ninguna etapa debe pedir al modelo datos de memoria: lo que no esté en
la entrada no existe.

**Entrega validada.** El modelo no contesta con texto: entrega el resultado llamando a
una herramienta `entregar`, que lo valida en el momento (el esquema JSON, que estén
todos los ids y el validador de la etapa: votaciones del pack, slugs, rejillas
completas…) y le devuelve los errores para que los corrija en la misma conversación.
Topes por llamada: 4 entregas, 8 vueltas y 3 $; si se agotan, el lote falla y se
reintenta en la siguiente ejecución. Dentro de un lote el modelo ve ids cortos (`e1`,
`e2`…), que se traducen al volver: los largos (`<id>@<hash>`) los recortaba.

**Registro.** Cada ejecución de una etapa que llama al modelo deja una línea en
`data/runs/llm.jsonl` (fuera de git): elementos, lotes fallidos y por qué, entregas,
tokens, coste y duración. `aqpv runs` lo resume.

### curated: lo adoptado

Lo que está aquí es lo que entra en los tests. `aqpv adopt` (que `aqpv pipeline`
ejecuta sola al final de cada test) lo trae de `proposals/` con las reglas de
[Revisión final y adopción](#revisión-final-y-adopción): cada cambio remite a la
decisión que lo causó, y una corrección a mano se conserva mientras no cambie lo que
corrige.

La web ofrece **dos tests** con preguntas propias, cada uno en `tests/<test>/`
(`test.toml`, `preguntas/`, `efectos.csv`; ver `tests/README.md`):

- **`votaciones`**: las pruebas son lo que votó cada partido en el Congreso. Es estable:
  la legislatura ya está votada.
- **`programas`**: las pruebas son los programas electorales del 29-N (la elección la
  dice `eleccion` en su `test.toml`). Hasta el 2026-11-22 usó los de las generales de
  2023; al salir los nuevos **se regeneraron las preguntas** del test (decisión del
  2026-10-25), no solo los efectos, y lo de 2023 quedó archivado. Ver
  [Actualizar](#actualizar-y-sacar-una-versión).

En cada test el usuario elige el test corto, una pregunta por tema (hoy 20), o el de 50:
son las N primeras de `seleccion.csv`, que ordena las preguntas repartiendo los temas
por igual (ver
[la selección](#de-candidata-a-pregunta-del-test)). La web las muestra en un orden
aleatorio cada vez, barajando dentro de cada ronda de temas para que sigan repartidos,
y baraja también las respuestas de cada pregunta (`shuffledQuiz` en `webpage/Quiz.tsx`).

| Fichero | Qué decide |
|---|---|
| `partidos.csv` | Partidos del test, qué formaciones electorales agrupan y su grupo parlamentario natural |
| `votacion_iniciativa.csv` | Enlaces votación → iniciativa que no salen solos |
| `alias_diputados.csv` | Nombres de diputado que difieren entre las votaciones y el dataset de diputados |
| `afiliacion.csv` | Correcciones a mano de a qué partido cuenta el voto de un diputado, por fechas y con fuente |
| `temas.csv` | Taxonomía de temas |
| `tests/<test>/preguntas/<id>.toml` | Preguntas adoptadas de cada test y sus respuestas, con ids estables (ver `tests/README.md`) |
| `tests/<test>/seleccion.csv` | Qué preguntas entran en el test y en qué orden |
| `tests/<test>/efectos.csv` | Cuánto encaja cada respuesta con cada partido, con confianza, pruebas y la `version` de la pregunta para la que se codificó |
| `tests/<test>/excluidas.csv` | Preguntas que una revisión (de una persona o la final) ha sacado del test, con su motivo |
| `tests/<test>/test.toml` | Título y descripción del test en la web |
| `pruebas.csv` | Pruebas que no son votaciones del Congreso: programas, declaraciones |
| `corrientes.csv` | Corrientes ideológicas del perfil paralelo y la declaración de principios de cada una (ver [Corrientes](#corrientes-ideológicas)) |
| `eleccion.toml` | La elección para la que se preparan los tests: su `id` es la carpeta `public/data/<id>/` y el slug de las URLs de archivo de las páginas de tema (ver [Páginas de tema](#páginas-de-tema)) |
| `paginas.toml` | Reglas de publicación de las páginas de tema: `min_preguntas` para que una página sea indexable |
| `entradillas.csv` | La entradilla y la descripción para buscadores de cada página de tema, con la huella del contenido para el que se escribieron y la decisión de la que salen |

`partidos.csv` decide también qué partidos salen en el test (`en_test`) y cómo se
muestran (`siglas`, `color`, `descripcion`).

#### Procedencia de lo adoptado

La idea original era que `curated/` recogiera decisiones humanas. En la práctica, para
la primera versión casi todo lo ha producido el pipeline (LLM y algoritmos) o el agente
que lo construyó, y una persona ha dado el visto bueno a criterios y listas, no a cada
valor. Desde el 2026-10-25 la última revisión la hace Opus en la pipeline (`aqpv pipeline`), con traza en `data/proposals/revision*.{jsonl,md}`. Estado a 2026-10-25:

| Fichero | Quién lo produjo | Qué revisó una persona |
|---|---|---|
| `temas.csv` | El agente propuso la taxonomía | Aprobada tal cual |
| `partidos.csv` | El agente: formaciones y grupos sacados del dataset del Congreso; siglas, colores y descripciones propuestos por él | El criterio de `en_test` (CC y UPN fuera); los colores y descripciones no |
| `afiliacion.csv` | El agente: fechas del dataset de diputados, fuente de prensa buscada por él | El criterio (los votos de Podemos, aparte de los de Sumar) |
| `alias_diputados.csv` | El agente (un caso evidente en los datos) | No |
| `tests/votaciones/preguntas/*.toml` | 123: 30 del flujo anterior (Opus) y el resto del actual (Sonnet, `aqpv llm preguntas`), generadas, puntuadas y reformuladas por LLM; las 26 últimas, 2026-10-25, con las reglas nuevas de generación (2 a 5 respuestas, tantas como posturas distintas). La revisión final (Opus, `aqpv pipeline`, 2026-10-25) reescribió 35 ya adoptadas cuyos efectos tenían defectos (respuesta nula o que solo cambia en intensidad); cada una lleva su `# Revisión final (<id>@<hash>)`. La del aborto, reescrita a mano por el agente. No todas están en el test: lo decide `seleccion.csv` | Las 30 primeras, en bloque, antes de la revisión final. Las demás, no |
| `tests/votaciones/excluidas.csv` | El agente, al revisar las respuestas que puntúan casi igual (2026-10-18: 3); la revisión final de Opus (2026-10-25: 1, con su razón) | No |
| `tests/votaciones/seleccion.csv` | `aqpv pipeline` (2026-10-25, tras la revisión final): 50 en 20 temas, 26 de ellas adoptadas ahora; fuera lo excluido y lo defectuoso sin revisar; las de solo dos respuestas, con menos prioridad (quedan 6) | El criterio (round robin, listones, variedad de asuntos); la lista, no |
| `tests/votaciones/efectos.csv` | Doble codificación LLM, árbitro y revisión final de Opus de las casillas dudosas (`aqpv pipeline`, 2026-10-25), con columna `version` de la pregunta: 2.250 filas. Sin `DUDOSO` en preguntas del test; quedan 12 en preguntas adoptadas fuera de él | No |
| `tests/*/test.toml` | Títulos, descripciones y `partidos_fuera`, propuestos por el agente; el 2026-11-22, `eleccion = "generales-2026"` en programas, Sumar fuera de programas y Frente Amplio fuera de votaciones | Que Frente Amplio entre solo en programas y que votaciones siga con los votos de Sumar, sí (2026-11-22) |
| `programas.csv` | El agente: URLs de los programas de 2023 buscadas por él (PSOE y Junts, copias en prensa); las del 29-N (2026-11-22), comprobadas en navegador una a una: 7 en la web del partido, PSOE, Junts y EH Bildu en su web de campaña, Podemos en copia de heraldo.es | Esperar a Junts antes de relanzar, sí; las URLs, no |
| `partidos.csv` (fila `frente-amplio`) | El agente (2026-11-22), a petición de una persona: color de frenteamplio.info, descripción factual | No |
| `tests/programas/preguntas/*.toml`, `seleccion.csv`, `efectos.csv` | Todo por el pipeline (`aqpv pipeline --test programas`, 2026-11-22) a partir de los programas del 29-N, desde cero. Lo de 2023 (75 preguntas, selección y efectos, con sus proposals) está en `data/archivo/generales-2023/programas/` | Archivar lo de 2023 en vez de borrarlo, sí |
| `votacion_iniciativa.csv`, `pruebas.csv` | Vacíos | — |
| `corrientes.csv` | El agente (2026-10-25), aplicando la regla de inclusión a una búsqueda web de organizaciones y sus declaraciones: 26, con la IV Internacional a petición de una persona | La regla, sí; la lista y las URLs, no |
| `eleccion.toml`, `paginas.toml` | El agente (2026-10-25), a petición de una persona: `generales-2026` para el 29-N, `min_preguntas = 2` | El id de la elección y el umbral, sí |
| `entradillas.csv` | `aqpv llm entradillas-temas` (Opus; rehechas el 2026-11-22 con los programas del 29-N) y `aqpv adopt --entradillas`: 20 temas, con su decisión en `proposals/entradillas_temas.jsonl`. Revisión editorial del agente (2026-11-23), a petición de una persona: en 17, partidos que faltaban o estaban mal en las listas, comprobados contra los efectos (respuesta con mayor efecto, única y documentada; los empates no se nombran); su `decision` empieza por «a mano» y `adopt` las conserva mientras no cambie su `entrada_sha` | Que el agente la hiciera, sí; cada cambio, no |
| `tests/*/efectos_corrientes.csv` | Doble codificación LLM, árbitro y revisión final de Opus de las dudosas (`aqpv pipeline`, 2026-10-25) para las 26 corrientes, con columna `version`: 5.850 filas en votaciones y 6.760 en programas. Sin `DUDOSO` en preguntas del test (20 y 25, de preguntas fuera); 11 preguntas de votaciones y 6 de programas sin postura de ninguna corriente | No |

**Revisión del agente (2026-10-18)**, a petición de una persona (en votaciones, ya
sustituida por la recodificación del 2026-10-25): las casillas `DUDOSO`
de los dos tests (65: 61 confirmadas y 4 cambiadas, con el motivo en la `nota`, que
empieza por "revisado por el agente"); las respuestas que puntúan casi igual (11 se
quedan: son posturas distintas que las pruebas no separan; 3 preguntas a
`excluidas.csv`); el contexto del aborto (coincide con la ley vigente); las
descripciones de `partidos.csv` (neutrales y factuales). Queda sabido y sin arreglar:
algunas citas de programas llevan espacios rotos por cómo codifica el PDF el texto
("MA YOR"). Una revisión de una persona sigue siendo deseable, empezando por los dos
tests de 10. Quien revise algo, que lo diga en la `nota` (efectos) o en un comentario
(preguntas) y actualice esta tabla.

### Partidos y candidaturas

`partidos.csv` lista **partidos parlamentarios**: aquellos cuyos votos y documentos
son las pruebas. El test compara con **candidaturas** (lo que aparece en la papeleta),
y no tienen por qué coincidir: para el 29-N, IU, Movimiento Sumar, Más Madrid, Comuns y
otras se presentan como Frente Amplio, y Podemos va por separado (salvo en Canarias y la
Comunitat Valenciana). Los votos de cada partido se mantienen separados siempre (Podemos
y Sumar han votado distinto).

Decisión del 2026-11-22: `frente-amplio` es una fila más de `partidos.csv`, sin
formaciones ni grupo (no tiene votos propios). Entra en el test de programas con su
programa, donde Sumar queda fuera (no tiene propio); en el de votaciones queda fuera y
los votos siguen siendo los de Sumar. Cada test lo dice en su `partidos_fuera`, que
respetan también los packs: añadir a alguien fuera de un test no cambia la entrada de
sus etapas LLM.

### Efectos: qué significa cada valor

La web es de opción múltiple: cada respuesta suma o resta afinidad a cada partido.
Una fila de `efectos.csv` es (pregunta, respuesta, partido):

| `valor` | Significa |
|---|---|
| `+2` | La respuesta coincide con la posición del partido |
| `+1` | Coincide en parte, o es compatible con su posición |
| `0` | Neutra para ese partido, o no consta su posición |
| `-1` | Se aleja de su posición |
| `-2` | Es contraria a su posición |

`confianza` es `documentada` (hay pruebas, y entonces `pruebas` no puede estar vacío)
o `estimada` (deducida sin fuente explícita: la web debe poder decirlo). `pruebas` son
referencias separadas por `|`: `congreso:<votación>` (se resuelve sola con título,
fecha, URL y lo que votó el partido) o un id de `pruebas.csv`.

Una fila que falta cuenta como 0. Un borrador puede tener huecos; una versión
publicada no: cada (pregunta, partido) necesita al menos una fila.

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

### Iniciativas y BOCG (`aqpv fetch iniciativas`)

Las votaciones por puntos de PNL y mociones solo dicen "Punto 3"; el texto está en el
Boletín Oficial de las Cortes Generales, serie D. Los datos abiertos del Congreso no
incluyen PNL ni mociones, así que se usa la web:

1. **Listado** de PNL de Pleno (162/…) y mociones (173/…) del buscador de iniciativas
   (mutable: se vuelve a pedir).
2. **Ficha** de cada iniciativa, que enlaza los boletines donde se publicó (inmutable).
3. **Texto íntegro** en HTML de cada boletín citado (inmutable): de ahí se extrae el
   bloque de cada expediente (texto presentado, enmiendas, texto aprobado). El HTML
   marca dónde empieza cada página impresa, que es la página del PDF del boletín
   (comprobado), y enlaza ese PDF.

`aqpv clean iniciativas` (después de `clean congreso`) enlaza cada votación con su
iniciativa por tipo, grupo autor y título: exacto, por similitud (≥ 0,9, sin empate) o
a mano en `curated/votacion_iniciativa.csv` (una votación basta para todos los puntos
del mismo expediente y día). Lista al final lo que no pudo enlazar.

Tablas: `iniciativas`, `votacion_iniciativa` (con `metodo` y `ratio`), `textos` (los
bloques de cada iniciativa, cada uno tras `[BOCG-…]` y con marcas `[Página N]`, y la URL
de su ficha) y `boletines` (el texto entero de cada boletín, con las mismas marcas, y la
URL de su PDF).

### Programas electorales (`aqpv fetch programas`)

`curated/programas.csv` decide qué documento cuenta como programa de cada partido en
cada elección (con su URL y una nota si es una copia o no es un programa completo).
Una fila sin URL es un partido sin programa propio (Podemos en 2023, que fue dentro de
Sumar; Sumar en 2026, dentro de Frente Amplio); `tests/programas/test.toml` lo deja
fuera de ese test (`partidos_fuera`). Qué elección usa el test lo dice `eleccion` en ese
mismo `test.toml`.

- `aqpv fetch programas`: un PDF por partido y elección, inmutable, con clave
  `<eleccion>/<partido>` en `raw/programas/`. Un programa nuevo (los del 29-N) es otra
  elección y otra clave: los de 2023 se conservan.
- `aqpv clean programas`: el texto de cada página (`clean/programas/paginas.parquet`),
  normalizado (NFKC, palabras partidas a final de línea unidas, espacios colapsados)
  para poder buscar citas literales.

Hoy: los programas del 29-N (`generales-2026`). ERC y Junts publicaron el suyo en
catalán y el BNG en gallego; las citas van en la lengua original y los resúmenes, en
castellano. El de Vox es corto (formato A5, unos 47.000 caracteres): tendrá menos
posturas. PSOE, Junts y EH Bildu están en su web de campaña (la de psoe.es es el mismo
PDF tras una protección antibots); el de Podemos es una copia de heraldo.es porque
podemos.info aún no lo enlazaba. Los de 2023 siguen en `raw/` y en
`posiciones_programas.jsonl` (sus claves empiezan por la elección).

**Posiciones** (`aqpv llm posiciones-programas`): para cada partido y tema, las
propuestas concretas de su programa (como mucho 12), cada una con un resumen neutral en
castellano, una **cita literal** y su página. El programa entero va como contexto
compartido, así que se cachea una vez por partido. La herramienta de entrega comprueba
cada cita contra el texto de esa página (o de la siguiente): si no está literal, el
modelo la corrige o la quita. `aqpv packs programas` las reparte en un pack por tema
(`packs/programas/<tema>.json`), con un id estable por propuesta
(`<partido>-<tema>-<n>`).

### Corrientes ideológicas

Además del resultado por partidos, la web puede dar un **perfil ideológico**: cuánto se
alinea el visitante con cada corriente, sobre las mismas preguntas. Las preguntas no
salen de las corrientes ni cambian por ellas.

**Fuente: cómo se describe cada corriente a sí misma**, su declaración de principios,
para que la interpretación sea nuestra lo menos posible. **Regla de inclusión** (la lista
no se elige a mano: entra lo que la cumpla, sea cual sea su peso electoral): una
organización transnacional, activa, de partidos o de militantes, con una declaración de
principios propia publicada en su web oficial. Una organización es un perfil: no se
agrupan (agrupar sería interpretar), aunque una corriente tenga varias. De cada una,
el texto que ella designa como sus principios, no sus manifiestos electorales; en
castellano si hay versión oficial.

Fuera, con su motivo (2026-10-25):

| Organización | Motivo |
|---|---|
| IDC-CDI, PDE (PNV, Junts), Pirate Parties International, Encuentro de Partidos Comunistas y Obreros, Volt | Sin declaración de principios (estatutos, manifiestos electorales o comunicados) |
| LIT-CI, CRP-CI | Lo que publican son resoluciones de coyuntura de su congreso |
| Now the People, Interlibertarians, EPIL, APF | Inactivas |
| ICOR, UIT-CI, CIT/ICL, Animal Politics EU, Internacional Humanista | No se pudo verificar que estén activas o que tengan declaración |
| Foro Madrid | La firman personas, no es una organización de partidos ni de militantes |

Ninguna publica sus textos con licencia abierta: como con los programas, la web solo
muestra citas breves con enlace al original.

- `aqpv fetch corrientes`: cada declaración (PDF o página web), una vez; una URL nueva en
  el CSV se vuelve a descargar.
- `aqpv clean corrientes`: el texto por páginas (`clean/corrientes/paginas.parquet`); una
  web es una página, sin scripts, menús, cabecera ni pie. Avisa de las capturas casi
  vacías (una web que se pinta con JavaScript).
- `aqpv llm efectos-corrientes` (`pipeline/src/aqpv/stages/corrientes.py`): para cada
  corriente y cada respuesta de las preguntas de los dos tests, un valor de -2 a +2 con
  un **nivel**: `explicita` (la declaración trata el asunto), `deducida` (la pregunta es
  un caso particular evidente de un principio general suyo; el codificador explica el
  paso) o `no_consta` (0). Siempre con cita literal, que la entrega comprueba. Doble
  codificación como en los efectos de partidos, con una diferencia: **una deducción
  solo cuenta si los dos codificadores la hacen y llegan al mismo valor**; si no, no
  consta, y el árbitro solo decide sobre lo explícito. Lo que el árbitro no ve claro
  lo decide la revisión final (Opus, `revision_corrientes`), con la misma regla: sin
  deducciones y, si el texto no lo muestra, no consta. Cada fila lleva la `version` de
  la pregunta y se adopta como los efectos de partidos.
- **Caché**: la etapa va por corriente y no por test. La declaración es el contexto
  compartido y las preguntas de los dos tests, los elementos, así que cada declaración
  se escribe en caché una vez por modelo y el resto de llamadas la leen.

En la web, dos métricas por corriente sobre las preguntas respondidas (las mismas que
se proponen para los partidos, ver `public/data/README.md`): **alineamiento**, dónde cae
la puntuación del visitante entre la peor y la mejor posible con esa corriente, y
**cobertura**, en cuántas de sus respuestas la corriente distingue entre respuestas.

## Etapas LLM

### Caché de prompts

La API cachea por **prefijo**: lo que se repite al principio de varias llamadas se cobra
a ~0,1x (medido con `claude -p`, que es lo que ejecuta el SDK por debajo: la segunda
llamada con el mismo system prompt de 13.000 tokens costó 12 veces menos). Pone un
punto de caché al final del system prompt y otro al final de la conversación; **no** pone ninguno intermedio (medido: con
"genérico + partido A" cacheado, "genérico + partido B" no reutiliza el genérico). Así
se reparte cada llamada (`pipeline/src/aqpv/llm.py`):

| Parte | Va en | Se cachea |
|---|---|---|
| Instrucciones de la etapa (`prompt.md`) | principio del system prompt | sí, en todas las llamadas de la etapa |
| Lo que comparten varios elementos (`_contexto`: el pack de un tema; mañana, el programa de un partido) | final del system prompt | sí, entre los elementos con el mismo contexto |
| Lo propio de cada elemento | el mensaje | no |

El ejecutor manda juntos los elementos con el mismo `_contexto` y lanza **primero un
lote por contexto** (escribe la caché) y después el resto en paralelo (la lee); lanzar
todo a la vez haría que cada llamada escribiera la suya. Al terminar informa de qué
parte de la entrada se leyó de caché y del coste estimado.

El esquema por partido ("instrucciones + programa del partido A" cacheado, y las 31
preguntas contra él) es para los programas del 29-N: ahí el contexto por partido es
grande y lo usan todas las preguntas. Para votaciones no compensa: las de una pregunta
ocupan poco y partir por partido multiplicaría las llamadas por 10.

### Modelos por etapa

`pipeline/modelos.toml` fija el modelo (y, si hace falta, el esfuerzo) de cada etapa.
**El modelo forma parte de la caché de la etapa: cambiarlo regenera todo lo de esa
etapa.** Criterio: el más barato que hace bien la tarea. Opus solo en la revisión
final, que decide lo que antes quedaba para una persona: pocas llamadas y las más
delicadas. Por ahora Sonnet también puntúa lo que redacta Sonnet (un modelo tiende a
aprobar su propio estilo); un juez de otro modelo queda para más adelante.

| Etapa | Modelo | Por qué |
|---|---|---|
| `temas-votaciones` | Sonnet (→ **Haiku** en la próxima regeneración) | Clasificar títulos cortos en una taxonomía cerrada es lo que Haiku hace bien, y sus fallos se amortiguan: en PNL y mociones manda `puntos-iniciativas`, y los packs solo usan votaciones útiles. No se cambia ya porque regeneraría 2.175 clasificaciones hechas |
| `puntos-iniciativas` | Sonnet | Lee boletines de hasta 40.000 caracteres con enmiendas y traducciones, y tiene que saber qué texto se votó y con qué numeración: comprensión larga y con trampas, donde Haiku fallaría más en `fiable` |
| `preguntas` | Sonnet | Redactar preguntas neutrales que dividan a los partidos, a partir del pack; las malas las filtra la puntuación |
| `puntuar-preguntas` | Sonnet | Aplicar una rúbrica |
| `reformular-preguntas` | Sonnet | Reescribir con restricciones de neutralidad; pocas llamadas (solo las suspendidas) |
| `agrupar-preguntas` | Sonnet | Una sola llamada con todo el banco (vocabulario de asuntos coherente): el coste es despreciable y agrupar mal tira preguntas buenas |
| `efectos-a` | Sonnet, esfuerzo bajo | Traducir posiciones de voto a -2..+2 es sencillo. Medido: con esfuerzo bajo, misma codificación en 29 de 30 casillas y 40 % menos coste |
| `efectos-b` | Haiku | El segundo codificador tiene que ser OTRO modelo para que el acuerdo signifique algo; Haiku basta para la tarea y sus errores salen como desacuerdos que ve el árbitro |
| `efectos-arbitro` | Sonnet | Solo ve los conflictos, con las dos razones y el pack delante |
| `posiciones-programas` | Sonnet | Leer un programa entero (hasta ~175.000 tokens) y elegir lo concreto; las citas las verifica la entrega |
| `efectos-corrientes-a`, `-b`, `-arbitro` | Sonnet, Haiku, Sonnet | Como los efectos de partidos: dos modelos distintos para que el acuerdo signifique algo, más aquí, donde una deducción solo cuenta si coinciden |
| `revision-preguntas`, `revision-efectos`, `revision-corrientes` | Opus | La revisión final: sustituye a la revisión de una persona antes de publicar. Solo ve lo dudoso o defectuoso (decenas de llamadas por test) |
| `entradillas-temas` | Opus | Texto que se publica sin que lo revise nadie; ~20 temas en 5 llamadas (2026-10-25: $1,96) |

## Lista de etapas

| Etapa | Entrada | Salida |
|---|---|---|
| `temas-votaciones` | `clean/congreso/votaciones` + `curated/temas.csv` | Temas, relevancia, si es procedimental y qué significa votar sí |
| `puntos-iniciativas` | `clean/iniciativas/*` + votaciones + `curated/temas.csv` | Lo mismo para cada votación de una PNL o moción, con el texto del BOCG; más el texto votado (cita literal comprobada, con `ocurrencia` si se repite) y si es `fiable` |

`puntos-iniciativas` va por iniciativa (todas sus votaciones en un elemento) para no
repetir un texto largo en cada punto. Para una votación que esté en las dos etapas,
manda la de `puntos-iniciativas`: vio el texto.

**El texto votado es una cita literal** (`pipeline/src/aqpv/citas.py`), porque la web
lo muestra como cita y enlaza a su página del boletín. La entrega comprueba cada
`texto_votado` contra el texto que recibió el modelo: cada trozo (el modelo marca con
`...` lo que se salta) tal cual, en orden y en un mismo bloque, sin contar saltos de
línea, marcas de página ni el estilo de comillas y guiones. Lo que contesta depende
de lo que encuentre, para no gastar contexto:

| La cita | Respuesta al modelo |
|---|---|
| No aparece | Hasta dónde coincide y cómo sigue el texto ahí |
| Aparece una vez | Aceptada |
| Aparece 2–5 veces (las enmiendas repiten los puntos) | Las ocurrencias numeradas, con boletín, página y 80 caracteres de contexto a cada lado: el modelo dice cuál se votó en `ocurrencia` |
| Aparece más de 5 veces | Cuántas y en qué páginas (hasta 10), sin contexto: que la alargue |

Los errores de una iniciativa se cortan a 6.000 caracteres; los que no caben se
anuncian y salen en la siguiente entrega. El modelo solo elige entre lo que ha visto;
que el navegador resalte la ocurrencia buena entre todas las del boletín (incluidas
las de otras iniciativas) lo resuelve `release` (ver abajo).

| `preguntas` | `packs/preguntas/<tema>.json` + lo que ya hay del tema | Candidatas por tema, por rondas hasta tener 50 aptas repartidas (con respuestas, las votaciones en que se apoyan y la división que capturan); en cada ronda, la mejora |
| `mejorar-preguntas` | candidatas, adoptadas y packs | Una nota por versión de cada pregunta, reformulaciones de las candidatas mejorables, y grupos de duplicados y asuntos (`agrupar`) |
| `efectos` | selección propuesta (`proposals/seleccion_preguntas.json`) + packs | Doble codificación (A y B), arbitraje de los conflictos, revisión final de las dudosas y la propuesta combinada en `proposals/efectos.csv` |
| `efectos-corrientes` | preguntas de los dos tests + `clean/corrientes/paginas.parquet` | Lo mismo por corriente (explícita, deducida o no consta, con cita comprobada), con su revisión final de dudosas, en `proposals/efectos_corrientes[_programas].csv` |
| `revision-preguntas` | preguntas con efectos codificados y defectos sin revisar + packs | Mantener, reescribir o excluir, con la razón (ver [Revisión final](#revisión-final-y-adopción)) |
| `entradillas-temas` | por tema, sus preguntas de los dos tests con el valor de cada respuesta para cada partido | Entradilla, descripción para buscadores y las afirmaciones que respaldan lo que dice de cada partido (ver [Páginas de tema](#páginas-de-tema)) |

`aqpv.significado` junta las dos primeras: para cada votación, la de
`puntos-iniciativas` si existe; si no, la de `temas-votaciones`.

### Un banco de preguntas por test

Generar, mejorar, agrupar, seleccionar, adoptar y codificar efectos funcionan igual en
los dos tests; lo que cambia es el **banco** (`pipeline/src/aqpv/banco.py`), que se
elige con `--test`:

| | `votaciones` | `programas` |
|---|---|---|
| Pack de cada tema | `packs/preguntas`: votaciones del Congreso | `packs/programas`: propuestas de cada partido con su cita |
| Una pregunta se apoya en | `votaciones` | `propuestas` |
| Un efecto cita | `congreso:<votación>` | `programa:<propuesta>` (en la web: el programa, la página y la cita) |
| "División" en la selección | el bando menor en sus votaciones | cobertura: qué parte de los partidos con programa se pronuncian en lo que cita |
| Etapas y proposals | los nombres de siempre (`preguntas`, `efectos_a`…) | con sufijo `_programas` |
| Prompts | los comunes | `prompts/<etapa>_programas/` si existe (generar, reformular, efectos y árbitro); puntuar y agrupar son comunes |

### De candidata a pregunta del test

```sh
uv run aqpv packs preguntas     # por tema, las 30 votaciones más útiles (determinista)
uv run aqpv llm preguntas       # rondas de generar + mejorar hasta 50 aptas repartidas
                                # -> data/proposals/preguntas.jsonl y preguntas.md
uv run aqpv select preguntas    # orden del test -> data/proposals/seleccion_preguntas.md
uv run aqpv adopt --seleccion   # copia las nuevas a curated y escribe seleccion.csv
```

`aqpv llm mejorar-preguntas` hace solo la mejora (sin generar): sirve tras editar a
mano una adoptada.

**La generación** (`pipeline/src/aqpv/stages/preguntas.py`) va por rondas, con una
sola idea: cubrir todos los temas por igual mientras tengan contenido.

1. La primera ronda pide 4 a cada tema, siempre igual (así no se regenera si cambia
   un listón). Antes de cada ronda siguiente se mejora todo lo que hay (abajo) y se
   cuentan las aptas de cada tema, adoptadas incluidas.
2. Cuota: la menor `c` tal que, si cada tema no agotado llegara a `c` aptas, habría 50
   en total. Con 20 temas y nada agotado, 3.
3. Los temas por debajo de la cuota reciben una ronda más: se le piden las que le
   faltan (+1 de margen, como mucho 4) y se le pasan las que ya tiene para que proponga
   asuntos distintos.
4. Un tema se agota cuando una ronda no le da ninguna apta nueva, o tras 4 rondas.
   Entonces la cuota de los demás sube y compensan.
5. Antes de cada ronda posterior a la primera se agrupa lo generado en las anteriores
   (sin las adoptadas, para que adoptar no cambie la entrada) y los asuntos con 3 o
   más aptas se pasan al generador como `asuntos_muy_cubiertos`: que busque otros.

Un tema no tiene por qué tener preguntas: si su contenido no da para ninguna apta, se
agota y ya está. El elemento de la ronda r de un tema es `<tema>#<r>`; para decidir la
ronda r solo cuenta lo de rondas anteriores, así que relanzar da el mismo plan y sale
todo de la caché.

**La mejora** (`pipeline/src/aqpv/stages/mejora.py`):

- **Puntuar**: cada VERSIÓN de cada pregunta (texto, contexto y respuestas) recibe una
  sola nota (claridad, neutralidad, **distinguibles**, relevancia de 1 a 5; si las
  respuestas son excluyentes), guardada con la clave `<id>@<hash del contenido>`.
  `distinguibles` mide si un votante ve a la primera qué separa cada respuesta de las
  demás; es un campo más de la misma llamada, que ve la pregunta con todas sus
  respuestas. Una versión que no cambia conserva su nota: relanzar no la mueve. Las
  adoptadas también se puntúan, sobre su texto actual: compiten con las candidatas, y
  una edición a mano se vuelve a puntuar sola.
- **Dos listones.** *Mejorable* (claridad, neutralidad o distinguibles < 4, o
  respuestas incompletas): se reformula. *Apta* (ninguna de las tres < 3): puede entrar
  en el test; lo demás no descarta, resta en la puntuación. Con un solo listón de 4, el
  juez (Sonnet, exigente: casi todo contexto con argumentos a favor y en contra le
  parece un 3 de neutralidad) dejaba 41 aptas de 219 y suspendía 29 de las 31
  adoptadas; con estos, 211.
- **Reformular**: una candidata mejorable se reescribe con los problemas señalados y
  el pack del tema. Es una versión nueva, así que se vuelve a puntuar. Como mucho 2
  reformulaciones, y de cada pregunta cuenta su MEJOR versión puntuada, no la última.
  Las adoptadas no se reformulan: se editan a mano.
- **Agrupar**: al final, una llamada con todas las aptas que marca las que preguntan lo
  mismo (`grupo`) y pone a cada una de 1 a 4 **asuntos**: etiquetas del asunto concreto
  del debate (`israel`, `otan`, `ingreso-minimo`), transversales a los temas. Una sola
  llamada para que el vocabulario sea coherente; no pone notas. Las etiquetas no se
  arrastran entre ejecuciones: cada agrupamiento las decide de nuevo.

**La selección** (`pipeline/src/aqpv/select.py`) es un algoritmo fijo: misma entrada,
misma selección. Da el ORDEN del test, y el test de N son las N primeras: una sola
regla para el corto (una por tema) y el de 50.

1. Descarta las que no están puntuadas o no son aptas, y las que no se apoyan en
   ninguna votación del pack. Las adoptadas, igual. Y las de
   `curated/tests/<test>/excluidas.csv`: preguntas que una revisión ha sacado del test,
   con su motivo (p. ej., dos respuestas que valen 0 para todos los partidos).
2. De cada grupo de duplicados se queda la de mejor puntuación (en empate, la adoptada).
3. Puntuación = (división + calidad + relevancia) / 3. División: en sus votaciones,
   el bando menor entre sí y no sobre la mitad de los partidos con datos. Calidad:
   (claridad + neutralidad + distinguibles + 5 si las respuestas son excluyentes y
   completas) / 20. Relevancia: la de la nota / 5. A una pregunta de solo dos
   respuestas (sí o no) se le resta 0,1: matiza menos, así que cede su sitio a otra del
   mismo tema con más posturas; si su tema no tiene otra, entra igual.
4. Round robin por temas con variedad de asuntos: en cada vuelta cada tema aporta una
   pregunta, y se elige una a una la de mayor puntuación *ajustada* entre los temas que
   aún no han aportado. Ajustada = puntuación − 0,1 por cada pregunta ya elegida que
   comparte un asunto con ella: la segunda sobre Israel baja puestos y la tercera más,
   aunque vengan de temas distintos. Hasta 50. Sin cupo fijo por tema: el que se queda
   sin aptas deja de aportar.

El `level` que ve la web sale de la posición y del número de temas T de la selección
(`release.niveles`): 1–T: T; T+1–50: 50. No se guarda en ningún sitio. El test corto es
la primera vuelta del round robin, una pregunta por tema; `aqpv release` lo comprueba
(un `seleccion.csv` editado a mano podría romperlo). Las preguntas que el test corto no
pregunta son las que la web ofrece con «Otra pregunta», del mismo tema.

Un pack elige, entre las votaciones útiles del tema (no procedimentales, relevancia
media o alta, con significado conocido), primero las del tema principal, luego las de
relevancia alta, luego las que más dividen a los partidos (el bando menor entre sí y
no) y luego las más recientes.

`adopt --seleccion` es la decisión de dar por buena la selección, y la toma (o la
autoriza) una persona. Copia a curated las preguntas nuevas (con un comentario de
procedencia; nunca sobrescribe una que ya esté) y escribe el orden en
`curated/tests/votaciones/seleccion.csv`, que se sustituye entero: la composición del
test se adopta en bloque. Una adoptada que la nueva selección deja fuera sale del test
pero se queda en curated (y sus efectos también).

Las 31 primeras preguntas adoptadas salieron de un flujo anterior (dos revisiones de
todo el conjunto y una sola vuelta de reformulación; commit `f46c4a5`); hoy compiten
con las demás con las notas del flujo actual.

**Las preguntas se congelan antes de codificar efectos**: `aqpv llm efectos` codifica
las de `seleccion.csv`, y una pregunta nueva solo cuesta codificar esa.

### Efectos: doble codificación

```sh
uv run aqpv llm efectos         # A + B + árbitro + revisión final -> data/proposals/efectos.csv y .md
uv run aqpv adopt --efectos     # lleva a curated/tests/<test>/efectos.csv lo propuesto
uv run aqpv release             # -> public/data/quiz-<test>.json
```

Codifica la selección PROPUESTA (`data/proposals/seleccion_preguntas.json`), en la
versión de cada pregunta que entraría, antes de adoptarla: así la comprobación de
defectos puede devolver una pregunta a la revisión final antes de que entre en el test
(ver [Revisión final](#revisión-final-y-adopción)).

1. **Dos codificadores independientes** (Sonnet y Haiku, mismo prompt, sin verse)
   puntúan cada (partido, respuesta) con valor, confianza, pruebas (votaciones del pack
   en que ese partido tiene posición) y una razón. La validación rechaza rejillas
   incompletas, pruebas que no están en el pack o en las que el partido no votó, y
   "documentada" sin pruebas.
2. **Comparación determinista** por casilla: mismo valor → acuerdo; diferencia de 1
   sin cambiar de signo → se queda el más cercano a 0 (el prudente); signo opuesto o
   diferencia ≥ 2 → conflicto.
3. **Árbitro**: decide los conflictos con el pack delante; si no lo ve claro lo marca
   `seguro: false`.
4. **Revisión final** (Opus): fija las que el árbitro no vio claras, con lo que dijeron
   A, B y el árbitro y el pack delante. Misma validación de pruebas.
5. La propuesta combinada lleva en `nota` de dónde sale cada valor ("acuerdo A/B",
   "diferencia leve (A=-1, B=0)", "árbitro…", "revisión final (A=…, B=…, árbitro=… sin
   estar seguro): …"; "DUDOSO, revisar: …" solo si la revisión final falló) y en
   `version` la versión de la pregunta (`preguntas.version`: hash de texto, contexto y
   respuestas).

`adopt --efectos` sincroniza pregunta a pregunta (`efectos.sincronizar`): de una
pregunta que está en la propuesta, una fila de curated se queda si es de la misma
versión y no es `DUDOSO` (así sobrevive una corrección a mano); si no, la sustituye la
propuesta, y las de otra versión que la propuesta ya no trae (respuestas que han
desaparecido) se quitan. Las preguntas que no están en la propuesta no se tocan. Una
fila sin `version` (de antes de esta columna) cuenta como de otra versión.

### Revisión final y adopción

Lo que antes quedaba para una persona lo decide Opus (`pipeline/src/aqpv/stages/revision.py`),
con solo lo que va en su entrada, y la pipeline lo adopta. Tres revisiones:

**Preguntas con defectos.** Hay defectos que solo se ven con los efectos codificados
(`pipeline/src/aqpv/defectos.py`, determinista):

- una respuesta que vale 0 para todos los partidos: elegirla no acerca ni aleja de
  ninguno;
- dos respuestas que, para cada partido, tienen el mismo signo y solo cambian en
  intensidad (+1 frente a +2): para el resultado son la misma postura. Pasar de 0 a +1
  en algún partido sí las distingue.

Por eso `aqpv pipeline` codifica la selección propuesta antes de adoptarla y, en bucle
(como mucho 3 vueltas): revisión final de lo defectuoso → puntuar las versiones nuevas
→ seleccionar → codificar. Opus decide por versión (`<id>@<hash>`, una sola vez):

| Decisión | Efecto |
|---|---|
| `mantener` | El defecto es legítimo (posturas que un votante distingue y las pruebas no separan): esa versión entra y la release no vuelve a avisar |
| `reescribir` | Una versión nueva (une o quita respuestas), que retira a las anteriores; se puntúa y se codifica en la vuelta siguiente. Una reescritura no se puede reescribir otra vez: solo mantener o excluir, así que el bucle termina |
| `excluir` | Sale del test (`select` la descarta) y entra la siguiente |

`select` descarta además una versión con defectos que aún no se ha revisado (solo pasa
si una revisión falla o se acaban las vueltas; la pipeline lo avisa).

**Casillas dudosas** de los efectos y de las corrientes: las que el árbitro marcó como no
`seguro`. Ver [Efectos](#efectos-doble-codificación) y [Corrientes](#corrientes-ideológicas).

**Adopción.** Al final de cada test, `adopt --seleccion` copia las preguntas nuevas,
reescribe las adoptadas que la revisión reescribió (con la decisión en un comentario
`# Revisión final (<id>@<hash>): …` y los comentarios de procedencia que ya tenían) y
añade a `excluidas.csv` las que excluyó; `adopt --efectos` y `adopt
--efectos-corrientes` sincronizan por versión (arriba).

**La traza.** Cada decisión queda en `data/proposals/revision_{preguntas,efectos}[_programas].jsonl`
y `revision_corrientes.jsonl` (salida, modelo, hash del prompt y de la entrada); la
entrada revisada (el «antes», sin el pack, que ya está en `data/packs/`), en
`<etapa>.entradas.json`; y todo junto, legible, en
`data/proposals/revision[_programas].md`. Para auditar algo publicado: su `nota` o
comentario → la decisión → el prompt (`pipeline/prompts/revision_*`).

## Actualizar y sacar una versión

Todo de una vez, sin supervisión:

```sh
cd pipeline
uv run aqpv pipeline                  # fuentes -> ... -> public/data/quiz-<test>.json
uv run aqpv pipeline --sin-descargas  # igual, sin volver a mirar las fuentes
uv run aqpv pipeline --test programas # solo ese test (más las corrientes y la release)
```

Es idempotente: relanzarla solo descarga y manda al LLM lo nuevo o lo cambiado, y un
paso que falla la para sin perder lo hecho. Lo que hace (`pipeline/src/aqpv/pipeline.py`):

```sh
# Fuentes (los fetch se saltan con --sin-descargas)
aqpv fetch congreso && aqpv clean congreso
aqpv fetch iniciativas && aqpv clean iniciativas
aqpv llm temas-votaciones && aqpv llm puntos-iniciativas && aqpv packs preguntas
aqpv fetch programas && aqpv clean programas
aqpv llm posiciones-programas && aqpv packs programas
# Cada test: banco, bucle de revisión final y adopción
aqpv llm preguntas --test <test>
#   hasta 3 vueltas: revisión final de defectuosas, mejorar, agrupar, select, llm efectos
aqpv adopt --seleccion --test <test> && aqpv adopt --efectos --test <test>
# Corrientes (los dos tests a la vez), entradillas de las páginas de tema y release
aqpv fetch corrientes && aqpv clean corrientes && aqpv llm efectos-corrientes
aqpv adopt --efectos-corrientes --test votaciones && aqpv adopt --efectos-corrientes --test programas
aqpv llm entradillas-temas && aqpv adopt --entradillas
aqpv release
```

Cada paso se puede lanzar suelto para depurar (`aqpv llm revision-preguntas` es la
revisión final de preguntas sola).

**Cambiar de programas** (hecho el 2026-11-22, de 2023 al 29-N) regenera las preguntas
del test de programas, no solo sus efectos:

1. Filas nuevas en `curated/programas.csv` y `eleccion` en
   `tests/programas/test.toml`; con eso cambian las posiciones, los packs y la entrada
   de cada tema.
2. Archivar lo del test anterior, porque las adoptadas cuentan para la cuota y la
   selección, y los ids de propuesta (`<partido>-<tema>-<n>`) se repiten entre
   elecciones: `git mv` de `curated/tests/programas/{preguntas/*.toml,seleccion.csv,
   efectos*.csv}` y de los `proposals/*_programas*` (salvo `posiciones_programas.jsonl`)
   a `data/archivo/<elección anterior>/programas/`.
3. `aqpv fetch programas` y `aqpv pipeline --sin-descargas --test programas`.

Las páginas de tema y sus entradillas no necesitan nada: release las rehace y la etapa
solo repaga los temas que cambian.

Y para la web:

```sh
uv run aqpv release                    # borrador -> public/data/quiz-<test>.json
uv run aqpv release --test votaciones  # solo ese test
uv run aqpv release --version 2026.11  # además congela data/release/2026.11/
```

`public/data/quiz-<test>.json` (uno por test) es **el
límite entre el pipeline y la web**: la web no sabe nada del pipeline. Formato en
`public/data/README.md`. Las preguntas van en el orden de `seleccion.csv`; la release
añade a cada una su `level` y a cada respuesta un campo opcional `evidence` (confianza
y fuentes por partido). También avisa de los defectos de las preguntas
(`aqpv.defectos`) que la revisión final no ha decidido mantener, y de los efectos
codificados para otra versión de la pregunta: los dos piden relanzar la pipeline. Un
test sin preguntas no genera fichero.

Las fuentes van una vez, en `sources`, con la referencia de `efectos.csv` como id; la
evidencia las cita por id (antes cada votación se repetía unas 23 veces). Una votación
lleva qué votó cada partido, la ficha de su iniciativa y, de `aqpv.significado`, qué
significaba votar sí. Si es de una PNL o moción, además el texto votado y un enlace al
PDF del boletín en su página, con un *text fragment* que Chrome resalta (Firefox solo
abre la página). El navegador resalta la PRIMERA coincidencia del documento, así que
la release añade palabras de la cita y, si hace falta, contexto delante o detrás (sin
comillas ni rayas: el PDF no pone las mismas que el HTML) hasta que la primera sea la
buena; si no lo consigue, el enlace se queda en la página. Las citas de programas llevan el
mismo enlace: se buscan en el texto del programa (`clean/programas`) como se
comprobaron, sin distinguir mayúsculas, comillas ni espacios, en su página o la
siguiente. La cita sale del registro de
`puntos-iniciativas` solo si su entrada sigue siendo la misma (mismo `input_sha`); si
no, la release la deja fuera y avisa de que hay que relanzar la etapa.

### Páginas de tema

Con los dos tests, `release` escribe también lo que la web necesita para generar una
página por tema con una sola plantilla (`pipeline/src/aqpv/temas.py`; formato en
`public/data/README.md`, esquemas en `pipeline/schemas/`):

- `public/data/elecciones.json`: las elecciones con páginas y la vigente.
- `public/data/<elección>/temas.json`: el índice.
- `public/data/<elección>/temas/<tema>.json`: una página por tema con alguna pregunta.

Las páginas dicen lo mismo que los tests: salen de los quiz recién construidos. Cada
respuesta lleva la postura de todos los partidos del test, en el orden de
`partidos.csv` (`not_stated` si no consta), con sus fuentes ya resueltas. Así todas
las páginas tienen la misma forma y la plantilla no tiene casos especiales.

**URLs (decisión del 2026-10-25).** La web sirve la elección vigente en
`/temas/<tema>` y cada elección en `/<elección>/temas/<tema>`, con canónica a
`/temas/<tema>` mientras es la vigente. Al pasar a otra elección se cambia
`curated/eleccion.toml`: la carpeta de la anterior se queda como archivo (release no
la toca) y `elecciones.json` la sigue listando. Release solo borra páginas de la
elección vigente que ya no se generan.

**Indexable.** Un tema es indexable si tiene `min_preguntas` (`curated/paginas.toml`)
en algún test. No hay que aprobar nada a mano (decisión del 2026-10-25): la pipeline
deja las páginas listas para publicar, como el resto de los datos, y una persona las
revisa después buscando cosas raras.

**`updated`** es la fecha en que cambió el contenido del tema: release compara la
huella con la de la página ya publicada y, si es la misma, conserva la fecha. Sirve
para el `lastmod` del sitemap y para el «actualizado el…» de la página. Es lo único no
determinista de la release.

**Entradillas** (`aqpv llm entradillas-temas`, `pipeline/src/aqpv/stages/entradillas.py`).
Por tema, un párrafo de 50 a 110 palabras y una descripción para buscadores de 80 a 160
caracteres. Las escribe Opus a partir solo de las preguntas y los valores del tema. Cada
cosa que el texto atribuye a un partido va además como afirmación estructurada
(test, pregunta, respuesta, apoya o rechaza), y la entrega comprueba, devolviéndole los
errores al modelo:

- longitudes, un solo párrafo, texto plano y sin partidos en la descripción;
- que cada afirmación cuadre con los valores: `apoya` pide +2 y `rechaza` -2 (un ±1,
  «en parte», no basta para afirmarlo), y nunca un valor estimado;
- que cada partido nombrado tenga una afirmación válida;
- que no use etiquetas que no salen de la entrada (izquierda, derecha, gobierno,
  nacionalista…), salvo si aparecen en las preguntas.

Lo que no comprueba: que cada frase concreta corresponda a su afirmación. Solo que
cada partido nombrado tenga al menos una afirmación válida.

`adopt --entradillas` las lleva a `curated/entradillas.csv` con la huella de su
entrada; release solo usa una entradilla si esa huella es la del contenido actual del
tema, y si no avisa. Como toda etapa, relanzarla solo manda los temas que cambiaron.

Lo que cambió aparece como diff en git: manifiestos (qué capturas nuevas hay),
proposals (qué dice ahora el LLM) y, tras adoptar, curated. Una release congela los
`quiz-<test>.json` en `data/release/<versión>/` junto a `fuentes.json` (la huella de
cada manifiesto de raw usado) y `raw.tar.xz` (el contenido de raw, como asset de la
GitHub Release); el diff de curated entre dos releases son las notas de la versión.
Una versión publicada necesita, en cada test que incluya, todos los efectos y como
mucho 50 preguntas; `--test` deja fuera el que no esté listo.

## Licencias

Datos del Congreso: datos abiertos de reutilización. Al incorporar otras fuentes,
revisar su licencia antes (CongresoAbierto CC BY 4.0; HowTheyVote ODbL, share-alike;
CHES y Manifesto, uso académico con cita).

Programas electorales: documentos públicos de cada partido. La web solo muestra citas
breves con enlace a la página del original (derecho de cita); los PDF no se
redistribuyen (`raw/` no va en git, y `raw.tar.xz` de una release los lleva solo para
reproducir el pipeline).
