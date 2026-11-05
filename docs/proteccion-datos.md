# Protección de datos: estado del código y marco legal

Investigación del 22 de octubre de 2026. Orientativa: no es un dictamen jurídico.
Antes de activar cualquier recogida de respuestas, la debe revisar una persona
experta en protección de datos (o plantearse una consulta a la AEPD).

Relacionado: [investigación de infraestructura](infrastructure-research.md), que
propone la recogida opcional de respuestas, y
[`infra/lib/backend-stack.ts`](../infra/lib/backend-stack.ts), que la prepara.

## Conclusión

- **Hoy no hay ningún problema:** la web no envía ni guarda datos de quien la usa,
  y el backend de recogida no tiene endpoint público.
- **El plan de recogida tiene un obstáculo legal de fondo.** El test sitúa
  políticamente a cada persona, y en España el consentimiento no basta por sí solo
  para tratar datos cuya finalidad principal sea identificar la ideología
  (art. 9.1 LOPDGDD). El plan de `infrastructure-research.md` se apoya
  precisamente en el consentimiento explícito: hay que replantearlo.
- **La vía razonable** es que a nuestros servidores nunca llegue nada personal:
  agregados muy gruesos, sin identificadores ni IPs registradas en ninguna capa.
  Ni siquiera así conviene activarlo sin revisión experta.

## Marco legal vigente (octubre de 2026)

- **RGPD sin cambios.** Las opiniones políticas son categoría especial (art. 9):
  su tratamiento está prohibido salvo las excepciones del art. 9.2.
- **LOPDGDD, art. 9.1:** «el solo consentimiento del afectado no bastará para
  levantar la prohibición del tratamiento de datos» cuya finalidad principal sea
  identificar la ideología, afiliación sindical, religión, orientación sexual,
  creencias u origen racial o étnico. Siguen disponibles, cuando procedan, otras
  bases del art. 9.2 RGPD; ninguna encaja de forma evidente en este proyecto.
- **Datos anónimos:** quedan fuera del RGPD solo si nadie puede identificar a la
  persona con medios razonablemente probables (considerando 26). Omitir el nombre
  no basta: la IP es dato personal (TJUE, Breyer, C-582/14), y la combinación de
  respuestas, hora, dispositivo y lugar puede reidentificar, sobre todo en grupos
  pequeños. Si respuestas individuales ligadas a algo identificable pasan por
  nuestros sistemas, se aplica el art. 9 aunque después solo publiquemos agregados.
- **TJUE, EDPS c. SRB (C-413/23 P, 4 de septiembre de 2025):** unos datos
  seudonimizados pueden no ser personales para un destinatario que no puede
  reidentificar. No nos ampara: controlamos el servidor que recibe las peticiones
  (y con ellas la IP), así que tenemos esos medios.
- **Digital Omnibus (COM(2025) 837):** la reforma del RGPD propuesta en noviembre
  de 2025 sigue en negociación, sin texto aprobado. Su definición «relativa» de
  dato personal tiene la oposición del EDPB y el EDPS, y el compromiso del Consejo
  filtrado la elimina. Las normas de cookies podrían quedarse en ePrivacy. La parte
  de IA del paquete sí se aprobó por separado. Revisar su estado antes de decidir:
  no relajaría el caso de la ideología.
- **Almacenamiento en el dispositivo:** sigue regulado por ePrivacy (en España,
  LSSI art. 22.2). Guardar una preferencia que pide el propio usuario no requiere
  consentimiento; identificadores para contar o seguir a personas, sí.

## Estado del código

### Web: correcta

- La única petición de red es la descarga de `data/quiz-<test>.json` del mismo
  origen (`webpage/Quiz.tsx`). Sin analítica, cookies, scripts, fuentes ni CDNs de
  terceros.
- `localStorage` solo guarda el tema claro u oscuro (`webpage/App.tsx`).
- El pie dice «Sin registro. El cálculo se hace en tu navegador.»: hoy es cierto.

### Alojamiento (`infra/lib/frontend-stack.ts`): correcto

- CloudFront no tiene registros de acceso: no se guardan IPs de visitantes.
- `Referrer-Policy: no-referrer`.
- El WAF es opcional y se configura fuera del repositorio: si se le activa el
  registro, guardaría IPs. Revisarlo al configurarlo.

### Backend de recogida (`infra/lib/backend-stack.ts`): desactivado, a revisar

Sin etapa ni endpoint público, como indica el propio código. Antes de activarlo:

| Punto | Problema | Norma |
|---|---|---|
| La ruta mete el cuerpo de la petición tal cual en la cola (`'$request.body'`) y el plan es guardar cada envío en `ResponsesBucket` | Son respuestas individuales de ideología, no agregados; sin esquema, el cliente puede enviar cualquier cosa | Art. 9 RGPD, art. 9.1 LOPDGDD, minimización (art. 5.1.c) |
| `ResponsesBucket` sin regla de caducidad | Los datos se guardarían indefinidamente | Limitación del plazo de conservación (art. 5.1.e) |
| `RemovalPolicy.RETAIN` en bucket y colas | Borrar la infraestructura no borra los datos | Conservación (art. 5.1.e) y supresión (art. 17) |
| IP en API Gateway y en el WAF | Mientras pasen IPs junto a respuestas, son datos personales | Art. 4.1; no registrarlas en ninguna capa |
| Texto del pie | Pasaría a ser engañoso | Transparencia (arts. 5.1.a y 13) |
| Tratamiento de opiniones políticas a escala | Probablemente exige evaluación de impacto | Art. 35.3.b |

## Vía razonable si se quiere recoger algo

Que a nuestros sistemas no llegue ningún dato personal:

- Enviar solo contadores gruesos (p. ej. «primer partido: X», versión del test),
  nunca el conjunto de respuestas.
- Sin cookies ni identificadores, tampoco aleatorios por persona.
- Sin registrar IPs en API Gateway, WAF ni otras capas; verificarlo, no suponerlo.
- Publicar solo agregados con un mínimo de participantes por grupo.
- Cambiar el texto del pie a la vez que se active el envío.

## Fuentes

- [BOE: Ley Orgánica 3/2018 (LOPDGDD)](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673)
- [AEPD: bases de legitimación para categorías especiales de datos](https://www.aepd.es/preguntas-frecuentes/2-rgpd/5-bases-juridicas-de-los-tratamientos/FAQ-0215-cuales-son-las-bases-de-legitimacion-para-el-tratamiento-de-las-categorias-especiales-de-datos)
- [Jones Day: EDPS v SRB](https://www.jonesday.com/es/insights/2025/09/cjeu-clarifies-scope-of-personal-data-in-edps-v-srb-decision)
- [Clifford Chance: datos seudonimizados tras EDPS v SRB](https://www.cliffordchance.com/insights/resources/blogs/talking-tech/en/articles/2025/09/pseudonymized-data-after-edps-v-srb.html)
- [Garrigues: claves de EDPS v SRB](https://www.garrigues.com/en_GB/new/pseudonymized-data-personal-data-key-points-following-european-court-justices-judgment-edps-v)
- [Acompli: estado del Digital Omnibus (septiembre de 2026)](https://acompli.ie/news/digital-omnibus-gdpr-cookies-status-september-2026/)
- [IAPP: el compromiso del Consejo elimina la nueva definición de dato personal](https://iapp.org/news/a/eu-member-states-leaked-digital-omnibus-compromise-proposal-eliminates-revised-gdpr-definition-of-personal-data)
- [iubenda: cambios propuestos por el Digital Omnibus](https://www.iubenda.com/en/blog/eu-digital-omnibus-gdpr-changes-proposed-amendments-explained/)
