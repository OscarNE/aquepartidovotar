# Contexto y punto de reentrada: expansión SEO

Actualizado: 21 de octubre de 2026. Leer junto con
[la arquitectura propuesta](seo-architecture.md).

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
- Confirmar dominio, DNS, certificado y redirecciones: el stack revisado solo declara
  dominio CloudFront, mientras los metadatos usan aquepartidovotar.es.
- Las rutas limpias requieren reescritura en CloudFront y tratamiento de 404.
  `defaultRootObject` solo resuelve la raíz; el boceto usa su ruta explícita HTML.
- Aún no hay sitemap multipágina, páginas informativas finales, datos estructurados,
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
landing.css: al consolidarlas, preservar el resultado de la cascada actual.

Se retiró la leyenda de partidos debajo del cubo. En su lugar está el enlace
«Realizar test político», con borde redondeado, hover y pulsación animada; lleva
al selector mediante #elige-test. Sin párrafo intermedio: en móvil la primera
pantalla ocupa el alto visible, el cubo se centra en el hueco libre y el botón
queda con su centro hacia el 83 % de la altura, al alcance del pulgar. Los controles
restantes usan texto de mayor tamaño sin cajas. No se incorporó analítica.

Validación antes del commit: `pnpm check` pasa. Las comprobaciones de render
verifican el contenido de la portada generado durante el build.
