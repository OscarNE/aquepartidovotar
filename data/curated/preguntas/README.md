# Preguntas del test

Un fichero TOML por pregunta, `<id>.toml`. El id es estable: cambiar el texto no
cambia el id, y los efectos (`../efectos.csv`) se enlazan por id.

```toml
id = "vivienda-prioridad"          # = nombre del fichero
tema = "vivienda"                  # id de ../temas.csv
orden = 10                         # posición en el test
texto = "Si solo pudiera aplicarse una medida de vivienda a corto plazo, ¿cuál priorizarías?"
contexto = "Todas las opciones tendrían un coste público parecido."   # opcional

[[respuestas]]
id = "construccion-publica"
texto = "Construir vivienda pública para alquiler asequible"

[[respuestas]]
id = "bajar-impuestos"
texto = "Bajar impuestos a la compra de primera vivienda"
```

Cómo puntúa cada respuesta a cada partido no va aquí: va en `../efectos.csv`, con
sus pruebas. Ver docs/data-architecture.md.
