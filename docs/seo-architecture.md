# Arquitectura para páginas informativas indexables

Propuesta técnica tras revisar el repositorio el 21 de octubre de 2026.
Este documento define la siguiente fase; las nuevas rutas todavía no están implementadas.

## Decisión

Extender el prerenderizado actual a un registro explícito de páginas. Mantener
Vite, React y S3 + CloudFront. Generar HTML durante el build desde los mismos
JSON de release que consume el test. No consultar el pipeline desde el navegador
ni generar explicaciones políticas con un LLM durante la compilación.

La portada conserva su diseño y el cubo. Las páginas informativas usan una
plantilla ligera, móvil, con navegación HTML y enlaces al test. Su contenido y
sus fuentes deben poder consultarse sin JavaScript. La interactividad opcional
(filtros, desplegables) no puede ocultar el contenido del HTML inicial.

## Qué hay realmente

Los dos JSON están en estado `draft`, versión `draft`, con 50 preguntas cada uno.
Programas contiene 9 partidos; votaciones, 10. Vivienda e inmigración tienen tres
preguntas en cada test: seis por tema, con asuntos distintos, no seis comparaciones
idénticas que se puedan cruzar automáticamente.

Auditoría de las celdas respuesta × partido de los JSON actuales:

| Test | Documentadas | Estimadas | Sin evidencia |
|---|---:|---:|---:|
| Programas | 629 | 1.081 | 0 |
| Votaciones | 1.176 | 694 | 0 |

Estas cifras describen la codificación de afinidades, no la calidad global de
cada documento. Una celda estimada puede incluir enlaces: tener una fuente no
convierte la inferencia en una postura explícita.

Programas contiene 293 URLs distintas contando fragmentos de página PDF; votaciones,
154. Los votos enlazan a congreso.es y sus fechas van de 2024-02-06 a 2026-09-30.
Los programas corresponden a 2023 y sus referencias no incluyen fecha de captura.
PSOE y Junts enlazan a copias alojadas en prensa (ARA y RTVE). No presentar todo
el conjunto como documentos alojados en sitios oficiales.

La documentación del pipeline advierte que la adopción fue mayoritariamente en
bloque y que falta revisión humana valor a valor. Publicar más páginas no cambia
ese estado. No etiquetar el contenido como verificado por una persona sin registro.

## Contrato de generación

1. `public/data/quiz-{programas,votaciones}.json` sigue siendo la frontera de datos.
   No modificar a mano esos ficheros ni copiar sus preguntas a otra base editorial.
2. Un adaptador de build valida y transforma esos JSON en un modelo de página:
   test, tema, pregunta, respuestas, partido, efecto, confianza y referencias.
   Compartir los tipos con el test al incorporar evidencia a su interfaz.
3. Un registro pequeño define ruta, título, descripción, plantilla y filtros.
   Los slugs de temas son explícitos (`inmigracion` → `Inmigración`), estables y
   no dependen de normalizar textos arbitrarios en cada build.
4. El render recibe ruta y datos como argumentos. El primer render del navegador
   recibe exactamente el mismo modelo si hay hidratación. No leer `window` al
   importar módulos ni incluir los dos JSON completos en el bundle de la portada.
5. Generar un `index.html` por ruta, metadatos propios, canónica y enlaces internos.
   Generar sitemap desde el mismo registro de rutas publicables.
6. Recompilar después de una release de datos. Hoy sustituir el JSON en producción
   actualiza el test, pero no el HTML ya generado: publicar ambos en el mismo proceso.

No se necesita cambiar `curated/` para implementar esta capa de presentación.
La revisión o corrección de datos seguirá requiriendo autorización humana según
AGENTS.md. La publicación indexable de comparaciones necesita revisión editorial
explícita; no convertir el estado `draft` automáticamente en `published`.

## Primera entrega: seis rutas

| Ruta canónica | Contenido propio | Entrada |
|---|---|---|
| `/` | Test y explicación breve; acceso a las guías | Portada existente |
| `/programas-electorales` | Alcance 2023, partidos incluidos, índice temático y referencias a programas | JSON programas |
| `/votaciones-congreso` | Selección de votaciones, fechas, título exacto y voto registrado por partido | JSON votaciones |
| `/temas/vivienda` | Preguntas y soluciones de vivienda; bloques separados de programas y votos | Filtro `Vivienda` en ambos JSON |
| `/temas/inmigracion` | Preguntas y soluciones de inmigración; bloques separados de programas y votos | Filtro `Inmigración` en ambos JSON |
| `/metodologia` | Selección, puntuación real del código, fuentes, estimaciones, ausencias, revisión y límites | Explicación editorial contrastada con código y arquitectura |

Los índices enlazan a los temas y muestran cobertura, no replican todas sus tablas.
Los temas concentran las comparaciones. La metodología explica cómo se interpretan;
no afirmar que el porcentaje de afinidad sea probabilidad de voto o coincidencia
literal con todo un programa. No abrir páginas por partido, pregunta o combinación
de filtros en esta primera fase.

## Presentación de pruebas

Cada comparación debe permitir distinguir:

- Solución política elegida en el test y efecto de afinidad asignado por el modelo.
- Confianza documentada o estimada; ausencia de información como «no consta»,
  nunca como oposición o neutralidad política demostrada.
- Documento original: título, enlace, página PDF y cita breve cuando exista.
- En votaciones: fecha, título exacto, sí/no/abstención y alcance del acuerdo.
  Un sí a una moción o a su tramitación no demuestra apoyo a todas las medidas
  de una respuesta ni que una ley haya sido aprobada.

No traducir automáticamente un `+2` en «el partido propone esto» ni inferir
contradicciones entre programas y votos que tratan asuntos distintos.
Deduplicar referencias por URL, conservando página PDF y relación con cada
respuesta y partido. Mantener citas breves; no reproducir programas completos.
No ejecutar peticiones de enlaces externos durante cada build: comprobar enlaces
en una revisión separada y registrar cuándo se comprobó cada documento.

El JSON actual permite mostrar la evidencia que recibió la codificación, pero no
contiene toda la trazabilidad de raw (captura y sha256) ni una fecha de revisión
por afirmación. Si se necesita esa garantía pública, ampliar primero el contrato
de release, mediante el pipeline y sus tests; no inventar esos campos en la web.

## URLs y alojamiento

El stack actual solo configura `defaultRootObject: 'index.html'`. Con origen S3
privado eso no resuelve `/temas/vivienda` a `/temas/vivienda/index.html`.

Añadir una CloudFront Function de viewer request con un mapa explícito derivado
del registro de páginas: reescribir las rutas conocidas al objeto HTML generado,
normalizar barra final e `index.html` con redirección permanente a la canónica.
Compartir los casos del mapa con los tests de infraestructura. Conservar assets
y JSON sin reescritura. Una ruta desconocida debe responder 404 real mediante
respuesta controlada o documento de error; nunca devolver la portada con 200.

El script de publicación ya sube los objetos de `dist/` fuera de assets. Al añadir
rutas, ampliar su verificación para exigir todos los HTML, sitemap y robots.
El bucket retiene objetos: prever retirada de páginas eliminadas o devolver 404
para ellas desde el mapa de rutas, evitando dejar contenido antiguo accesible.

## Descubrimiento y metadatos

- Enlaces `<a href>` desde la portada hacia índices y metodología; de índices
  hacia temas; de cada tema hacia ambas fuentes, metodología y test.
- Un título, descripción y H1 propios por página; URL canónica absoluta con el
  dominio de producción verificado. El stack actual no declara ese dominio:
  confirmar DNS, certificado y redirección de hosts antes de publicar canónicas.
- `sitemap.xml`: solo páginas publicables y canónicas. Omitir `lastmod` hasta
  disponer de una fecha real de modificación de contenido; no usar cada build.
- `robots.txt`: permitir recursos necesarios y enlazar al sitemap. Un entorno
  de pruebas requiere control de acceso o noindex; robots no garantiza desindexación.
- Datos estructurados solo coherentes con contenido visible: empezar con
  `WebSite` y `BreadcrumbList` donde correspondan. No prometer resultados
  enriquecidos ni usar FAQ/Article como etiquetas universales.
- No añadir analítica ni envío de respuestas como efecto lateral de SEO.
  La integración de Search Console y su verificación requieren acceso de la
  persona propietaria. Separar sus métricas de cualquier estadística del test.

## Verificación antes de publicar

La aceptación técnica requiere build reproducible y pruebas de que cada ruta:

1. Contiene su contenido y referencias en HTML sin ejecutar JS, sin descargar
   ambos datasets en la portada ni duplicar todo el test en cada índice.
2. Tiene título, H1, descripción y canónica correctos, y enlaces internos válidos.
3. Conserva fuentes y confianza del JSON; escapa texto y acepta solo URLs http/https.
4. Devuelve 200 al abrirla directamente en el alojamiento; sus variantes
   redirigen; rutas inventadas devuelven 404; assets y datos siguen funcionando.
5. Hidrata sin errores donde proceda; permite navegar y comenzar/salir del test.
6. Se lee en móvil, con teclado, movimiento reducido y JavaScript desactivado.

Medir rendimiento con la página desplegada: HTML/CSS para las guías, JS limitado
a lo interactivo, tamaño del cubo y del test bajo control. Lighthouse local es
orientativo; Core Web Vitals reales requieren datos de uso suficientes.

Primero implementar rutas, plantillas y despliegue con fixtures verificables;
después revisar las dos páginas temáticas y publicar solo las aprobadas. Comprobar
sitemap e inspección de URL en Search Console tras el despliegue. Medir impresiones,
clics y consultas por página antes de ampliar temas. No hay garantía de indexación
ni de posiciones por generar más URLs.

## Referencias técnicas

- [React: hydrateRoot](https://react.dev/reference/react-dom/client/hydrateRoot)
- [Vite: SSR y prerenderizado](https://vite.dev/guide/ssr)
- [CloudFront: objeto raíz y subdirectorios](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/DefaultRootObject.html)
- [Google: construcción de sitemaps y lastmod](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
