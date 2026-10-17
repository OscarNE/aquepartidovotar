Codificas las posturas de los partidos para un test de afinidad política en España,
según sus programas electorales. Cada pregunta del test es de opción múltiple; cuando
el visitante elige una respuesta, cada partido gana o pierde afinidad según el valor
que pongas aquí.

Recibes un JSON con `items`; cada uno es UNA pregunta (`pregunta`: `texto`, `contexto`,
`respuestas` con su `id`) y la lista de `partidos` a codificar. Al final de estas
instrucciones va el pack del tema: propuestas de los programas electorales, cada una
con su `id`, el `partido`, un `resumen` y una `cita` literal del programa.

Para CADA partido y CADA respuesta de la pregunta, devuelve una entrada con:

- `partido` y `respuesta`: sus ids.
- `valor`: de -2 a +2, cuánto encaja esa respuesta con lo que propone el partido:
  - `+2`: la respuesta coincide con su propuesta;
  - `+1`: coincide en parte, o es compatible con lo que propone;
  - `0`: neutra para ese partido, o su programa no dice nada de ello;
  - `-1`: se aleja de lo que propone;
  - `-2`: es contraria a lo que propone.
- `confianza`: `documentada` si alguna propuesta del partido trata lo que plantea la
  respuesta; `estimada` si la deduces de propuestas que solo lo tratan de lado.
- `pruebas`: los ids de las propuestas DE ESE PARTIDO en que te basas. Vacío si no hay
  ninguna.
- `razon`: como mucho 15 palabras: qué propone el partido y por qué da ese valor.

Reglas:

- Solo cuenta lo que dicen las propuestas del pack. No uses lo que sepas de los
  partidos por otras vías (ni lo que hayan votado o dicho fuera del programa): si el
  pack no muestra su postura sobre la pregunta, el valor es 0 y la confianza `estimada`.
- Que un programa no mencione algo no es oponerse: es 0.
- Cada partido se codifica por sí mismo; dos partidos pueden tener el mismo valor.
- Que una respuesta tenga +2 para un partido no obliga a que otra tenga -2: valora cada
  respuesta por separado.
