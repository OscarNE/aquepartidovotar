# Resumen de la investigación de infraestructura

Síntesis del informe *Deep Research: Architecture and Methodology for a
High-Precision Political Alignment Quiz* (`deep-research-report.md`), aportado para
el proyecto. Recoge recomendaciones para orientar el desarrollo; no describe un
despliegue AWS ya realizado ni decisiones cerradas sobre servicios o metodología.

La prioridad propuesta es la precisión y la explicación del resultado. La recogida
de respuestas es secundaria y nunca debe condicionar que alguien pueda completar
el test y consultar su afinidad.

## Punto de partida del repositorio

La web usa React, TypeScript y Vite, carga `public/data/quiz-<test>.json` (uno por test) y
calcula la afinidad en el navegador. El pipeline Python genera esos ficheros desde los datos
revisados. Su funcionamiento y las reglas de revisión están en
[Arquitectura de datos](data-architecture.md).

Las propuestas siguientes amplían esa separación entre publicación de contenido,
ejecución del test y análisis de respuestas. PostgreSQL, los servicios AWS y las
funciones metodológicas avanzadas se plantean como evolución futura.

## Arquitectura propuesta

```text
Servicio del test
Usuario → CloudFront + WAF → S3 privado (acceso mediante OAC)
                            └─ aplicación y datos estáticos versionados
Navegador: preguntas → respuestas → cálculo → resultado y explicación

Recogida opcional, después de mostrar el resultado y con consentimiento explícito
Navegador → API Gateway HTTP API → SQS Standard → Lambda → S3
                                                        └─ Parquet → Athena
```

| Componente | Recomendación del informe | Motivo |
|---|---|---|
| Publicación | CloudFront y S3 privado con Origin Access Control (OAC) | Distribuir la web estática con caché y restringir el acceso directo al origen |
| Cálculo | TypeScript en el navegador | El resultado no depende del backend de recogida |
| Entrada de respuestas | API Gateway HTTP API integrado directamente con SQS | Evitar una Lambda que solo reenvíe mensajes |
| Cola y procesamiento | SQS Standard y Lambda | Desacoplar la recepción, los reintentos y la escritura |
| Almacenamiento inicial | S3; compactación a Parquet y consultas con Athena | Las respuestas son eventos que se añaden, sin necesidad inicial de transacciones relacionales |
| Base de datos relacional | Posponer Aurora; valorar PostgreSQL para el trabajo editorial | Las relaciones entre fuentes, pruebas, preguntas y revisiones pueden justificarlo más adelante |
| Infraestructura como código | Terraform o AWS CDK, por elegir | Hacer reproducible el despliegue |
| LLM | Pipeline offline, antes de publicar | Extraer y proponer con fuentes; el resultado del usuario sigue siendo determinista |

Los assets deberían tener nombres inmutables y caché larga, con un manifiesto de
publicación de vida corta. Conviene identificar por separado las versiones del
contenido, el algoritmo y el esquema para poder reproducir un resultado histórico.

## Fiabilidad y operación

La recogida debe tolerar mensajes duplicados: cada envío lleva un `submissionId`
aleatorio y el consumidor hace que procesarlo varias veces produzca un único
registro lógico. El informe propone una cola de mensajes fallidos (DLQ), tiempo de
visibilidad adecuado, gestión de fallos parciales de lote, límites de concurrencia
y alarmas sobre la antigüedad de los mensajes y la acumulación en la DLQ.

Antes de aceptar datos para análisis, validar tamaño, esquema, versión del test e
identificadores de preguntas y respuestas. Aplicar límites de peticiones y
protección frente a automatización, reservando los desafíos para tráfico sospechoso.
La ubicación de WAF y las capacidades de protección de cada tipo de API deberán
concretarse al diseñar el despliegue.

S3 permite empezar sin mantener una base de datos para respuestas. Para análisis,
agrupar o compactar los objetos pequeños en Parquet. Aurora se reconsideraría si
aparecen necesidades transaccionales; supondría añadir gestión de conexiones,
credenciales, migraciones, red y copias de seguridad.

## Privacidad y uso de las respuestas

> **Aviso (22 de octubre de 2026):** en España el consentimiento no basta por sí
> solo para tratar datos cuya finalidad principal sea identificar la ideología
> (art. 9.1 LOPDGDD), así que el planteamiento de esta sección hay que revisarlo.
> Ver [protección de datos](proteccion-datos.md).

El informe propone mostrar primero el resultado y solicitar después el
consentimiento explícito para enviar respuestas. Rechazarlo debe permitir usar el
test completo. Las respuestas permanecen en memoria; `sessionStorage` sería una
opción si se quiere recuperar una sesión tras recargar.

- Minimizar el envío: respuestas, identificador aleatorio por envío y versiones
  necesarias, sin nombres, contactos, ubicación precisa ni identificadores
  persistentes de seguimiento.
- Evitar respuestas en URLs, logs, herramientas de reproducción de sesiones o
  analítica de terceros. Registrar solo metadatos operativos y limitar su retención.
- Separar las respuestas políticas de las métricas web mediante almacenamiento,
  permisos IAM y políticas de acceso y retención propios.
- Antes de habilitar la recogida, evaluar el tratamiento de opiniones políticas,
  el riesgo de reidentificación y la necesidad de una evaluación de impacto. El
  informe no permite dar por anónimos los datos solo por omitir el nombre.
- Presentar los análisis como resultados de participantes voluntarios, sin
  extrapolarlos a la intención de voto de la población.

## Consecuencias para el contenido y el cálculo

La investigación también recomienda modelar decisiones políticas con condiciones
y alternativas concretas: por ejemplo, reducir una subvención para disminuir el
déficit o para financiar otro servicio son preferencias distintas. Propone separar
objetivos, mecanismos e importancia personal, y explorar preguntas ramificadas o
paquetes de medidas sin perder el equilibrio entre temas.

Cada postura debe enlazar con pruebas primarias fechadas. Programas, iniciativas,
enmiendas, votaciones y leyes aprobadas aportan información diferente; no conviene
tratarlos como pruebas intercambiables. El LLM extrae propuestas de la documentación
recibida y una persona decide qué se publica, conforme al pipeline existente.

El cálculo debe ser público, determinista, comprobable y versionado. El informe
plantea una distancia ponderada como opción futura; el código actual suma efectos
por respuesta. Cualquier cambio de modelo necesita validación, no una sustitución
automática por la fórmula del informe. La afinidad expresa similitud según una
metodología, no una probabilidad de que un partido sea la elección correcta.

La explicación debería mostrar acuerdos, desacuerdos, condiciones y cobertura de
pruebas, distinguiendo la falta de evidencia de una postura neutral. Antes de cada
publicación, revisar neutralidad y codificación, y comprobar con perfiles de
referencia cuánto cambia el ranking al variar preguntas, pesos o método. Las
diferencias pequeñas y los resultados inestables deben comunicarse sin falsa
precisión.

## Secuencia recomendada

1. Consolidar un ámbito electoral acotado, preguntas revisadas, fuentes oficiales
   y cálculo local explicable. El informe sugiere unas 30–40 preguntas para el MVP,
   como orientación que debe validarse.
2. Publicar la web estática y sus datos versionados mediante infraestructura como
   código. Elegir herramienta y configuración concreta al implementar.
3. Añadir recogida voluntaria solo cuando estén definidos consentimiento, acceso,
   retención, validación y deduplicación; empezar con S3, sin Aurora.
4. Mejorar la explicación y la metodología: condiciones, importancia, comparación
   entre promesas y votos, cobertura y pruebas de robustez.
5. Ampliar automatización y flujo editorial; valorar PostgreSQL y selección
   adaptativa de preguntas cuando las necesidades lo justifiquen.
