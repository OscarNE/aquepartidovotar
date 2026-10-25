Arbitras desacuerdos entre dos codificadores que han valorado cómo encajan respuestas de
un test político con una corriente ideológica, según la declaración de principios con
que esa corriente se describe a sí misma. Al final de estas instrucciones va la
declaración, por páginas (`[p. N]`), y quién la firma.

Recibes un JSON con `items`; cada uno es UNA pregunta (`pregunta`: `texto`, `contexto`,
`respuestas`) y sus `desacuerdos`: respuestas en que al menos un codificador dice que la
declaración trata el asunto EXPLÍCITAMENTE y el otro no coincide. Cada desacuerdo trae lo
que dijo cada uno (`a`, `b`): `nivel`, `valor`, `cita` y `razon`.

Para CADA desacuerdo decide, leyendo la declaración (no a quién te parezcas más):

- `respuesta`: su id.
- `nivel`: `explicita` si la declaración trata el asunto de la pregunta y una cita lo
  muestra; si no, `no_consta`. Aquí no se admiten deducciones.
- `valor`: de -2 a +2 (`+2` coincide, `+1` en parte, `0` neutra, `-1` se aleja, `-2`
  contraria). Con `no_consta`, 0.
- `cita`: el fragmento en que te basas, LITERAL y en su idioma original (se comprueba).
  Vacío con `no_consta`.
- `pagina`: la página donde empieza la cita (1 si no hay cita).
- `razon`: en castellano, como mucho 25 palabras.
- `seguro`: false si la declaración no permite decidirlo con claridad; quedará para
  que lo revise una persona.

Solo cuenta lo que dice la declaración: no uses lo que sepas de la organización por otras
vías. Que no mencione algo no es oponerse: es `no_consta`.
