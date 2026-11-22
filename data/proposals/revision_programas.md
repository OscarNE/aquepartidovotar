# Revisión final: test programas

Generado por la pipeline (`aqpv pipeline`); no editar. Cada decisión la toma Opus con solo lo que va en su entrada; su registro completo está en `data/proposals/revision_preguntas_programas.jsonl`, `revision_efectos_programas.jsonl` y `revision_corrientes.jsonl`.

## Preguntas con defectos en sus efectos

### `economia-impuesto-banca-energeticas@174e354019928e85`: reescribir

Por qué: «permanentes» y «permanentes-con-exenciones» tienen el mismo signo para todos los partidos. Las exenciones de ERC (erc-economia-3) son un matiz dentro de la misma postura que frente-amplio-6, podemos-1, bildu-1/3 y bng-5. Uno ambas respuestas.

Antes:

**¿Debería haber impuestos permanentes sobre los beneficios de la banca y las grandes energéticas?**

_Estos gravámenes se crearon como extraordinarios; su continuidad aumenta la recaudación pero afecta a los beneficios de esos sectores._

- `permanentes`: Sí, mantenerlos de forma permanente y reforzarlos.
- `permanentes-con-exenciones`: Sí, permanentes, pero con exenciones para quien invierta en transición energética.
- `no-nuevos`: No, no deben existir; es preferible bajar la carga fiscal de la energía.

- Defecto: las respuestas «permanentes» y «permanentes-con-exenciones» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería haber impuestos permanentes sobre los beneficios de la banca y las grandes energéticas?**

_Estos impuestos se crearon como extraordinarios. Hacerlos permanentes aumenta lo que recauda el Estado, pero reduce los beneficios de esos sectores._

- `permanentes`: Sí, deberían ser permanentes, aunque tengan algunas exenciones.
- `no-nuevos`: No, es preferible bajar los impuestos que pagan la energía y sus empresas.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-11-22T22:09:04+00:00</sub>

### `educacion-tasas-universitarias@d183e7bc83fe3b8b`: reescribir

Por qué: «becas-derecho» y «mejorar-becas» tienen el mismo signo para todos (PP, Vox, Junts +; Podemos −). Las uno: beca como derecho (pp-educacion-7) y mejora de becas (vox-educacion-4) son la misma postura. Se mantienen gratuidad total (podemos-educacion-6) y del primer curso (psoe-educacion-5).

Antes:

**¿Cómo debería financiarse el acceso a la universidad pública para el alumnado?**

_Reducir tasas aumenta el gasto público; las becas lo concentran en quien las necesita._

- `gratuidad-total`: Matrícula gratuita para todo el alumnado en grado, máster y doctorado.
- `gratuidad-primer-curso`: Matrícula gratuita solo en el primer curso de grado.
- `becas-derecho`: Mantener las matrículas y garantizar una beca como derecho a quien la necesite y apruebe.
- `mejorar-becas`: Mejorar el sistema de becas actual sin cambios en la matrícula.

- Defecto: las respuestas «becas-derecho» y «mejorar-becas» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Cómo debería financiarse el acceso a la universidad pública para el alumnado?**

_Reducir las tasas aumenta el gasto público para todo el alumnado; las becas lo concentran en quien las necesita._

- `gratuidad-total`: Matrícula gratuita para todo el alumnado en grado, máster y doctorado.
- `gratuidad-primer-curso`: Matrícula gratuita para todo el alumnado solo en el primer curso de grado.
- `reforzar-becas`: Mantener las matrículas y reforzar las becas para quien las necesite.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-11-22T22:12:33+00:00</sub>

### `institucional-monarquia-modelo@2eb6846dba9bd6b0`: reescribir

Por qué: Los programas solo separan mantener la monarquía o ir hacia la república (frente-amplio-1, podemos-1, erc-1). Las parejas mantener-actual/mantener-reformada y referendum/republica tienen el mismo signo en todos los partidos, así que las uno.

Antes:

**¿Qué debería pasar con la monarquía como forma de Jefatura del Estado?**

_La Constitución establece la monarquía parlamentaria como forma política del Estado. Modificar aspectos de la Jefatura del Estado exigiría una reforma constitucional._

- `mantener-actual`: Mantener la monarquía tal y como está regulada actualmente en la Constitución
- `mantener-reformada`: Mantener la monarquía, eliminando la inviolabilidad del Rey y reforzando la transparencia de la Casa Real
- `referendum`: Convocar un referéndum para que la ciudadanía elija entre monarquía y república
- `republica`: Sustituir la monarquía por una república con Jefatura del Estado elegida

- Defecto: las respuestas «mantener-actual» y «mantener-reformada» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura
- Defecto: las respuestas «referendum» y «republica» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué debería pasar con la monarquía como forma de Jefatura del Estado?**

_La Constitución establece la monarquía parlamentaria como forma política del Estado. Cambiar la forma de la Jefatura del Estado exigiría una reforma constitucional._

- `mantener-monarquia`: Mantener la monarquía, con los ajustes que se consideren oportunos
- `republica`: Avanzar hacia una república, con un referéndum y una Jefatura del Estado elegida

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-11-22T22:09:10+00:00</sub>

### `lgtbi-familias-filiacion@751f5c3c59dd8ce0`: reescribir

Por qué: Las dos respuestas de reforma tienen el mismo signo para todos. Ninguna propuesta separa filiación de reproducción asistida: frente-amplio-lgtbi-4 une ambas, erc-lgtbi-2 y podemos-lgtbi-5 van en la misma línea. Se unen y se mantiene la opción de conservar las normas (psoe-lgtbi-4, junts-lgtbi-3).

Antes:

**¿Qué debería hacer el Estado respecto a cómo reconoce la ley a las distintas formas de familia, como las parejas del mismo sexo o las familias con personas trans?**

_Afecta a quién se reconoce legalmente como madre o padre de un menor, a las ayudas y prestaciones para las familias y al acceso a los tratamientos de reproducción asistida en la sanidad pública._

- `mantener-normas`: Mantener las normas actuales sobre familia, sin cambios, y garantizar que se apliquen en todo el país.
- `reformar-solo-reconocimiento`: Cambiar las normas para igualar a todas las familias en filiación y prestaciones, sin modificar quién accede a la reproducción asistida pública.
- `reformar-y-ampliar-reproduccion`: Hacer esos cambios y, además, abrir la reproducción asistida pública a lesbianas, bisexuales y personas trans que puedan gestar.

- Defecto: las respuestas «reformar-solo-reconocimiento» y «reformar-y-ampliar-reproduccion» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué debería hacer el Estado respecto a cómo reconoce la ley a las distintas formas de familia, como las parejas del mismo sexo o las familias con personas trans?**

_Afecta a quién se reconoce legalmente como madre o padre de un menor, a las ayudas y prestaciones para las familias y al acceso a los tratamientos de reproducción asistida en la sanidad pública._

- `mantener-normas`: Mantener las normas actuales sobre familia, sin cambios, y garantizar que se apliquen en todo el país.
- `reformar-normas`: Cambiar las normas para igualar a todas las familias en filiación, prestaciones y acceso a reproducción asistida pública.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-11-22T22:09:03+00:00</sub>

### `vivienda-control-alquileres@7470ad065db972b3`: reescribir

Por qué: «sin-limites-mas-oferta» e «incentivos-fiscales» tienen el mismo signo para todos los partidos. PP, Vox y Junts proponen a la vez quitar zonas tensionadas (pp-vivienda-2, vox-vivienda-1, junts-vivienda-7) y deducciones (pp-vivienda-7, junts-vivienda-3). Por eso las uno en una sola respuesta.

Antes:

**¿Qué debería hacer la ley con los precios del alquiler?**

_Quienes defienden limitar los precios sostienen que protege a los inquilinos de subidas que no pueden asumir; quienes se oponen sostienen que reduce la oferta de pisos disponibles. Las propuestas difieren en si los límites se aplican en todas partes, solo en ciertas zonas o en ninguna._

- `limite-general`: Fijar por ley una rebaja o un tope de los precios del alquiler en general.
- `limite-zonas-tensionadas`: Limitar por ley las subidas solo en las zonas declaradas tensionadas.
- `sin-limites-mas-oferta`: No fijar límites de precio y eliminar las zonas tensionadas para ampliar la oferta.
- `incentivos-fiscales`: No fijar límites de precio y dar deducciones fiscales a inquilinos y propietarios.

- Defecto: las respuestas «sin-limites-mas-oferta» y «incentivos-fiscales» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué debería hacer la ley con los precios del alquiler?**

_Quienes defienden limitar los precios sostienen que protege a los inquilinos de subidas que no pueden asumir; quienes se oponen sostienen que reduce la oferta de pisos disponibles. Las propuestas difieren en si los límites se aplican en todas partes, solo en ciertas zonas o en ninguna._

- `limite-general`: Fijar por ley una rebaja o un tope de los precios del alquiler en general.
- `limite-zonas-tensionadas`: Limitar por ley las subidas solo en las zonas declaradas tensionadas.
- `sin-limites`: No limitar precios, eliminar las zonas tensionadas y dar deducciones fiscales al alquiler.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-11-22T22:09:03+00:00</sub>

## Casillas dudosas de los efectos

| Elemento | Partido / respuesta | Valor | Por qué |
|---|---|---|---|
| `defensa-otan-permanencia` | frente-amplio / complementar | -1 | No habla de salir de la OTAN, pero rechaza el 5 % OTAN, quiere reducir el gasto militar y desmilitarizar: se aleja de reforzar la defensa común. |
| `economia-impuestos-grandes-fortunas` | podemos / mas-rentas-capital | -1 | Sube tipos del capital (coincide en parte), pero propone impuesto estatal permanente a grandes fortunas, justo lo que la respuesta excluye: se aleja. |
| `economia-intervencion-precios` | bng / bajar-impuestos | +0 | Propone rebajar el IVA de forma permanente, pero también un precio máximo de los carburantes, contra el «no fijar precios». Postura mixta: valor prudente. |
| `economia-intervencion-precios` | frente-amplio / limites-temporales | -1 | Da a la CNMC poder legal para fijar precios máximos en sectores estratégicos, sin limitarlo a emergencias; va más allá de lo temporal. |
| `educacion-tasas-universitarias` | psoe / gratuidad-total | +1 | Impulsa matrícula gratuita, pero solo en primer curso de grado: coincide en parte. No propone extenderla a máster ni doctorado, tampoco la rechaza. |
| `igualdad-leyes-violencia-genero` | bildu / derogar-sustituir | -1 | No habla de derogar. Quiere penalizar la violencia vicaria y combatir el negacionismo, lo que presupone mantener el marco. Se aleja; no consta oposición explícita. |
| `igualdad-leyes-violencia-genero` | frente-amplio / derogar-sustituir | -1 | Refuerza presupuesto y medidas específicas contra la violencia machista, lo que presupone el marco vigente. No habla de derogar: se aleja sin oposición explícita. |
| `igualdad-leyes-violencia-genero` | pnv / derogar-sustituir | -1 | Pide cumplir íntegramente el Pacto de Estado y regular la violencia vicaria, lo que implica mantener las leyes. No rechaza derogar explícitamente: se aleja. |
| `igualdad-paridad-listas` | podemos / cremallera-minimo | +0 | Pide la mitad exacta de puestos en todos los niveles; no menciona la cremallera ni más mujeres seguidas. Ambiguo: ni coincide ni se opone. |
| `inmigracion-menores-no-acompanados` | junts / reparto-obligatorio | +0 | Acepta un reparto condicionado al esfuerzo de Cataluña y con compensación; no dice nada de obligatoriedad ni de fondo estatal. Ambiguo: valor prudente. |
| `inmigracion-regularizacion` | psoe / sin-regularizar | +0 | Ninguna propuesta del PSOE trata la regularización de quien entró irregularmente; simplificar trámites y contratar en origen no basta para deducir oposición. Prudente: 0. |
| `medio_ambiente-calendario-nuclear` | junts / eliminar-calendario | +0 | Ambiguo: revisaría el calendario catalán solo si fallara el suministro. No pide eliminarlo ni alargar la vida útil en general. Prudente: 0. |
| `medio_ambiente-ritmo-climatico` | bildu / mantener | +0 | Pide revisar al alza el PNIEC y adelantar la descarbonización a 2045: no rebaja, pero rechaza quedarse en lo vigente. Ambiguo, 0 prudente. |
| `medio_ambiente-ritmo-climatico` | erc / mantener | +0 | Sus metas (65 % en 2030, 95 % en 2040) superan las vigentes: no rebaja, pero va más allá. Ambiguo, 0 prudente. |
| `medio_ambiente-ritmo-climatico` | junts / ralentizar | -1 | Mantiene más del 55 % en 2030 y neutralidad antes de 2050; revisar el calendario nuclear no alarga la descarbonización. |
| `medio_ambiente-ritmo-climatico` | podemos / mantener | +0 | Su mínimo del 55 % en 2030 coincide con lo vigente, pero aspira al 65 % y a la neutralidad en 2040. Ambiguo, 0 prudente. |
| `seguridad_justicia-ley-mordaza` | erc / sustituir | +1 | Pide derogar la ley y revisar el marco normativo, pero no promete explícitamente una ley nueva; encaje parcial y prudente. |
| `seguridad_justicia-ley-mordaza` | podemos / derogar | -1 | Coincide en derogar, pero promete una nueva regulación garantista, contraria a 'no sustituirla'; se aleja. |
| `seguridad_justicia-prision-permanente` | pp / mantener | -1 | Propone ampliarla a quien oculte el cadáver y a reincidentes sexuales; limitarla a los mismos delitos se aleja, aunque no es contrario como suprimirla. |
| `seguridad_justicia-prision-permanente` | vox / mantener | -1 | La propuesta es ampliar la prisión permanente revisable; dejarla para los mismos delitos se aleja, aunque conserva la pena. |
| `social-ayuda-crianza` | psoe / universal-fija | -1 | Propone prestación universal, pero redistributiva y con más protección a renta baja: rechaza la cuantía igual sea cual sea la renta. Encaja con universal-complemento. |
| `social-ingreso-minimo-acceso` | podemos / ampliar-cobertura | -1 | Quiere potenciar el IMV, pero para convertirlo en renta universal incondicionada; eso choca con mantener la condición de renta, aunque coincide en ampliar. |
| `territorial-lenguas-administracion` | psoe / uso-y-requisito | +0 | Apoya uso cooficial en Cortes y AGE territorial, no en todo el Estado; nada sobre exigir lengua a jueces: silencio, no oposición. Valor prudente. |
| `trabajo-cuota-autonomos` | erc / porcentaje-beneficio | -1 | Propone cuotas según ingresos reales pero con tramos progresivos, justo lo que esta respuesta descarta ('sin escalones'); comparte solo la progresividad. |
| `trabajo-jornada-laboral` | bildu / 37-5 | +1 | Propone 32 horas o cuatro días sin bajar salario; 37,5 va en la misma dirección pero se queda corto. Coincide solo en parte. |
| `trabajo-jornada-laboral` | erc / 32-30 | +0 | Propone 37,5 horas. No dice nada de 32 o 30 horas: no lo plantea ni se opone. Neutral, por prudencia. |
| `trabajo-jornada-laboral` | podemos / 37-5 | +1 | Plantea empezar con 35 horas y llegar a 30; 37,5 va en su dirección pero es mucho menos ambicioso. Coincide en parte. |
| `ue_exterior-israel-medidas` | bildu / sanciones-selectivas | -1 | Propone aislar por completo a Israel y romper el tratado UE-Israel, cerca de la ruptura; no menciona los dos Estados. Se aleja de las sanciones selectivas. |
| `ue_exterior-israel-medidas` | bng / sanciones-selectivas | +0 | Solo condena a Israel y reconoce a Palestina; no habla de sanciones ni de dos Estados. Valor prudente. |
| `ue_exterior-israel-medidas` | erc / sanciones-selectivas | +0 | Pide embargo y suspender el acuerdo UE-Israel: va en la misma dirección pero más lejos; no menciona dos Estados. Ambiguo, valor prudente. |
| `ue_exterior-israel-medidas` | frente-amplio / sanciones-selectivas | +0 | Embargo y denuncia del acuerdo UE-Israel: misma dirección pero más duro; no menciona dos Estados. Ambiguo, valor prudente. |
| `ue_exterior-israel-medidas` | podemos / sanciones-selectivas | -1 | Propone romper relaciones con Israel, embargo total y descolonización palestina, no dos Estados con sanciones selectivas. |
| `ue_exterior-ucrania-apoyo` | bng / ayuda-con-diplomacia | +0 | Mixto: coincide en salida negociada, pero cesar el envío de armas choca con mantener la ayuda; no se pronuncia sobre otra ayuda. Valor prudente. |

