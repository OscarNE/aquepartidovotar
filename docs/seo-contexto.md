# Contexto y punto de reentrada: expansión SEO

Actualizado: 23 de noviembre de 2026. Leer junto con
[la arquitectura propuesta](seo-architecture.md).

## ⚠️ Antes de publicar la v0.1: falta, y no es diseño

El diseño de la v0.1 está hecho (rama `cayi`). **No publicar sin cerrar esto**, que
corresponde a la persona titular del proyecto y a quien lleve lo legal:

1. **Datos legales reales.** Titular, NIF, domicilio y correo son de prueba en
   `webpage/legal.ts` («Nombre Example Example», «11111111?», «Calle Example 1, 11111
   ????», «contacto@example.com»). Salen en el pie, Contacto, Aviso legal y Privacidad.
   Cada `pnpm build` avisa mientras queden («Aviso: datos legales de prueba sin
   sustituir…»). Al ponerlos, `pending: false`.
2. **Revisión jurídica** de Aviso legal, Privacidad y Cookies: son borradores. En
   especial, confirmar que guardar en el navegador (localStorage) solo la preferencia de
   tema (claro/oscuro), el idioma (`language`) y las marcas `coach-seen`, `context-hint-seen` y `swap-coach-seen` (ya vio las
   indicaciones del resultado o del test; ReviewCoach.tsx, Quiz.tsx, SwapCoach.tsx) no exige banner ni consentimiento (en principio exento: son
   funcionales y no salen del dispositivo) y si el alojamiento
   (CloudFront/WAF) guarda registros de acceso y cuánto tiempo: lo que diga Privacidad
   debe coincidir.
3. **Nada de recoger respuestas** (estadísticas, envío de datos): son opiniones
   políticas, categoría especial (ver `docs/proteccion-datos.md`). Hoy no se envía nada.
4. **Servidor de producción**: rutas limpias hechas (`infra/lib/clean-urls.ts`, una
   CloudFront Function: `/temas/vivienda/` sirve su `index.html`, y `…/index.html` o la
   carpeta sin barra redirigen, 301, a la dirección limpia). Falta la página 404.
5. **Indexación**: desde el 2026-11-23 se indexan la portada, `/test/`, el índice
   `/temas/` y las páginas de tema vigentes; `dist/sitemap.xml` y `dist/robots.txt` salen
   del prerender con esas mismas páginas. Metodología, Fuentes y las legales siguen con
   `noindex` hasta revisarlas.

## Intención de la persona propietaria

¿A qué partido votar? compara elecciones entre soluciones políticas concretas con
programas electorales y votaciones del Congreso; no se basa en escalas de acuerdo.
Los resultados deben ser explicables y respaldados por fuentes. Se quiere ampliar
la web con información útil y verificable que conduzca al test de forma natural.

Identidad: mobile-first, monocromática, colores de partidos y cubo geométrico
animado como símbolo de la portada. Conservar esa identidad al ampliar contenido.
Se desean estadísticas agregadas de participación, sin nombres, con transparencia
y privacidad. Ese deseo no equivale a que la recogida esté implementada o autorizada
como parte de los cambios de SEO.

La petición más reciente es dejar un sketch para retomarlo cuando esté disponible
la información necesaria y documentar observaciones para cualquier agente.

## Lo que está hecho

- Prerender de la portada mediante React y Vite durante `pnpm build`.
- Hidratación del mismo componente; preferencias del navegador tras el primer render.
- Metadatos específicos de portada, canónica y metadatos sociales.
- Propuesta técnica en `docs/seo-architecture.md`, basada en inspección de los JSON
  y del stack de infraestructura. No es un informe de la web pública desplegada.
- Boceto visual estático y navegable en `webpage/SeoSketch.tsx`, con estilos en
  `webpage/seo-sketch.css`. `webpage/prerender.tsx` lo renderiza y
  `scripts/prerender.mjs` lo escribe en `dist/boceto-seo/index.html`.

## Cómo abrir y editar el boceto

Ejecutar `pnpm build` (o `pnpm check`) y abrir el HTML generado. Puede abrirse como
fichero para revisar el diseño; el enlace a `/` necesita un servidor de la web.
Con el preview de Vite, visitar `/boceto-seo/index.html` en el puerto que indique.
No fijar un puerto nuevo ni crear otro servidor permanente para este boceto.
El dev server no genera el boceto: regenerarlo después de editar el componente.

Las seis vistas están en un único documento con navegación por anclas. Las rutas
impresas son el destino futuro, no rutas ya implementadas. La portada se representa
mediante un esquema y un enlace a la portada real; no se ha sustituido su cubo.
No hay datos políticos inventados ni atribuciones provisionales a partidos.

El boceto no requiere JS, lleva `noindex, nofollow`, no se enlaza desde la portada
pública y no se incluye en un sitemap. No contiene información privada: noindex
no es control de acceso. El build lo incluye en dist y el publicador actual subiría
ese fichero si se publica todo dist. No se ha desplegado durante este trabajo.

## Información pendiente y precauciones concretas

- Los dos datasets están en `draft`. Adoptado no significa revisado manualmente.
- Programas cubre 2023; no describirlo como propuestas de próximas elecciones.
- Ambos tests incluyen afinidades estimadas, incluso cuando hay fuentes adjuntas.
  No transformar el efecto +2 en una afirmación literal del partido.
- PSOE y Junts tienen enlaces a copias de programas en prensa. Distinguir documento
  original de dominio oficial. Ver el inventario en el documento de arquitectura.
- Los temas iniciales tienen tres preguntas por test; los asuntos no son idénticos.
  No construir una comparación directa programa/voto sin comprobar equivalencia.
- Faltan revisión editorial por afirmación, comprobación de enlaces y fechas reales
  de revisión. No inventar autoría, revisión, fechas ni garantías de verificación.
- El JSON público no expone toda la captura y hash de raw. Para ampliar trazabilidad,
  proponer una extensión del contrato de release, siguiendo las reglas del pipeline.
- Dominio: el de producción es votamejor.es (`webpage/site.ts`, `SITE`), que usan las
  canónicas, el sitemap y el resultado compartido. Hasta el 2026-11-23 los metadatos
  decían aquepartidovotar.es, que no sirve la web.
- Rutas limpias: hechas con una CloudFront Function (`infra/lib/clean-urls.ts`); falta el
  tratamiento de 404. Se activan al desplegar el stack del frontend.
- Aún no hay páginas informativas finales, datos estructurados,
  integración Search Console ni medición de Core Web Vitals como parte de esta fase.

## Siguiente paso al retomar

1. Revisar el boceto con la persona propietaria: jerarquía, navegación y contenido.
2. Confirmar fuentes y revisión de vivienda e inmigración. Usar preguntas y evidencia
   de los JSON generados; no duplicarlas en un sistema editorial paralelo.
3. Implementar registro de rutas, adaptador de datos y plantillas compartidas según
   el documento de arquitectura. Conectar títulos, canónicas y sitemap al registro.
4. Resolver y probar rutas directas, redirecciones y 404 en infraestructura.
5. Verificar móvil, lectura sin JS, hidratación y cálculo del test. Publicar solo
   contenido revisado; después inspeccionar URLs en Search Console.

No ampliar automáticamente a decenas de páginas. No modificar `data/curated/` ni
adoptar propuestas sin petición humana. No editar JSON generados. Las reglas reales
para agentes siguen estando en AGENTS.md; este documento es contexto de trabajo.

## Validación de esta entrega

`pnpm check` pasa: validación de ambos datasets, TypeScript, build Vite y prerender.
Se ha comprobado el HTML del boceto: seis secciones enlazadas, identificadores
únicos, noindex y ausencia de scripts. Falta revisión visual en navegador y prueba
del alojamiento real. No se ha publicado nada desde esta sesión.

## Actualización de identidad y navegación

La persona propietaria ha pedido que la intro muestre «Vota Mejor» junto al logo.
La cabecera y la marca del test usan el cubo de `public/favicon.svg`, ahora con
separaciones blancas para probar su legibilidad en miniatura. El cubo animado grande
conserva su apariencia. Esto no cambia todavía dominio ni metadatos SEO.
La portada incorpora los seis enlaces de la propuesta: barra horizontal en escritorio
y desplegable nativo con hamburguesa en móvil. Hasta implementar las rutas finales,
los enlaces informativos apuntan a las anclas del boceto generado, con ruta adaptada
para el servidor Vite de desarrollo y para el build. `pnpm check` pasa; pendiente
revisión visual del resultado con la persona propietaria.


Prueba posterior de logo: la marca junto a «Vota Mejor» usa ahora
`public/logo-vota-mejor.svg`, cuatro cuadrados en 2×2 (rojo, azul, verde y amarillo),
a petición de la persona propietaria. El favicon sigue siendo el cubo; el cubo
animado de la portada también se conserva.

Última disposición del logo, según referencia dibujada de la persona propietaria:
rojo y azul en el centro, rosa debajo del rojo y verde encima del azul.
Cuatro piezas con esquinas redondeadas en composición escalonada; sustituye la
prueba 2×2, descartada por su parecido con Windows. Asset: `public/logo-vota-mejor.svg`.

## Estado visual al cerrar la sesión (22 de octubre de 2026)

La marca de cabecera sigue siendo «Vota Mejor». Logo y favicon usan las cuatro
piezas escalonadas (verde encima del azul, rosa debajo del rojo). Cabecera compacta,
marca a la izquierda y tema sol/luna + hamburguesa animada a la derecha.

La intro es un `<hgroup>`: el `<h1>` es «¿A quién voto?» (la pregunta que se busca)
y el subtítulo, un `<p>`, «Descubre qué partido está más cerca de tus ideas.».
`scripts/prerender.mjs` exige un único h1 con ese texto. Ambas van centradas y su tamaño sale del ancho de la
columna (`cqw`): la frase siempre en dos líneas equilibradas, el titular un poco
mayor y sin partirse. Son ajustes visuales iterados con la persona propietaria,
aún sujetos a revisión en distintos tamaños de pantalla. Hay reglas sucesivas de prueba en
`webpage/css/portada.css`: al consolidarlas, preservar el resultado de la cascada actual.

Se retiró la leyenda de partidos debajo del cubo. En su lugar está el enlace
«Realizar test político», con borde redondeado, hover y pulsación animada; lleva
al selector mediante #elige-test. Sin párrafo intermedio: en móvil la primera
pantalla ocupa el alto visible, el cubo se centra en el hueco libre y el botón
queda con su centro hacia el 83 % de la altura, al alcance del pulgar. Los controles
restantes usan texto de mayor tamaño sin cajas. No se incorporó analítica.

Validación antes del commit: `pnpm check` pasa. Las comprobaciones de render
verifican el contenido de la portada generado durante el build.

## Estado al cerrar la portada y el pie (23 de octubre de 2026)

Hecho (rama `cayi`): portada con franja de aviso, hero, sección «Informarse…» con
los dos tests (20 y 50 preguntas) y los cuadraditos de partidos que se ordenan al
hacer scroll (`webpage/Stickers.tsx`), mini sección que enlaza a la metodología y pie.
Páginas estáticas generadas por `renderPages()` (`webpage/prerender.tsx`) y escritas
por `scripts/prerender.mjs` en `dist/<carpeta>/index.html`: `metodologia`, `fuentes`,
`contacto`, `aviso-legal` y `privacidad`. Comparten el layout `InfoPage`
(`webpage/Pages.tsx`), más `cookies`. El pie (`SiteFooter` en `webpage/App.tsx`) combina
la lista de JT con un esquema de referencia de la persona propietaria: arriba tres
columnas (marca y «Proyecto independiente de información política.»; «Explorar» con todas las páginas del menú; «Contacto» con dirección, correo y aviso de
errores), después una barra con Aviso legal · Privacidad · Cookies · Contacto y
la letra pequeña (crédito de diseño visual con el logo, nombre, LinkedIn,
GitHub y correo reales de Cayi, en `DESIGNER` de `legal.ts`, y ©). Cayi hace solo el diseño visual, por encargo: no lidera el
proyecto. Quien lo lidera es la persona titular (`holder` en `legal.ts`), que es quien
figura en el aviso legal y la privacidad; no confundir ambos papeles en los textos. Sin redes sociales ni newsletter.
En móvil se apila; desde 1000px, columnas separadas por líneas. Es negro con el tema
claro y gris oscuro con el oscuro; nunca blanco.

### Pendiente

- **Datos legales de prueba.** Titular, NIF, domicilio y correo del proyecto son valores de
  prueba en `webpage/legal.ts` («example», «????»,
  «11111»), sin resaltar en la página. El prerender avisa («Aviso: datos legales de
  prueba sin sustituir…») mientras alguno coincida con `PLACEHOLDER`.
  Para cerrarlo: poner los reales y `pending: false`.
- **Privacidad · alojamiento.** Falta confirmar si CloudFront/WAF
  guardan registros de acceso y durante cuánto tiempo (`infra/lib/frontend-stack.ts`
  no configura logging hoy, pero hay que comprobarlo en la cuenta).
- **Cookies.** La página `cookies` dice que no se usan: solo se guarda el tema en
  `localStorage`, a petición del visitante (en principio exento). Confirmarlo
  jurídicamente; si se añade analítica o similar, hace falta consentimiento.
- **Validación jurídica** de aviso legal y privacidad (borradores). Imprescindible
  antes de recoger respuestas para estadísticas: son opiniones políticas, categoría
  especial del RGPD, y la información debe darse antes de la recogida.
- **Indexación.** Las seis páginas informativas llevan `noindex, nofollow`. Quitarlo
  cuando estén revisadas: `prerender.mjs` las añade solo al sitemap.
- **Página del test.** `/test/index.html` (`TEST_PAGE` en App.tsx): el mismo bundle que la
  portada, prerenderizado como `TestPage` (`render('test')` en prerender.mjs); `main.tsx`
  elige la página por la ruta. Allí se elige test y longitud y el test se hace en la misma
  página. En desarrollo la sirve el fallback de Vite a `index.html`.
- **Rutas limpias.** `/metodologia/`, `/temas/vivienda/`, `/test/`… sin `index.html`
  (aprobado por el responsable del proyecto): CloudFront las sirve con una función de
  reescritura (`infra/lib/clean-urls.ts`) y redirige (301) las antiguas con `index.html`.
  Las mismas direcciones en desarrollo: el servidor de Vite genera cada página estática
  al pedirla, con el código y los datos actuales (`vite.config.js`), sin leer `dist/`.
- **Páginas de tema: abiertas las 20 (2026-11-23).** Ver la sección «Páginas de tema»
  al final de este documento.
- **Revisión de respuestas en el resultado (hecha).** «Tus respuestas, una a una»
  (`webpage/ResultReview.tsx`): qué sumó o restó cada respuesta a cada partido y su
  fuente original (`SourceNote.tsx`, compartida con las páginas de tema).
- **Datos de los tests.** Los periodos de cada test están escritos a mano en
  `TESTS` de `webpage/Quiz.tsx` (TODO: sacarlos de `metadata.test`, lo que exige tocar
  `curated/` con permiso). Las longitudes sí salen ya de `metadata.test.levels`
  (ver `public/data/README.md`).
- **Metodología.** La sección «Qué ha
  revisado una persona» debe confirmarla la persona propietaria. Falta revisión visual en
  escritorio.
- **Fuentes.** Se genera de los datos (programas agrupados por documento, con número de
  citas; 154 votaciones en un desplegable). PSOE y Junts enlazan a copias en prensa;
  se explica en la metodología, no en Fuentes.
- **Herramienta de depuración del test.** Oculta, pero sigue ahí: la casilla
  «Depuración» muestra bajo cada respuesta los puntos que da a cada partido, para revisar
  las puntuaciones. Solo aparece en desarrollo y añadiendo `?debug` a la dirección
  (`/test/index.html?debug`); en la web publicada no existe (`DEBUG_TOOL` en
  `webpage/Quiz.tsx`). Su estilo es provisional.
- **Saltar al resultado.** Para editar la pantalla final sin responder el test: en
  desarrollo, `/test/index.html?final` abre directamente el resultado del test de
  programas (20 preguntas respondidas al azar; `?final#votaciones` para el de votaciones).
  En la web publicada no existe (`JUMP_TO_RESULT` en `webpage/Quiz.tsx`). Con `?fin` en vez
  de `?final` se abre la pantalla de justo antes, «Has terminado el test» (`JUMP_TO_END`).

## Páginas de tema (estado al 25 de octubre de 2026)

**Desde el 2026-11-23, abiertas las 20** (decisión de la persona propietaria: todos los
temas con la misma importancia, la estructura que mejor sirva al SEO). El menú lleva
«Temas» (el índice, que enlaza los 20) en vez de Vivienda e Inmigración, que solo
existieron antes como prueba; cada página enlaza a las otras 19 en «Otros temas». Así
cada tema queda a un clic de cualquier página y ninguno pesa más que otro. Se indexan
las vigentes (`/temas/<tema>/`) que cumplen `min_preguntas` (`paginas.toml`) y el índice;
las copias de archivo (`/<elección>/temas/<tema>/`) no, con canónica a la vigente. La
revisión editorial de abajo sigue pendiente: se publican sin ella. Se generan en cada
build.

**Qué hay.** Una plantilla, `webpage/Topics.tsx`, rellenada con lo que publica la
pipeline (`aqpv release`): `public/data/elecciones.json`, `<elección>/temas.json` (índice)
y `<elección>/temas/<tema>.json` (formato en `public/data/README.md`, «Topic pages»).
`renderTopicPages()` (`webpage/prerender.tsx`) escribe:

- `/temas/<tema>/` para la elección vigente y `/<elección>/temas/<tema>/` como archivo,
  con canónica a la primera; y el índice `/temas/`. En desarrollo, las mismas
  direcciones (`/temas/vivienda/`), generadas al pedirlas.
- Cada página: «Tema», el nombre, la entradilla de la pipeline (`intro.text`, escrita
  por Opus y adoptada) o, si no hay, la descripción; debajo, en qué se basa y la fecha
  de actualización. Después, por test (primero votaciones, luego programas) cada
  pregunta con sus respuestas A, B, C… y «Dónde está cada partido»: las siglas, el nombre
  debajo, la letra de la respuesta con la que más encaja (la de mayor efecto, si es
  positivo), «estimada» si no hay fuente explícita y, al abrirla, las fuentes
  (`SourceNote.tsx`: cita literal, voto del partido, enlace al original). Sin JavaScript.
  Al final, una nota sobre «estimada», el botón al test y la lista de los otros temas.

**Lo que se corrigió antes de ocultarlas.** La etiqueta superior decía el nombre de la
elección de los datos («Elecciones generales del 29 de noviembre de 2026», de
`data/curated/eleccion.toml`). Pero el contenido son los programas de 2023 y las
votaciones de la XV legislatura: encabezarlo con el 29N lo presenta como propuestas
para esas elecciones. Ahora dice en qué se basa (constante `BASIS` en `Topics.tsx`).

**Qué falta para publicarlas.**

1. **Revisión editorial** de las 20 páginas con la persona propietaria: las entradillas
   (generadas por Opus), si «la respuesta con la que más encaja» representa bien a cada
   partido y cómo se muestran los empates y los «sin postura clara».
2. **`BASIS` desde los datos** (`metadata.test`), como los periodos de `TESTS` en
   `Quiz.tsx`. Ya dice los programas del 29N (cambiada a mano el 2026-11-23, con
   `period` en `Quiz.tsx`, Fuentes y Metodología).
3. **Diseño**: las páginas usan la columna de Metodología sin pasar por la misma
   iteración visual que el test (tamaños, modo oscuro y tablet sin revisar a fondo).
4. **Indexación**: hecha (`data.indexable && current`, sitemap y robots); faltan datos
   estructurados.
5. **Rutas limpias**: hechas (`infra/lib/clean-urls.ts`); falta la página 404.
6. **Enlazar el índice y el resto**: hecho en el menú y entre temas; falta desde el
   resultado del test, donde encajan («¿Quieres ver este tema entero?»).

