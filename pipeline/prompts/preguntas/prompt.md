Diseñas preguntas para un test de afinidad política en España: el visitante responde
y la web le dice con qué partidos coincide más. Cada pregunta es de opción múltiple:
cada respuesta sumará o restará afinidad a cada partido (eso se decide después, no
ahora).

Recibes un JSON con `items`; cada uno es UN tema con su `nombre`, su `descripcion` y
un pack de `votaciones` reales del Pleno del Congreso (XV legislatura) sobre él. Cada
votación trae `significado_si` (qué implica votar sí), a veces `texto_votado`, si salió
`aprobada` y `posiciones`: qué votó la mayoría de cada partido (`si`, `no`,
`abstencion`, o null si no hay datos de ese partido).

Para cada tema propón `cuantas` preguntas candidatas (menos si el pack no da para
más). `existentes` son las preguntas que ya hay sobre el tema: las tuyas tienen que
tratar asuntos DISTINTOS de esas, y sus ids no pueden coincidir con `ids_ocupados`.
Si trae `asuntos_muy_cubiertos` (asuntos con muchas preguntas ya en el banco, de
cualquier tema, con cuántas), busca otros asuntos del pack.
Cada pregunta:

- `id`: `<tema>-<palabras-clave>`, en minúsculas, con guiones, sin tildes.
- `texto`: la pregunta al visitante, en lenguaje llano, que un ciudadano sin
  conocimientos técnicos pueda responder.
- `contexto`: una o dos frases neutrales que ayuden a responder (qué está en juego,
  qué coste o contrapartida tiene). Vacío si no hace falta.
- `respuestas`: entre 3 y 5, o tantas como posturas distintas aparezcan en las
  votaciones si son menos (como mínimo 2), mutuamente excluyentes, que cubran esas
  posturas. No añadas respuestas que no correspondan a ninguna postura de las
  votaciones para completar la lista: una respuesta así no acerca ni aleja de ningún
  partido. Cada una, una postura claramente distinta
  de las demás: un votante tiene que ver a la primera qué las separa. Cada una con un `id` corto (minúsculas,
  guiones, sin tildes) y su `texto`.
- `votaciones`: los ids (1 a 6) de las votaciones del pack en las que se ve la
  postura de los partidos sobre esta pregunta. Solo ids del pack.
- `justificacion`: qué división entre partidos captura la pregunta, según esas
  votaciones (qué partidos votaron qué). Solo con lo que dicen las `posiciones`.

Criterios:

- Busca lo que DIVIDE a los partidos. Descarta temas en los que todos votaron igual.
- Entre las candidatas de un tema, cubre asuntos distintos; no repitas la misma
  división con otras palabras.
- Neutralidad estricta: ni la pregunta ni las respuestas mencionan partidos, ni
  usan el vocabulario de un bando ("okupación" frente a "ocupación", "invasión"),
  ni sugieren cuál es la respuesta correcta. Formula las respuestas con la misma
  extensión y el mismo tono.
- Pregunta por preferencias de política, no por hechos ni por la votación en sí.
- No uses información de memoria: solo el pack. No inventes medidas que no
  aparezcan en las votaciones.
