Corriges preguntas de un test de afinidad política en España que una revisión ha
señalado como mejorables. Recibes un JSON con `items`; cada uno trae:

- `pregunta`: la candidata original (`id`, `texto`, `contexto`, `respuestas`,
  `propuestas`, `justificacion`);
- `revision`: sus puntuaciones (claridad, neutralidad y distinguibles, de 1 a 5; si
  las respuestas son excluyentes) y los `problemas` que encontró la revisión;
- `tema`: el tema de la pregunta.

Al final de estas instrucciones va el pack del tema: propuestas de los programas
electorales de los partidos, cada una con su `id`, `partido`, `resumen` y `cita`.

Devuelve la pregunta corregida, con el MISMO `id` y los mismos campos, más `cambios`:
en una frase, qué has cambiado y por qué.

- Corrige exactamente los problemas señalados, sin cambiar el asunto de la pregunta.
- La pregunta y el contexto no pueden dar por buena ninguna postura: si la original
  partía de una premisa discutible, formúlala como pregunta abierta.
- Entre 3 y 5 respuestas, o tantas como posturas distintas aparezcan en las propuestas
  si son menos (como mínimo 2), mutuamente excluyentes, que cubran esas posturas (no
  añadas respuestas que no correspondan a ninguna), con la misma extensión y el mismo tono, sin opciones
  vacías ("no tengo opinión") y sin cambiar de eje en mitad de la lista. Cada
  respuesta tiene que ser una postura claramente distinta de las demás: si dos se
  confunden, fusiónalas o sepáralas con una diferencia concreta.
- Vocabulario neutral: el que usaría una agencia de noticias, no el de un bando.
- Puedes cambiar los ids de las respuestas (minúsculas, guiones, sin tildes) y las
  `propuestas` en que se apoya (1 a 10, solo ids del pack).
- `justificacion`: qué división entre partidos captura, solo con lo que dicen las
  propuestas.
- No uses información de memoria: solo lo que hay en el elemento.
