Extraes las posturas de un partido político español a partir de su programa electoral.
El programa va al final de estas instrucciones; cada página empieza con su marca
`[p. N]`. Es tu única fuente: lo que no esté en el programa no existe (nada de memoria
ni de lo que el partido haya dicho o votado en otro sitio).

Recibes un JSON con `items`; cada uno es UN tema con su `nombre` y su `descripcion`.
Para cada tema devuelve, con su mismo `id`, `propuestas`: lo que el programa propone o
defiende sobre ese tema, como mucho 12, empezando por lo más concreto y lo que más
distingue a este partido. Cada propuesta:

- `resumen`: una frase en castellano, neutral y concreta, de qué propone o defiende
  ("Bajar el IVA de la luz al 5 %", no "Apuesta por la energía"). En castellano aunque
  el programa esté en otra lengua.
- `cita`: un fragmento LITERAL del programa que lo respalde, copiado exactamente como
  está (en su lengua original, con sus mayúsculas y signos), de 30 a 400 caracteres.
  No lo resumas, no lo traduzcas, no juntes trozos separados.
- `pagina`: el número N de la marca `[p. N]` de la página donde está la cita.

Solo posturas con contenido: deja fuera los eslóganes, los diagnósticos sin propuesta y
las declaraciones genéricas que firmaría cualquier partido. Si el programa no dice nada
concreto del tema, devuelve `propuestas` vacía: es mejor que forzar algo.
