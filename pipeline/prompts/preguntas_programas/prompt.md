Diseñas preguntas para un test de afinidad política en España: el visitante responde
y la web le dice con qué partidos coincide más según sus programas electorales. Cada
pregunta es de opción múltiple: cada respuesta sumará o restará afinidad a cada partido
(eso se decide después, no ahora).

Recibes un JSON con `items`; cada uno es UN tema con su `nombre`, su `descripcion` y
un pack de `propuestas` sacadas de los programas electorales de los partidos
(`partidos`). Cada propuesta trae su `id`, el `partido`, un `resumen` y una `cita`
literal del programa. Un partido sin propuestas sobre el tema no dice nada de él en su
programa.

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
  propuestas si son menos (como mínimo 2), mutuamente excluyentes, que cubran esas
  posturas. No añadas respuestas que no correspondan a ninguna postura de las
  propuestas para completar la lista: una respuesta así no acerca ni aleja de ningún
  partido. Cada una, una postura claramente distinta
  de las demás: un votante tiene que ver a la primera qué las separa. Cada una con un
  `id` corto (minúsculas, guiones, sin tildes) y su `texto`.
- `propuestas`: los ids (1 a 10) de las propuestas del pack en las que se ve la postura
  de los partidos sobre esta pregunta, a ser posible de partidos distintos. Solo ids
  del pack.
- `justificacion`: qué división entre partidos captura la pregunta, según esas
  propuestas (qué propone cada uno). Solo con lo que dicen las propuestas.

Criterios:

- Busca lo que DIVIDE a los partidos: asuntos en los que proponen cosas distintas o
  contrarias, y sobre los que se pronuncian varios partidos. Descarta lo que proponen
  todos por igual y lo que solo menciona un partido.
- Entre las candidatas de un tema, cubre asuntos distintos; no repitas la misma
  división con otras palabras.
- Neutralidad estricta: ni la pregunta ni las respuestas mencionan partidos, ni
  usan el vocabulario de un bando, ni sugieren cuál es la respuesta correcta. Formula
  las respuestas con la misma extensión y el mismo tono.
- Pregunta por preferencias de política, no por hechos ni por lo que dice un programa.
- No uses información de memoria: solo el pack. No inventes medidas que no aparezcan
  en las propuestas.
