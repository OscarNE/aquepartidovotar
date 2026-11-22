# Revisión final: test votaciones

Generado por la pipeline (`aqpv pipeline`); no editar. Cada decisión la toma Opus con solo lo que va en su entrada; su registro completo está en `data/proposals/revision_preguntas.jsonl`, `revision_efectos.jsonl` y `revision_corrientes.jsonl`.

## Preguntas con defectos en sus efectos

### `bioetica-educacion-sexual-escuelas@cee852762d7b71b5`: reescribir

Por qué: Solo la PNL leg15-s164-20260226-v001 trata esto: separa a quienes apoyan garantizarla en todos los centros (PSOE, Sumar, Podemos, ERC, Bildu, BNG) de quienes no (PP, Vox, Junts, PNV). Ninguna votación distingue exención, competencia autonómica o solo familias; se unen.

Antes:

**¿Qué papel debería tener la educación sexual en los centros educativos?**

_La Ley Orgánica 1/2023 de salud sexual y reproductiva incluye la educación sexual entre sus materias. Existen posturas distintas sobre cuánto debe garantizarla el Estado de forma uniforme y cuánto deben decidir las comunidades, los centros o las familias._

- `garantia-comun`: Que el Estado la garantice en todos los centros con contenidos comunes obligatorios para todo el alumnado
- `comun-con-exencion`: Que haya contenidos comunes en todos los centros, pero con posibilidad de que las familias eximan a sus hijos
- `competencia-autonomica`: Que cada comunidad o centro decida si la imparte y con qué contenidos, sin mínimos comunes estatales
- `solo-familias`: Que no forme parte de la enseñanza reglada y sea responsabilidad exclusiva de las familias

- Defecto: las respuestas «comun-con-exencion» y «competencia-autonomica» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería el Estado garantizar la educación sexual en todos los centros educativos?**

_La Ley Orgánica 1/2023 de salud sexual y reproductiva incluye la educación sexual integral. Hay quien pide que el Estado asegure que se imparte de forma efectiva en todos los centros, y hay quien prefiere que no sea una obligación fijada por el Estado._

- `garantia-comun`: Sí, el Estado debería garantizar que se imparta de forma efectiva en todos los centros
- `sin-garantia-estatal`: No, deberían decidirlo las comunidades, los centros o las familias, sin obligación estatal

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:11:54+00:00</sub>

### `bioetica-morir-dignamente@1aa1074151a9378c`: reescribir

Por qué: La única votación del pack (leg15-s185-20260611-v042) solo separa apoyar o no la reforma procesal: PP y Vox votaron no, el resto sí. «Mantener», «endurecer» y «prohibir» no se distinguen; además, «menos requisitos» no consta en el pack.

Antes:

**¿Cuál de estas posturas se acerca más a la tuya sobre la regulación de la ayuda para morir (eutanasia) en España?**

_La ayuda para morir está regulada por ley en España. El Congreso votó iniciar la tramitación de una reforma de aspectos procesales de esta materia, propuesta por el Parlamento de Cataluña._

- `facilitar`: Debería regularse de forma más flexible, con menos requisitos de acceso.
- `mantener`: Debería mantenerse la regulación tal como está ahora.
- `endurecer`: Debería regularse de forma más estricta, con más requisitos de acceso.
- `prohibir`: Debería dejar de estar permitida por la ley.

- Defecto: las respuestas «endurecer» y «prohibir» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué debería hacerse con la regulación de la ayuda para morir (eutanasia) en España?**

_La ayuda para morir está regulada por ley en España. El Congreso votó si empezaba a tramitar una reforma de aspectos procesales de esta materia, propuesta por el Parlamento de Cataluña._

- `reformar`: Debería reformarse en sus aspectos procesales para reforzar este derecho.
- `no-reformar`: No debería reformarse así: mejor mantenerla como está o restringirla.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:26:54+00:00</sub>

### `economia-empresa-publica-supermercado@a30c9c1f6093ad72`: reescribir

Por qué: La empresa pública de generación no figura en el pack; «empresa-y-precios» y «solo-precios» suman igual. Se sustituye por el impuesto permanente (v003), que separa al PSOE (abstención) de su sí a limitar precios (v004).

Antes:

**¿Qué papel debería tener el Estado en el sector de la energía: operar con una empresa propia, limitar precios, ambas cosas o ninguna?**

_En septiembre de 2026 el Congreso votó dos propuestas sobre energía: constituir una empresa pública de generación con control público de todo el proceso hasta el consumidor, y establecer mecanismos de intervención y limitación de los precios de carburantes y electricidad. Ninguna salió adelante._

- `empresa-y-precios`: Crear una empresa pública de generación y, además, limitar los precios de carburantes y electricidad
- `solo-empresa`: Crear una empresa pública de generación, pero sin limitar los precios de carburantes y electricidad
- `solo-precios`: No crear una empresa pública de generación, pero sí limitar los precios de carburantes y electricidad
- `ninguna`: No crear una empresa pública de generación ni limitar los precios de carburantes y electricidad

- Defecto: las respuestas «empresa-y-precios» y «solo-precios» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué debería hacer el Estado ante los precios de la energía: limitar los precios, gravar los beneficios extraordinarios de las grandes energéticas, ambas cosas o ninguna?**

_En septiembre de 2026 el Congreso votó dos propuestas: crear mecanismos para intervenir y limitar los precios de los carburantes y la electricidad, y crear un impuesto permanente sobre los beneficios extraordinarios de las grandes empresas energéticas y petroleras. Ninguna de las dos salió adelante._

- `limitar-y-gravar`: Limitar los precios de carburantes y electricidad y crear un impuesto permanente a los beneficios extraordinarios de las energéticas
- `solo-precios`: Limitar los precios de carburantes y electricidad, sin crear un impuesto permanente a los beneficios extraordinarios de las energéticas
- `ninguna`: No limitar los precios de carburantes y electricidad ni crear un impuesto permanente a los beneficios extraordinarios de las energéticas

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:26:51+00:00</sub>

### `economia-rebaja-iva-alimentos@e102b5581cad083b`: reescribir

Por qué: «limitar-margenes» y «empresa-publica» tienen efectos idénticos: en v006 y v007 (16-09-2026) cada partido votó igual. Se unen en una sola respuesta de intervención en la distribución. Se mantienen la rebaja de IVA y la opción de no intervenir.

Antes:

**Ante la evolución de los precios de los alimentos, ¿qué actuación pública, si alguna, te parece más adecuada?**

_En el Congreso se han votado distintas propuestas sobre los precios de los alimentos: rebajar el IVA, limitar los márgenes de las grandes distribuidoras o crear un supermercado público. También hay posiciones que no apoyan ninguna de ellas._

- `rebajar-iva`: Rebajar temporalmente el IVA de los alimentos básicos.
- `limitar-margenes`: Limitar por ley los márgenes de beneficio de las grandes distribuidoras.
- `empresa-publica`: Crear una empresa pública de distribución de alimentos básicos.
- `mercado`: Dejar que el mercado fije los precios, sin rebajas de IVA ni límites a márgenes.

- Defecto: las respuestas «limitar-margenes» y «empresa-publica» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**Ante la evolución de los precios de los alimentos, ¿qué actuación pública, si alguna, te parece más adecuada?**

_En el Congreso se han votado distintas propuestas sobre los precios de los alimentos: rebajar el IVA de los alimentos básicos, o que el sector público intervenga en la distribución limitando los márgenes de las grandes distribuidoras o creando un supermercado público. También hay posiciones que no apoyan ninguna de ellas._

- `rebajar-iva`: Rebajar temporalmente el IVA de los alimentos básicos.
- `intervenir-distribucion`: Limitar los márgenes de las grandes distribuidoras o crear un supermercado público.
- `mercado`: Dejar que el mercado fije los precios, sin rebajas de IVA ni límites a márgenes.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:16+00:00</sub>

### `educacion-educacion-afectivo-sexual@73112b36b54eef29`: reescribir

Por qué: Las votaciones s164 (garantizar) y s191 (impulsar) solo distinguen tres posturas: sí a ambas, no a garantizar pero sí a impulsar (PNV) y no a ambas (PP, Vox). Uno «opcional-familias» y «fuera-escuela», que solo difieren en intensidad.

Antes:

**¿Qué papel debería tener la educación afectivo-sexual en los colegios e institutos?**

_Está en juego si los centros deben garantizar esta formación a todo el alumnado o si debe depender más de las familias y de cada centro._

- `garantizada-todos`: Debe garantizarse a todo el alumnado en todos los centros, como parte obligatoria de la enseñanza.
- `impulsar-flexible`: Debe impulsarse desde las administraciones, pero cada comunidad o centro decide cómo y con qué contenidos.
- `opcional-familias`: Debe ofrecerse solo como actividad opcional, con permiso previo de las familias.
- `fuera-escuela`: Debe quedar fuera de la escuela y ser asunto exclusivo de las familias.

- Defecto: las respuestas «opcional-familias» y «fuera-escuela» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué papel debería tener la educación afectivo-sexual en los colegios e institutos?**

_Se debate si las administraciones deben garantizar esta formación a todo el alumnado, impulsarla dejando margen a cada comunidad o centro, o no promoverla y dejar que decidan las familias._

- `garantizada-todos`: Debe garantizarse a todo el alumnado en todos los centros, como parte obligatoria de la enseñanza.
- `impulsar-flexible`: Debe impulsarse desde las administraciones, pero cada comunidad o centro decide cómo y con qué contenidos.
- `decidan-familias`: No deben promoverla las administraciones; debe depender de lo que decida cada familia sobre sus hijos.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T16:22:18+00:00</sub>

### `educacion-pasar-curso-suspensos@79ae15a095835cfc`: reescribir

Por qué: La votación v010 (modelo sin pasar de curso con suspensas: PP y VOX sí, resto no) solo separa exigir aprobarlo todo frente a permitir suspensos. Las tres variantes permisivas solo cambian en intensidad y se unen en una respuesta.

Antes:

**¿Debería poder un alumno pasar de curso u obtener el título con asignaturas suspensas?**

_Quienes defienden exigir aprobarlo todo lo ven como una forma de reforzar la exigencia académica; quienes defienden permitir excepciones buscan evitar repeticiones y el abandono escolar._

- `nunca`: No, para pasar de curso u obtener el título hay que aprobar todas las asignaturas.
- `excepcional`: Solo de forma excepcional, con un límite fijo de muy pocas asignaturas suspensas.
- `decide-equipo-docente`: Sí, cuando el equipo docente lo decida según la evolución global de cada alumno.
- `regla-general`: Sí, como regla general, recuperando los suspensos con refuerzo y sin repetir curso.

- Defecto: las respuestas «excepcional» y «decide-equipo-docente» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura
- Defecto: las respuestas «excepcional» y «regla-general» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura
- Defecto: las respuestas «decide-equipo-docente» y «regla-general» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería poder un alumno pasar de curso u obtener el título con asignaturas suspensas?**

_Quienes defienden exigir aprobarlo todo lo ven como una forma de reforzar la exigencia académica; quienes defienden permitir suspensos buscan evitar repeticiones y el abandono escolar._

- `nunca`: No, para pasar de curso u obtener el título hay que aprobar todas las asignaturas.
- `con-suspensas`: Sí, se puede pasar de curso u obtener el título con alguna asignatura suspensa.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:26:48+00:00</sub>

### `igualdad-conciliacion-ley@6a9fb1329d22a1e6`: reescribir

Por qué: Solo hay una votación (leg15-s137-20251014-v002): sí de PP y Vox a tramitar una ley específica, no del resto. Las respuestas sobre reformar normas o pactar en empresas valen 0 para todos; se reducen a dos posturas votadas.

Antes:

**¿Por qué vía debería facilitarse la conciliación entre la vida laboral y la familiar?**

_Se pueden facilitar la conciliación y el reparto de responsabilidades familiares por distintas vías: una ley específica, cambios en las normas y ayudas que ya existen, o acuerdos entre empresas y trabajadores. En octubre de 2025 el Congreso votó si tramitar una proposición de ley de conciliación y corresponsabilidad familiar._

- `ley-especifica`: Aprobar una ley específica que fije derechos de conciliación comunes para todos los trabajadores.
- `reformar-normas-actuales`: Modificar las normas y ayudas ya vigentes, sin crear una ley específica nueva.
- `pacto-empresa-trabajador`: Dejar que empresas y trabajadores pacten las condiciones, con una regulación mínima.
- `mantener-actual`: Mantener sin cambios los permisos y ayudas que existen actualmente.

- Defecto: la respuesta «reformar-normas-actuales» vale 0 para todos los partidos: no aporta nada al resultado
- Defecto: la respuesta «pacto-empresa-trabajador» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**¿Debería aprobarse una ley específica de conciliación y corresponsabilidad familiar?**

_La conciliación entre la vida laboral y la familiar y el reparto de responsabilidades en el hogar pueden regularse en una ley propia o dentro de las normas que ya existen. En octubre de 2025 el Congreso votó si tramitar una proposición de ley específica de conciliación y corresponsabilidad familiar, y no salió adelante._

- `ley-especifica`: Sí, con una ley propia que reúna los derechos de conciliación de todos los trabajadores.
- `sin-ley-especifica`: No, la conciliación debe seguir regulándose dentro de las normas que ya existen.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:41:45+00:00</sub>

### `igualdad-justicia-especializada-violencia@d2bf8cee752305f2`: reescribir

Por qué: Solo leg15-s102-20250325-v002 lo respalda: PP, Junts y PNV votaron sí y el resto no. Las tres alternativas a la ley no se distinguen en ninguna votación, así que se unen en una sola: no aprobar esa ley.

Antes:

**¿Cómo debería organizarse la atención judicial de los casos de violencia sobre la mujer?**

_El Congreso rechazó una proposición de ley del PP para garantizar el funcionamiento de secciones judiciales dedicadas en exclusiva a la violencia sobre la mujer y la especialización de los jueces que las integran. La pregunta es qué modelo debería seguirse para estos casos._

- `ley-especializacion`: Aprobar una ley que garantice secciones judiciales específicas y jueces especializados.
- `reforzar-sin-ley`: Reforzar con más medios y formación las secciones actuales, sin aprobar una ley.
- `mantener-actual`: Mantener la organización actual de estos casos, sin cambios ni nuevos recursos.
- `juzgados-ordinarios`: Que estos casos los traten los juzgados ordinarios, sin secciones específicas.

- Defecto: las respuestas «reforzar-sin-ley» y «mantener-actual» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura
- Defecto: las respuestas «reforzar-sin-ley» y «juzgados-ordinarios» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura
- Defecto: las respuestas «mantener-actual» y «juzgados-ordinarios» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería aprobarse una ley que garantice secciones judiciales especializadas en violencia sobre la mujer?**

_El Congreso votó, y rechazó, una proposición de ley para garantizar el funcionamiento de secciones judiciales especializadas en violencia sobre la mujer y la especialización de los jueces que las integran. La pregunta es si debería aprobarse una ley así._

- `ley-especializacion`: Aprobar una ley que garantice secciones judiciales específicas y jueces especializados.
- `sin-ley-especifica`: No aprobar esa ley y resolver la atención de estos casos por otras vías.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:26:52+00:00</sub>

### `inmigracion-competencias-autonomicas@848360b98947fa63`: reescribir

Por qué: Ninguna votación distingue delegación parcial de amplia: la ley de delegación en Cataluña (s133-v001) y la de competencias no delegables (s098-v007) solo separan Estado exclusivo frente a delegar. Uno ambas respuestas.

Antes:

**¿Qué nivel de administración debería gestionar las competencias de inmigración, como los permisos de trabajo y residencia, el asilo y los pasos fronterizos?**

_En 2025 el Congreso votó una ley para delegar en Cataluña competencias estatales en materia de inmigración y también una iniciativa para que permisos de trabajo y residencia, asilo y pasos fronterizos sigan siendo exclusivamente del Estado._

- `solo-estado`: Todas deben seguir en manos del Estado, sin delegar ninguna en las comunidades autónomas.
- `delegar-parcial`: El Estado puede delegar algunas, como los permisos, en una comunidad que lo pida, y conservar el asilo y las fronteras.
- `delegar-amplia`: El Estado puede delegar en una comunidad que lo pida cualquiera de ellas, incluidos el asilo y las fronteras.

- Defecto: las respuestas «delegar-parcial» y «delegar-amplia» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué nivel de administración debería gestionar las competencias de inmigración, como los permisos de trabajo y residencia, el asilo y los pasos fronterizos?**

_En 2025 el Congreso votó una ley para delegar en Cataluña competencias estatales en materia de inmigración y también una iniciativa para que permisos de trabajo y residencia, asilo y pasos fronterizos sigan siendo exclusivamente del Estado._

- `solo-estado`: Todas deben seguir en manos del Estado, sin delegar ninguna en las comunidades autónomas.
- `delegar`: El Estado puede delegar estas competencias en una comunidad autónoma que lo pida.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:06+00:00</sub>

### `inmigracion-migracion-laboral-puntos@aa332cde1545a397`: reescribir

Por qué: Solo la votación v017 (sistema de puntos) trata este asunto: a favor PP y Junts, en contra el resto, Vox incluido. «necesidad-sectores» y «limitar-entrada» no corresponden a nada votado. Queda sí o no al sistema de puntos.

Antes:

**¿Con qué criterio debería decidirse qué personas extranjeras pueden venir a España a trabajar?**

_Hoy se conceden permisos de trabajo y residencia a quienes vienen de fuera de la UE. En el Congreso se ha debatido si cambiar el criterio de selección, por ejemplo con un sistema de puntos que valore formación, experiencia, idioma e integración, y con contratación en el país de origen._

- `puntos-perfil`: Por el perfil de cada persona: puntos según formación, experiencia, idioma e integración.
- `necesidad-sectores`: Por las necesidades de empleo: contratar solo donde falte mano de obra.
- `mantener-reglas`: Con las reglas actuales de permisos de trabajo y residencia, sin cambiarlas.
- `limitar-entrada`: Limitando la entrada para trabajar a casos muy excepcionales.

- Defecto: la respuesta «necesidad-sectores» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**¿Debería elegirse por un sistema de puntos a las personas de fuera de la UE que vienen a trabajar a España?**

_En el Congreso se ha votado una propuesta de dar permisos temporales de residencia y trabajo mediante un sistema de puntos que valore formación, experiencia, idioma e integración, con contratación en el país de origen y migración circular. La propuesta no salió adelante._

- `puntos-perfil`: Sí, con puntos según formación, experiencia, idioma e integración de cada persona.
- `sin-puntos`: No, los permisos de trabajo no deberían darse con un sistema de puntos.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:28+00:00</sub>

### `institucional-control-ayudas-contratos-publicos@fe527f3a2762e9c0`: reescribir

Por qué: «tribunales-controles» no corresponde a nada votado. «revision-gobierno» y «control-parlamentario» coinciden (v031, v035, v036, v050). Añado la Oficina de prevención de la corrupción (s131-v002), que separa a los partidos al revés, y una opción para quien apoya ambas (BNG).

Antes:

**Cuando hay sospechas sobre contratos o ayudas públicas concedidas por el Gobierno, ¿quién debería investigarlas?**

_En el Congreso se han votado iniciativas sobre contratos de mascarillas y el rescate de una aerolínea que pedían auditorías externas, revisar acuerdos del Gobierno y dar acceso a los expedientes. Quienes las apoyan buscan más control y transparencia; quienes las rechazan señalan que ya existen tribunales y controles administrativos y que no corresponde al Congreso sustituirlos._

- `auditoria-externa`: Un organismo independiente ajeno al Gobierno, mediante auditoría con informe público
- `revision-gobierno`: El propio Gobierno, revisando sus decisiones y rindiendo cuentas ante el Congreso
- `control-parlamentario`: El Congreso, con acceso directo a los expedientes completos
- `tribunales-controles`: Los tribunales y los controles administrativos ordinarios ya existentes

- Defecto: la respuesta «tribunales-controles» vale 0 para todos los partidos: no aporta nada al resultado
- Defecto: las respuestas «revision-gobierno» y «control-parlamentario» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**Cuando hay sospechas sobre contratos o ayudas públicas concedidas por el Gobierno, ¿qué preferirías para controlarlas mejor?**

_En el Congreso se han votado iniciativas sobre contratos de mascarillas y el rescate de una aerolínea. Pedían que el Gobierno revisara esas decisiones y diera al Congreso acceso completo a los expedientes. También se votó crear una oficina pública dedicada a prevenir la corrupción._

- `control-parlamentario`: Que el Gobierno revise esas decisiones y entregue al Congreso los expedientes completos
- `oficina-prevencion`: Crear una oficina pública dedicada a prevenir la corrupción en la gestión pública
- `ambas-medidas`: Ambas cosas: entregar los expedientes al Congreso y crear esa oficina pública

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:17+00:00</sub>

### `institucional-presupuestos-estado-nacion@4ca6c39fc3e2a506`: reescribir

Por qué: Prorrogar, negociar y presentar igualmente valen 0: ninguna votación los separa. v018 (cuestión de confianza si no hay elecciones) y v013 separan seguir gobernando (no) de someterse al Congreso o a las urnas (sí: PP, Vox, Junts). Confianza y elecciones van en el mismo lado: se unen.

Antes:

**Cuando un Gobierno no cuenta con apoyos suficientes en el Congreso para aprobar sus Presupuestos, ¿qué le parece más adecuado que haga?**

_Los Presupuestos Generales del Estado necesitan mayoría en el Congreso. Si no se aprueban unos nuevos, siguen vigentes los del año anterior (Presupuestos prorrogados). El Gobierno también puede negociar apoyos, presentar el proyecto aunque pueda ser rechazado, plantear una cuestión de confianza ante el Congreso o convocar elecciones anticipadas._

- `prorrogar`: Mantener los Presupuestos prorrogados y no presentar unos nuevos
- `negociar-antes`: Seguir negociando y presentar el proyecto solo cuando tenga la mayoría asegurada
- `presentar-igualmente`: Presentar el proyecto en el Congreso aunque pueda ser rechazado
- `cuestion-confianza`: Plantear una cuestión de confianza ante el Congreso
- `convocar-elecciones`: Convocar elecciones anticipadas

- Defecto: la respuesta «prorrogar» vale 0 para todos los partidos: no aporta nada al resultado
- Defecto: la respuesta «negociar-antes» vale 0 para todos los partidos: no aporta nada al resultado
- Defecto: la respuesta «presentar-igualmente» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**Cuando un Gobierno no cuenta con apoyos suficientes en el Congreso para aprobar sus Presupuestos, ¿qué le parece más adecuado que haga?**

_Los Presupuestos Generales del Estado necesitan mayoría en el Congreso. Si no se aprueban unos nuevos, siguen vigentes los del año anterior (Presupuestos prorrogados). El Gobierno puede seguir gobernando mientras busca apoyos, o bien comprobar si conserva la confianza del Congreso mediante una cuestión de confianza o convocar elecciones anticipadas._

- `seguir-negociando`: Seguir gobernando con los Presupuestos prorrogados mientras negocia nuevos apoyos
- `confianza-o-elecciones`: Plantear una cuestión de confianza en el Congreso o convocar elecciones anticipadas

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:22+00:00</sub>

### `institucional-responsabilidad-gobierno-corrupcion@e4d67f321a995959`: reescribir

Por qué: «dimision» y «cuestion-confianza» tienen efectos idénticos; las votaciones v018 (cuestión de confianza) y v019 (dimisión) del 25-06-2026 tienen las mismas posiciones de todos los partidos. Se unen en una sola respuesta.

Antes:

**Cuando hay investigaciones judiciales sobre presunta corrupción que afectan a cargos o personas vinculadas a un Gobierno, ¿qué consecuencias políticas, si las hay, debería asumir ese Gobierno?**

_En el Congreso se votaron mociones que pedían al Gobierno o a su presidente asumir responsabilidades políticas, dimitir o plantear una cuestión de confianza. Los grupos discrepan sobre cuándo y de qué forma deben exigirse esas responsabilidades, y si deben esperar a decisiones judiciales._

- `dimision`: El presidente debería dimitir, sin esperar a decisiones judiciales.
- `cuestion-confianza`: El presidente debería plantear una cuestión de confianza ante el Congreso.
- `responsabilidad-sin-dimision`: El Gobierno debería asumir responsabilidades políticas, pero sin dimitir ni plantear una cuestión de confianza.
- `esperar-justicia`: El Gobierno no debería afrontar consecuencias políticas hasta que haya decisiones judiciales.

- Defecto: las respuestas «dimision» y «cuestion-confianza» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**Cuando hay investigaciones judiciales sobre presunta corrupción que afectan a cargos o personas vinculadas a un Gobierno, ¿qué consecuencias políticas, si las hay, debería asumir ese Gobierno?**

_En el Congreso se votaron mociones que pedían al Gobierno o a su presidente asumir responsabilidades políticas, dimitir o plantear una cuestión de confianza. Los grupos discrepan sobre cuándo y de qué forma deben exigirse esas responsabilidades, y si deben esperar a decisiones judiciales._

- `dimision-o-confianza`: El presidente debería dimitir o someterse a una cuestión de confianza, sin esperar a decisiones judiciales.
- `responsabilidad-sin-dimision`: El Gobierno debería asumir responsabilidades políticas, pero sin dimitir ni plantear una cuestión de confianza.
- `esperar-justicia`: El Gobierno no debería afrontar consecuencias políticas hasta que haya decisiones judiciales.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:41:48+00:00</sub>

### `lgtbi-difusion-terapias-internet@f8fd622106a059eb`: reescribir

Por qué: «solo-publicidad» vale 0 para todos: ninguna votación del pack separa publicidad comercial de otros mensajes. La moción v015 solo distingue entre prohibir la promoción o no. Se quita y quedan las dos posturas votadas.

Antes:

**¿Qué debería hacer el Estado respecto a la promoción y difusión de las prácticas que buscan modificar la orientación sexual o la identidad de género de una persona, también en internet?**

_Se denomina «terapias de conversión» a las prácticas que buscan modificar la orientación sexual o la identidad de género de una persona. Quienes defienden prohibir su promoción y difusión señalan el posible daño a quienes las reciben. Quienes se oponen señalan que prohibirlas limitaría contenidos y mensajes protegidos por la libertad de expresión. El Congreso votó una moción que incluía prohibir esa promoción y difusión, también en internet._

- `prohibir-todo`: Prohibir toda su promoción y difusión, también en internet.
- `solo-publicidad`: Prohibir solo su publicidad comercial y permitir otros mensajes.
- `sin-prohibicion`: No prohibir su difusión y permitirla como cualquier otra opinión.

- Defecto: la respuesta «solo-publicidad» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**¿Qué debería hacer el Estado respecto a la promoción y difusión de las prácticas que buscan modificar la orientación sexual o la identidad de género de una persona, también en internet?**

_Se denomina «terapias de conversión» a las prácticas que buscan modificar la orientación sexual o la identidad de género de una persona. Quienes defienden prohibir su promoción y difusión señalan el posible daño a quienes las reciben. Quienes se oponen señalan que prohibirlas limitaría contenidos y mensajes protegidos por la libertad de expresión. El Congreso votó una moción que incluía prohibir esa promoción y difusión, también en internet._

- `prohibir-todo`: Prohibir su promoción y difusión, también en internet.
- `sin-prohibicion`: No prohibir su difusión y permitirla como cualquier otra opinión.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:05+00:00</sub>

### `medio_ambiente-lobo-ganaderia@5d9eda02e090dbc7`: reescribir

Por qué: Solo hay una votación sobre el lobo (23-04-2024): PP, Vox, Junts y PNV a favor y PSOE, Sumar, Podemos, ERC y BNG en contra. «flexibilizar» y «prioridad» son iguales; «proteger-compensar» es casi todo ceros. Quedan las dos posturas votadas.

Antes:

**¿Cómo se debería equilibrar la protección del lobo con la ganadería?**

_El lobo es una especie protegida, pero sus ataques causan pérdidas a los ganaderos que crían animales en el campo abierto, sobre todo en zonas rurales que pierden población._

- `proteccion-estricta`: Mantener una protección estricta del lobo en todo el país
- `proteger-compensar`: Protegerlo y compensar mejor a los ganaderos afectados
- `flexibilizar-zonas`: Dar más margen para controlar su población donde haya más daños
- `prioridad-ganaderia`: Dar prioridad a la ganadería y al medio rural sobre la protección del lobo

- Defecto: las respuestas «flexibilizar-zonas» y «prioridad-ganaderia» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería hacerse una ley nueva sobre cómo se protege al lobo y cómo convive con la ganadería?**

_El lobo es una especie protegida, pero sus ataques causan pérdidas a los ganaderos que crían animales en el campo abierto, sobre todo en zonas rurales que pierden población._

- `proteccion-actual`: No, mantener la protección del lobo tal como está ahora
- `ley-compatibilizar`: Sí, una ley que haga su protección compatible con la ganadería

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:11+00:00</sub>

### `medio_ambiente-pacto-verde-clima@995093e3e8df1a28`: reescribir

Por qué: Ninguna votación separa «acelerar» de «mantener»: la PNL del Pacto Verde (s111-v001) solo distingue el apoyo del rechazo. Se unen en una sola respuesta. Se mantienen «suavizar» (PP: votó no a respaldarlos y se abstuvo ante derogarlos) y «abandonar» (Vox).

Antes:

**¿Qué debería hacer España con los compromisos europeos e internacionales contra el cambio climático?**

_El Pacto Verde Europeo y el Acuerdo de París fijan objetivos para reducir emisiones hasta alcanzar la neutralidad climática en 2050. Suponen inversiones y cambios en la industria, el transporte y el campo, y algunos sectores se quejan de que les cuestan caros._

- `acelerar`: Cumplirlos e ir incluso más rápido en la transición energética
- `mantener`: Mantenerlos y seguir aplicándolos como hasta ahora
- `suavizar`: Mantener el objetivo, pero suavizar las normas que afectan al campo y la industria
- `abandonar`: Rechazarlos y revertir las políticas que se han derivado de ellos

- Defecto: las respuestas «acelerar» y «mantener» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué debería hacer España con los compromisos europeos e internacionales contra el cambio climático?**

_El Pacto Verde Europeo y el Acuerdo de París fijan objetivos para reducir emisiones hasta alcanzar la neutralidad climática en 2050. Suponen inversiones y cambios en la industria, el transporte y el campo, y algunos sectores se quejan de que les cuestan caros._

- `mantener`: Mantenerlos y seguir aplicando las políticas para cumplirlos
- `suavizar`: Conservar el objetivo, pero rebajar las exigencias al campo y la industria
- `abandonar`: Rechazarlos y revertir las políticas que se han derivado de ellos

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:20+00:00</sub>

### `memoria-ley-memoria-democratica-alcance@f9cd587faa81050b`: reescribir

Por qué: «ampliar» y «mantener» tienen el mismo signo para todos. Las votaciones (v005, PNL 23-5-2024, RDL 6/2026, Patronato) solo separan apoyar o rechazar la aplicación y ampliación. Ninguna vota la retirada de subvenciones, así que «reducir» y «suprimir» se funden en una.

Antes:

**¿Qué debería hacer el Estado con las políticas de memoria sobre la Guerra Civil y la dictadura franquista?**

_La Ley de Memoria Democrática de 2022 regula medidas como la retirada de símbolos franquistas, el reconocimiento y la reparación de víctimas, la devolución de bienes incautados y un banco estatal de ADN de desaparecidos. Algunas comunidades autónomas han aprobado leyes propias que la sustituyen en su territorio. En el Congreso se ha propuesto tanto ampliarla a nuevos colectivos e indemnizaciones como retirar las subvenciones vinculadas a ella._

- `ampliar`: Ampliarlas a más colectivos de víctimas y estudiar nuevas indemnizaciones
- `mantener`: Mantenerlas como están y garantizar que se apliquen plenamente
- `reducir`: Reducir su alcance y la financiación pública que reciben
- `suprimir`: Suprimirlas y retirar todas las subvenciones públicas vinculadas

- Defecto: las respuestas «ampliar» y «mantener» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué debería hacer el Estado con las políticas de memoria sobre la Guerra Civil y la dictadura franquista?**

_La Ley de Memoria Democrática de 2022 regula medidas como la retirada de símbolos franquistas y el reconocimiento y la reparación de víctimas. Algunas comunidades autónomas han aprobado leyes propias en su territorio. En el Congreso se ha votado si exigir que la ley se aplique en todo el país y si ampliarla a nuevos colectivos de víctimas, como las mujeres internadas en el Patronato de Protección a la Mujer._

- `aplicar-ampliar`: Garantizar que se apliquen en todo el país y ampliarlas a nuevos colectivos de víctimas
- `no-ampliar`: No ampliarlas y dejar que cada comunidad autónoma las sustituya por leyes propias

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T16:22:25+00:00</sub>

### `memoria-leyes-memoria-democratica@af9d35e57b5f1821`: reescribir

Por qué: Ninguna votación separa ampliar de mantener ni sustituir de derogar: v005, s040, s169 y Patronato oponen solo PP y Vox (no) al resto (sí; Junts se abstiene en s169). Uno las respuestas en dos posturas.

Antes:

**¿Qué debería hacer el Estado con la ley de memoria democrática aprobada en 2022?**

_La ley de memoria democrática de 2022 regula, entre otras cosas, el reconocimiento de víctimas de la guerra civil y la dictadura, la retirada de símbolos y la localización de fosas. Sus defensores destacan la reparación a las víctimas; sus críticos sostienen que reabre divisiones del pasado. En el Congreso se han votado iniciativas sobre su desarrollo, su derogación y su ampliación._

- `ampliar`: Mantener la ley y ampliarla con nuevas medidas y reconocimientos.
- `mantener`: Mantener la ley tal como está y aplicarla sin ampliarla.
- `sustituir`: Sustituir la ley por otra que trate el pasado de forma distinta.
- `derogar`: Derogar la ley y no sustituirla por ninguna otra.

- Defecto: las respuestas «ampliar» y «mantener» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura
- Defecto: las respuestas «sustituir» y «derogar» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué debería hacer el Estado con la ley de memoria democrática aprobada en 2022?**

_La ley de memoria democrática de 2022 regula, entre otras cosas, el reconocimiento de víctimas de la guerra civil y la dictadura, la retirada de símbolos y la localización de fosas. Sus defensores destacan la reparación a las víctimas; sus críticos sostienen que reabre divisiones del pasado. En el Congreso se han votado iniciativas sobre su desarrollo, su ampliación y el rechazo a derogarla._

- `mantener-ampliar`: Mantener la ley, aplicarla y, si hace falta, ampliar sus reconocimientos.
- `derogar-sustituir`: Derogar la ley o cambiarla por otra que trate el pasado de otra forma.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:23+00:00</sub>

### `memoria-politicas-memoria-democratica@05c938897520a3db`: reescribir

Por qué: En las votaciones del pack PP y Vox votan siempre no y el resto sí: catálogo de símbolos (v005), rechazo a derogar (s040-v004), Patronato y RDL 6/2026. Ninguna separa ampliar de mantener ni reducir de derogar. Quedan dos posturas.

Antes:

**¿Qué debería hacer el Estado con la actual Ley de Memoria Democrática?**

_La Ley de Memoria Democrática, de 2022, regula la retirada de símbolos franquistas, la reparación a víctimas de la Guerra Civil y la dictadura y otras actuaciones públicas. Algunas comunidades autónomas tienen normas propias de memoria, y otras han impulsado normas llamadas de «concordia» que sustituyen a las anteriores._

- `ampliar`: Ampliar la ley con nuevas medidas de reconocimiento y reparación a víctimas.
- `mantener`: Mantener la ley tal como está y cumplir las medidas que ya prevé.
- `reducir`: Reformar la ley para limitar sus medidas y centrarla en la reparación a víctimas.
- `derogar`: Derogar la ley y dejar de financiar con dinero público sus programas.

- Defecto: las respuestas «ampliar» y «mantener» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué debería hacer el Estado con la actual Ley de Memoria Democrática?**

_La Ley de Memoria Democrática, de 2022, regula la retirada de símbolos franquistas, la reparación a víctimas de la Guerra Civil y la dictadura y otras actuaciones públicas. Algunas comunidades autónomas tienen normas propias de memoria, y otras han impulsado normas llamadas de «concordia» que sustituyen a las anteriores._

- `aplicar-ampliar`: Cumplir la ley y ampliarla con más medidas de reconocimiento y reparación a víctimas.
- `limitar-derogar`: Limitar mucho la ley o derogarla, y sustituirla por normas con otro enfoque.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T16:25:33+00:00</sub>

### `memoria-simbolos-franquistas-retirada@087a91bbf15fa766`: reescribir

Por qué: Solo leg15-s019-20240206-v005 (presentar el catálogo de símbolos: PP y Vox no, resto sí) trata los símbolos. Ninguna votación separa retirar todos, retirar salvo valor artístico o contextualizar. Quedan dos posturas: catalogarlos o no.

Antes:

**¿Qué debería hacer el Estado con los símbolos y monumentos vinculados a la dictadura franquista que siguen en espacios públicos?**

_La Ley de Memoria Democrática de 2022 prevé un catálogo de símbolos y elementos vinculados a la dictadura. Existen posturas distintas sobre si deben retirarse, conservarse o mantenerse con explicación, y sobre qué criterios aplicar en cada caso._

- `retirar-todos`: Retirarlos todos de los espacios públicos, sin excepciones por su valor artístico
- `retirar-salvo-valor`: Retirarlos de los espacios públicos, salvo los de valor artístico, que irían a museos
- `contextualizar`: Mantenerlos en su lugar, con una explicación histórica sobre su origen
- `mantener-sin-actuar`: Mantenerlos en su lugar, sin ninguna actuación del Estado

- Defecto: la respuesta «contextualizar» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**¿Debería el Gobierno elaborar y presentar el catálogo de símbolos y elementos vinculados a la dictadura que prevé la Ley de Memoria Democrática?**

_La Ley de Memoria Democrática de 2022 prevé un catálogo de símbolos y elementos vinculados a la dictadura franquista. Hay posturas distintas sobre si el Estado debe elaborarlo y actuar sobre esos símbolos o no intervenir._

- `elaborar-catalogo`: Sí, el Gobierno debería elaborar y presentar ese catálogo
- `no-catalogo`: No, el Gobierno no debería elaborar ni aplicar ese catálogo

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:41:48+00:00</sub>

### `rural-agua-regadio@d8c831e0c86de460`: reescribir

Por qué: Solo v034 trata el riego: priorizar concesiones a explotaciones familiares (sí Sumar, Podemos, ERC, Bildu; no PP, PSOE, Vox, Junts, PNV). Zonas y recorte proporcional valen 0 y no se votaron. Compensar se apoya en ayudas por DANA o incendios, no en el riego.

Antes:

**Cuando hay sequía y el agua no basta para todo el riego agrario, ¿qué debería hacer la administración?**

_En una emergencia por sequía, el agua disponible para riego puede ser insuficiente. Se han planteado fórmulas distintas: repartirla según el tipo de explotación, según el uso de la tierra en cada zona, o mantener los derechos actuales y compensar las pérdidas._

- `prioridad-familiares`: Dar prioridad de riego a las explotaciones familiares y recortar el agua de las grandes explotaciones intensivas.
- `usos-por-zona`: Ajustar qué cultivos se riegan en cada zona a su disponibilidad de agua, con independencia del tamaño.
- `recorte-proporcional`: Recortar el agua de riego en la misma proporción a todas las explotaciones, según sus derechos actuales.
- `compensar-perdidas`: No recortar derechos de riego y compensar con ayudas públicas a quienes pierdan producción.

- Defecto: la respuesta «usos-por-zona» vale 0 para todos los partidos: no aporta nada al resultado
- Defecto: la respuesta «recorte-proporcional» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**¿Cómo debería repartirse el agua de riego entre las explotaciones agrarias?**

_El agua para regar es limitada y la administración la reparte mediante concesiones. Se ha planteado dar prioridad a la agricultura y ganadería familiar o mantener los mismos criterios para todas las explotaciones._

- `prioridad-familiares`: Dar prioridad en las concesiones de riego a las explotaciones familiares frente a las de fondos de inversión.
- `mismo-criterio`: Repartir las concesiones de riego con los mismos criterios para todas las explotaciones, sea cual sea su propietario.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:29+00:00</sub>

### `rural-catastrofes-seguros-ayudas@040b7b55e372ce26`: reescribir

Por qué: «ayuda-general» no corresponde a nada votado (0 en todos). En ayudas DANA/incendios y en la reforma de seguros agrarios, PSOE, Sumar, Podemos y Bildu votaron no o se abstuvieron: esa postura es no crear instrumentos nuevos y queda sin respuesta.

Antes:

**Cuando una catástrofe (incendio, inundación) daña explotaciones agrarias, ¿qué debería hacer principalmente el Estado para responder?**

_Tras una catástrofe, el Estado puede dar ayudas y medidas fiscales para compensar las pérdidas ya ocurridas. También puede apoyar seguros agrarios que cubran los ingresos del agricultor, contratados antes del daño. Otra opción es atender a los afectados con ayudas generales, sin medidas propias del sector._

- `ayudas-extraordinarias`: Dar ayudas extraordinarias al sector, con avales y medidas fiscales, después del daño.
- `seguros-renta`: Apoyar seguros agrarios que cubran los ingresos, contratados antes del daño.
- `ayuda-general`: Dar ayudas generales a los afectados, sin medidas específicas para el sector agrario.

- Defecto: la respuesta «ayuda-general» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**Cuando una catástrofe (incendio, inundación) daña explotaciones agrarias, ¿qué debería hacer principalmente el Estado para responder?**

_Tras una catástrofe, el Estado puede dar ayudas extraordinarias, avales y medidas fiscales para compensar las pérdidas ya ocurridas. También puede reformar los seguros agrarios para que cubran los ingresos del agricultor, contratados antes del daño. Otra opción es mantener los instrumentos que ya existen, sin crear medidas nuevas para el sector._

- `ayudas-extraordinarias`: Dar ayudas extraordinarias al sector, con avales y medidas fiscales, después del daño.
- `seguros-renta`: Apoyar seguros agrarios que cubran los ingresos, contratados antes del daño.
- `instrumentos-actuales`: Mantener los instrumentos actuales, sin crear ayudas ni seguros nuevos para el sector.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:41:47+00:00</sub>

### `sanidad-agencia-salud-publica@e6f3fda4bbab2514`: reescribir

Por qué: La única votación (leg15-s101-20250320-v019) separa crear la Agencia Estatal de Salud Pública (PSOE, Sumar, Podemos, ERC, Bildu, PNV) de no crearla (PP, VOX, Junts). «coordinacion-estatal» vale 0 para todos y el modelo autonómico no se votó aparte: se fusiona con no crearla.

Antes:

**¿Qué organismo debería encargarse de las funciones de vigilancia y coordinación de la salud pública en España?**

_El Congreso votó en marzo de 2025 el dictamen del proyecto de ley que crea la Agencia Estatal de Salud Pública y modifica la Ley General de Salud Pública. La salud pública es una materia en la que intervienen el Estado y las comunidades autónomas._

- `agencia-estatal-ejecutiva`: Una agencia estatal con funciones propias de vigilancia y gestión de la salud pública.
- `coordinacion-estatal`: Un órgano estatal que solo coordine a las comunidades, sin funciones propias de gestión.
- `estructuras-actuales`: Los organismos y mecanismos de coordinación que ya existen, sin crear ninguno nuevo.
- `competencia-autonomica`: Cada comunidad autónoma, con sus propios servicios y sin organismo estatal.

- Defecto: la respuesta «coordinacion-estatal» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**¿Debería crearse una agencia estatal dedicada a la vigilancia y coordinación de la salud pública?**

_En marzo de 2025 el Congreso votó el proyecto de ley que creaba la Agencia Estatal de Salud Pública y modificaba la Ley General de Salud Pública. En la salud pública intervienen tanto el Estado como las comunidades autónomas._

- `agencia-estatal-ejecutiva`: Sí, crear una agencia estatal con funciones propias de vigilancia y coordinación de la salud pública.
- `estructuras-actuales`: No, mantener los organismos actuales del Estado y de las comunidades, sin crear una agencia nueva.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:30+00:00</sub>

### `sanidad-agresiones-personal-sanitario@277c17ea1ecca324`: reescribir

Por qué: Solo hay una votación (leg15-s090-20250211-v002): PP y VOX a favor de la ley, el resto en contra. Nada separa «medidas-sin-ley» de «normas-generales» (mismo signo). Se unen en una sola postura contraria a una ley propia.

Antes:

**¿Qué debería hacer el Estado, en su caso, respecto a las agresiones al personal sanitario?**

_En 2025 el Congreso votó la tramitación de una proposición de ley sobre la violencia en el ámbito sanitario. Existen distintos enfoques: una norma propia, medidas de protección en los centros sin cambiar las leyes, o aplicar las normas generales._

- `ley-especifica`: Aprobar una ley estatal propia que regule la violencia contra el personal sanitario.
- `medidas-sin-ley`: Reforzar protocolos y medios de protección en los centros, sin aprobar una ley nueva.
- `normas-generales`: Aplicar a estas agresiones las normas generales, sin medidas propias del ámbito sanitario.

- Defecto: las respuestas «medidas-sin-ley» y «normas-generales» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería aprobarse una ley estatal específica sobre las agresiones al personal sanitario?**

_En 2025 el Congreso votó si tramitar una proposición de ley sobre la violencia en el ámbito sanitario. Unos defienden una norma propia para este ámbito; otros consideran que no hace falta una ley específica._

- `ley-especifica`: Aprobar una ley estatal propia que regule la violencia contra el personal sanitario.
- `sin-ley-propia`: No aprobar una ley propia y abordar estas agresiones con las normas y medios actuales.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T16:22:20+00:00</sub>

### `sanidad-profesionales-atencion-primaria@a682efc27eb12bb8`: reescribir

Por qué: La votación leg15-s052-20240627-v023 solo separa el apoyo (PP, VOX, PNV) del rechazo (PSOE, Sumar, Junts, Bildu) a esas medidas urgentes. «Condiciones-laborales» y «planificacion-formacion» valen 0 y «competencia-autonomica» no tiene votación propia. Se deja apoyo frente a rechazo.

Antes:

**¿Cómo crees que debería afrontarse la falta de profesionales sanitarios en atención primaria en periodos de alta demanda, como el verano?**

_El Congreso votó una proposición no de ley que pedía al Gobierno medidas urgentes para cubrir las necesidades de profesionales en atención primaria durante el verano, entre ellas priorizar la homologación de títulos extracomunitarios y permitir que los residentes de cuarto año atiendan pacientes con supervisión. Fue aprobada, con posiciones diversas entre los partidos._

- `medidas-urgentes`: Adoptar medidas urgentes de incorporación, como agilizar la homologación de títulos extracomunitarios o que residentes supervisados atiendan pacientes.
- `condiciones-laborales`: Mejorar sueldos, contratos y condiciones de trabajo en primaria para atraer y retener a los profesionales ya formados.
- `planificacion-formacion`: Planificar a largo plazo las necesidades y ampliar las plazas de formación sanitaria, sin cambiar los requisitos de acceso a la profesión.
- `competencia-autonomica`: Dejar la respuesta a las comunidades autónomas, con la coordinación del Ministerio dentro del reparto competencial vigente.

- Defecto: la respuesta «condiciones-laborales» vale 0 para todos los partidos: no aporta nada al resultado
- Defecto: la respuesta «planificacion-formacion» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**Ante la falta de profesionales en atención primaria en épocas de mucha demanda, como el verano, ¿qué prefieres?**

_El Congreso votó una propuesta que pedía al Gobierno trabajar con las comunidades autónomas y los profesionales en medidas urgentes para cubrir la falta de personal en atención primaria durante el verano. Entre ellas, dar prioridad a la homologación de títulos obtenidos fuera de la UE y que los residentes de cuarto año atiendan pacientes._

- `medidas-urgentes`: Aplicar medidas urgentes, como acelerar la homologación de títulos de fuera de la UE o que los residentes de último año atiendan pacientes.
- `procedimiento-ordinario`: No aplicar esas medidas excepcionales y mantener los procedimientos habituales de homologación de títulos y de formación de los residentes.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:42:07+00:00</sub>

### `sanidad-promocion-alimentacion-saludable@972435cfdaa2882e`: reescribir

Por qué: La única votación (leg15-s181-20260526-v001) solo separa tramitar la ley o no. Obligaciones e incentivos dan los mismos signos; campañas y no intervenir también coinciden en todos los partidos que votaron sí. Quedan dos posturas: ley o sin ley.

Antes:

**¿Qué papel debería tener el Estado para favorecer una alimentación saludable en la población?**

_El Congreso votó en 2026 iniciar la tramitación de una proposición de ley para promover el consumo de alimentos y bebidas saludables. Las medidas posibles son de distinto tipo: información y campañas, etiquetado, regulación de la publicidad o de los menús en centros públicos, o incentivos fiscales._

- `ley-con-obligaciones`: Aprobar una ley estatal que imponga obligaciones, por ejemplo sobre etiquetado, publicidad o impuestos.
- `ley-con-incentivos`: Aprobar una ley estatal basada en incentivos y ayudas, sin nuevas obligaciones para las empresas.
- `solo-campanas`: Limitarse a campañas informativas y educativas, sin ley específica.
- `sin-intervencion`: No intervenir: la alimentación es una decisión personal y del mercado.

- Defecto: las respuestas «ley-con-obligaciones» y «ley-con-incentivos» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería aprobarse una ley estatal para promover una alimentación saludable?**

_En 2026 el Congreso votó si iniciar la tramitación de una proposición de ley para promover el consumo de alimentos y bebidas saludables._

- `ley-estatal`: Sí, conviene una ley estatal que promueva los alimentos y bebidas saludables.
- `sin-ley-especifica`: No, sin ley específica: basta con informar o dejarlo a cada persona.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:36+00:00</sub>

### `sanidad-salud-mental-recursos@72a0c00cf23d91e0`: reescribir

Por qué: Ninguna votación compara salud mental con otras áreas. s043-v025 y s079-v054 solo separan pedir más recursos para salud mental (PP, Vox, Junts sí) de no pedirlo. Quito «aumentar-igual», que vale 0, y uno «aumentar-menos» con «mantener».

Antes:

**¿Qué debería pasar con los recursos que se destinan a salud mental dentro de la sanidad pública?**

_En 2024 el Congreso votó dos mociones que incluían pedir más recursos para salud mental, una sobre el ámbito educativo y otra sobre los afectados por la DANA. Las dos incluían además otras medidas. El presupuesto sanitario es limitado, de modo que la prioridad que se dé a un área influye en lo que reciben otras._

- `aumentar-mas`: Deben crecer más que los de otras áreas sanitarias.
- `aumentar-igual`: Deben crecer al mismo ritmo que los del conjunto de la sanidad.
- `aumentar-menos`: Deben crecer, pero menos que los de otras áreas sanitarias.
- `mantener`: Deben quedarse como están, sin aumento.

- Defecto: la respuesta «aumentar-igual» vale 0 para todos los partidos: no aporta nada al resultado
- Defecto: las respuestas «aumentar-menos» y «mantener» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería aumentarse ya el dinero para salud mental en la sanidad pública, por ejemplo para atención en colegios o para afectados por catástrofes?**

_En 2024 el Congreso votó dos mociones que pedían más recursos para salud mental: una para prevenir y atender problemas de salud mental y suicidio en el ámbito educativo, y otra para ejecutar un fondo de 15 millones para los afectados por la DANA. Las dos incluían además otras medidas. El presupuesto sanitario es limitado, de modo que lo que se dé a un área influye en lo que reciben otras._

- `aumentar`: Sí, hay que aumentar ya los recursos para salud mental.
- `mantener`: No, ahora no hace falta aumentar los recursos para salud mental.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:48:18+00:00</sub>

### `seguridad_justicia-actitud-poder-politico-justicia@04882980bc71fd4e`: reescribir

Por qué: «criticar-resoluciones» vale 0 y «sin-limites-especiales» no responde a nada votado. La postura intermedia sí consta: apoyar la profesionalidad de la UCO (v006) sin exigir rectificaciones (v007) ni reconocer la guerra judicial (v001-003).

Antes:

**Cuando jueces, fiscales o policías investigan a personas del ámbito político, ¿cómo debería comportarse el Gobierno en sus declaraciones públicas sobre esas actuaciones?**

_Las declaraciones de miembros del Gobierno sobre investigaciones judiciales y policiales que afectan a personas del ámbito político han sido objeto de debate en el Congreso. Se discute hasta dónde pueden llegar esas declaraciones._

- `no-pronunciarse`: Debería abstenerse de opinar sobre casos concretos en curso y limitarse a respetar el trabajo de jueces, fiscales y agentes.
- `criticar-resoluciones`: Debería poder criticar resoluciones judiciales concretas, siempre sin cuestionar la profesionalidad de las personas ni de las instituciones.
- `denunciar-persecucion`: Debería poder denunciar abiertamente cuando considere que se están usando los tribunales contra partidos o políticos determinados.
- `sin-limites-especiales`: Debería tener la misma libertad de expresión que cualquier otro actor político, sin pautas específicas sobre estas investigaciones.

- Defecto: la respuesta «criticar-resoluciones» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**Cuando jueces, fiscales o policías investigan a personas del ámbito político, ¿cómo debería comportarse el Gobierno en sus declaraciones públicas sobre esas actuaciones?**

_Las declaraciones de miembros del Gobierno sobre investigaciones judiciales y policiales que afectan a personas del ámbito político han sido objeto de debate en el Congreso. Se discute hasta dónde pueden llegar esas declaraciones._

- `no-pronunciarse`: Debería abstenerse de opinar sobre casos concretos en curso y limitarse a respetar el trabajo de jueces, fiscales y agentes.
- `respaldar-y-discrepar`: Debería defender la profesionalidad de jueces, fiscales y agentes, aunque pueda discrepar en público de actuaciones concretas.
- `denunciar-persecucion`: Debería poder denunciar abiertamente cuando considere que se están usando los tribunales contra partidos o políticos determinados.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:41+00:00</sub>

### `seguridad_justicia-multirreincidencia@5acdb1991ecce50a`: reescribir

Por qué: Las votaciones de multirreincidencia (s044-v002, s059-v002, s159-v022/v023) solo separan endurecer o no las penas. «alternativas-carcel» y «mantener-ley» tienen los mismos signos, así que se unen. Ninguna votación trata los juicios rápidos, por lo que esa respuesta se quita.

Antes:

**¿Cómo debería tratar la ley a quienes cometen de forma reiterada delitos como hurtos o estafas?**

_En España se debate si la reiteración de delitos de menor gravedad debe tener una respuesta legal específica. Quienes defienden cambiar la ley sostienen que la reiteración merece una respuesta más firme; quienes se oponen sostienen que las normas actuales bastan o que conviene priorizar otras vías distintas a la cárcel._

- `penas-mayores`: Reformar el Código Penal para que reiterar delitos conlleve penas más largas.
- `juicios-rapidos`: Agilizar los juicios por delitos reiterados, sin cambiar las penas actuales.
- `alternativas-carcel`: Evitar penas mayores y reforzar medidas como el tratamiento o los trabajos comunitarios.
- `mantener-ley`: Mantener la legislación vigente tal y como está, sin reformas.

- Defecto: las respuestas «alternativas-carcel» y «mantener-ley» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería la ley castigar con más dureza a quienes cometen de forma reiterada delitos como hurtos o estafas?**

_En España se debate si repetir delitos de menor gravedad debe tener penas más duras. Quienes defienden cambiar la ley creen que la reiteración merece una respuesta más firme. Quienes se oponen creen que las penas actuales son suficientes._

- `penas-mayores`: Reformar el Código Penal para que reiterar delitos conlleve penas más duras.
- `mantener-ley`: Mantener las penas actuales, sin endurecerlas por el hecho de reiterar delitos.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:37+00:00</sub>

### `social-acceso-ayudas-extranjeros@33fd953201da27e9`: reescribir

Por qué: Ninguna votación separa prioridad por nacionalidad de arraigo mínimo: la v013 de 2026 los incluye juntos. Tampoco hay votación que separe a residentes legales del resto, porque los contrarios votaron no a todo. Quedan dos posturas.

Antes:

**¿Con qué criterio debería darse acceso a las ayudas sociales y a la vivienda protegida?**

_En 2024 y 2026 el Congreso votó propuestas de Vox para dar prioridad nacional en ayudas sociales y vivienda protegida; la de 2026, con enmienda del PP, incluía un arraigo mínimo y limitar el acceso de las personas en situación irregular a casos de urgencia vital. Las propuestas fueron rechazadas por el resto de grupos, salvo la abstención del PP en 2024._

- `prioridad-nacionalidad`: Debe darse prioridad a las personas de nacionalidad española sobre las extranjeras.
- `arraigo-minimo`: Debe exigirse un tiempo mínimo de residencia a todos los solicitantes, sea cual sea su nacionalidad.
- `necesidad-residentes-legales`: Debe decidir la situación de necesidad, sin exigir antigüedad, a quien tenga residencia legal.
- `necesidad-todos`: Debe decidir la situación de necesidad, sin exigir antigüedad, a toda persona que viva en España.

- Defecto: las respuestas «prioridad-nacionalidad» y «arraigo-minimo» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Con qué criterio debería darse acceso a las ayudas sociales y a la vivienda protegida?**

_En 2024 y 2026 el Congreso votó, y rechazó, propuestas para dar prioridad a las personas de nacionalidad española en las ayudas sociales y la vivienda protegida. La de 2026 añadía exigir un tiempo mínimo de residencia y limitar a casos de urgencia vital el acceso de quienes están en situación irregular._

- `prioridad-nacional`: Prioridad a los españoles, con un tiempo mínimo de residencia y sin acceso para quien esté en situación irregular, salvo urgencia vital.
- `necesidad`: Que decida la situación de necesidad, sin dar prioridad a nadie por su nacionalidad ni por el tiempo que lleve residiendo.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:44+00:00</sub>

### `social-cuidadoras-familiares-prestacion@85b5e0d450e9c9fb`: reescribir

Por qué: La única votación aplicable (s200-20260923-v002) solo distingue entre ligar la prestación al SMI y no hacerlo. Las tres respuestas negativas tienen el mismo signo, así que las uno. Quito «servicios públicos» porque no se votó.

Antes:

**Si una persona cuida en casa a un familiar dependiente, ¿debería cobrar una prestación equivalente a una parte del salario mínimo?**

_Hoy esas prestaciones para cuidados en el entorno familiar son limitadas. Subirlas hasta un porcentaje del salario mínimo según el grado de dependencia supondría un gasto público considerable._

- `si-smi-grado`: Sí, una prestación ligada al salario mínimo según el grado de dependencia.
- `si-ayuda-menor`: Sí, pero una ayuda más moderada que no se ligue al salario mínimo.
- `servicios-publicos`: No, priorizar servicios públicos de cuidado como residencias y ayuda a domicilio.
- `no-cambiar`: No ampliar el gasto: mantener las prestaciones tal como están.

- Defecto: las respuestas «si-ayuda-menor» y «servicios-publicos» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura
- Defecto: las respuestas «si-ayuda-menor» y «no-cambiar» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura
- Defecto: las respuestas «servicios-publicos» y «no-cambiar» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**Si una persona cuida en casa a un familiar dependiente, ¿su prestación debería equivaler a un porcentaje del salario mínimo?**

_Se ha propuesto fijar la prestación por cuidados en el entorno familiar en un porcentaje del salario mínimo según el grado de dependencia, el 100 % para el grado III. Subiría los ingresos de quienes cuidan y aumentaría el gasto público._

- `si-smi-grado`: Sí, una prestación ligada al salario mínimo según el grado de dependencia.
- `no-ligar-smi`: No, una prestación que no se ligue al salario mínimo ni se amplíe así.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:45+00:00</sub>

### `social-cuidadoras-familiares@46ebba23ec068b53`: reescribir

Por qué: La votación leg15-s200-20260923-v002 solo separa ligar la prestación al SMI (Bildu, BNG, ERC, Podemos sí) de no hacerlo (PP, Vox, Junts no). Nadie votó otra fórmula ni suprimir la prestación ya prevista; quedan dos respuestas.

Antes:

**¿Debería el Estado dar una prestación económica a quien cuida en casa a un familiar dependiente y, en su caso, con qué criterio debería fijarse su cuantía?**

_La ley de dependencia prevé una prestación económica para cuidados en el entorno familiar. Una iniciativa votada en el Congreso proponía vincular su cuantía al salario mínimo según el grado de dependencia._

- `prestacion-smi`: Dar a la persona cuidadora una prestación con cuantía ligada al salario mínimo según el grado.
- `prestacion-otra-formula`: Dar a la persona cuidadora una prestación con cuantía fijada por otro criterio distinto del salario mínimo.
- `sin-prestacion-cuidadora`: No dar a la persona cuidadora una prestación económica por este motivo.

- Defecto: la respuesta «prestacion-otra-formula» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**¿Cómo debería fijarse la cuantía de la prestación para quien cuida en casa a un familiar dependiente?**

_La ley de dependencia ya prevé una prestación económica para cuidados en el entorno familiar. En el Congreso se votó una iniciativa para fijar su cuantía como un porcentaje del salario mínimo, mayor cuanto más alto sea el grado de dependencia._

- `prestacion-smi`: Ligar la cuantía al salario mínimo, con un porcentaje según el grado de dependencia.
- `sin-vincular-smi`: No ligar la cuantía al salario mínimo y mantener la forma actual de calcularla.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T16:22:22+00:00</sub>

### `social-vivienda-ayuda-familias-vulnerables@0e51fa558fd0a96e`: excluir

Por qué: Ninguna votación del pack contrapone ayudas públicas y obligaciones a propietarios. Solo los decretos 9/2024 y 16/2025 (prórroga de medidas de vulnerabilidad) respaldan «ayudas-y-obligaciones»; «solo-ayudas-publicas» vale 0 y «solo-obligaciones» no se votó.

Antes:

**Cuando una familia con pocos recursos tiene problemas para pagar su vivienda, ¿quién debería asumir principalmente el apoyo y de qué forma?**

_Las administraciones pueden actuar con ayudas económicas financiadas con presupuestos públicos, con normas que afectan a los propietarios (por ejemplo, prórrogas de contratos o suspensión de desahucios), o con una combinación de ambas._

- `solo-ayudas-publicas`: El Estado, mediante ayudas públicas, sin imponer nuevas obligaciones a los propietarios.
- `ayudas-y-obligaciones`: El Estado mediante ayudas públicas y, además, los propietarios mediante obligaciones temporales.
- `solo-obligaciones`: Los propietarios, mediante obligaciones legales como prórrogas o límites a los desahucios, sin ayudas públicas adicionales.

- Defecto: la respuesta «solo-ayudas-publicas» vale 0 para todos los partidos: no aporta nada al resultado

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:43+00:00</sub>

### `tecnologia_cultura-deporte-federaciones-deportistas@4605131811c7bedd`: reescribir

Por qué: «administracion» y «segun-modalidad» valen 0 para todos: ninguna votación las recoge. Quedan las dos posturas votadas: autonomía del deportista (s013-v002) y representación por federaciones (s071-v002), que separan a PP y Vox del resto.

Antes:

**Si un deportista y su federación no coinciden sobre si debe participar en una competición internacional representando a España, ¿quién debería tener la última palabra?**

_El Congreso votó iniciar la tramitación de dos leyes relacionadas: una para garantizar la libertad de decisión de los deportistas (aprobada) y otra para garantizar que las federaciones deportivas españolas representen a España en las competiciones internacionales (rechazada)._

- `deportista`: El deportista, que decide por sí mismo si participa.
- `federacion`: La federación española, que decide quién representa a España.
- `administracion`: La Administración pública, que decide por encima de ambos.
- `segun-modalidad`: El deportista en pruebas individuales y la federación en las de selección.

- Defecto: la respuesta «administracion» vale 0 para todos los partidos: no aporta nada al resultado
- Defecto: la respuesta «segun-modalidad» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**Si un deportista y su federación no coinciden sobre si debe participar en una competición internacional representando a España, ¿quién debería tener la última palabra?**

_El Congreso votó iniciar la tramitación de dos leyes relacionadas: una para garantizar la libertad de decisión de los deportistas (aprobada) y otra para garantizar que las federaciones deportivas españolas representen a España en las competiciones internacionales (rechazada)._

- `deportista`: El deportista, que decide por sí mismo si participa.
- `federacion`: La federación española, que decide quién representa a España.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:41+00:00</sub>

### `tecnologia_cultura-ia-economia-administracion@e1033da55b21669b`: reescribir

Por qué: La única votación (leg15-s177-20260430-v008) solo separa impulsar la IA en Administraciones y pymes (PP, PSOE, Vox, Sumar, PNV) de no impulsarla (Podemos, Bildu). La regulación no se votó: uno las respuestas en dos posturas.

Antes:

**¿Qué papel debería tener el Gobierno en el uso de la inteligencia artificial en la economía y la Administración?**

_El Congreso votó una moción que incluía pedir que se integre la inteligencia artificial en las administraciones públicas y en las pymes. Hay posturas distintas sobre cuánto debe intervenir el sector público, con argumentos sobre la eficiencia, los riesgos para el empleo y la protección de derechos._

- `impulso-publico`: Debe fomentar su adopción con financiación e iniciativas propias, con una regulación ligera.
- `impulso-y-regulacion`: Debe fomentar su adopción y a la vez fijar normas estrictas de supervisión y protección de derechos.
- `solo-regular`: Debe fijar normas de supervisión y protección de derechos, sin financiar ni promover su adopción.
- `mercado-decide`: Debe abstenerse de intervenir: ni normas específicas ni ayudas, y dejar la adopción al mercado.
- `limitar-uso`: Debe restringir su extensión en la economía y la Administración.

- Defecto: las respuestas «impulso-publico» y «impulso-y-regulacion» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura
- Defecto: las respuestas «solo-regular» y «limitar-uso» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería el Gobierno impulsar el uso de la inteligencia artificial en las administraciones públicas y en las pequeñas y medianas empresas?**

_El Congreso votó una moción que pedía al Gobierno impulsar la transformación digital de la economía integrando la inteligencia artificial en las administraciones públicas y en las pymes, y desarrollar España como centro industrial y tecnológico en este campo._

- `impulsar`: Sí, el Gobierno debe impulsar activamente su uso en la Administración y en las pymes.
- `no-impulsar`: No, el Gobierno no debe impulsar su uso en la Administración ni en las pymes.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:54+00:00</sub>

### `territorial-competencias-estado@d0721ba9df56eaf1`: reescribir

Por qué: «normas-comunes» vale 0 para todos y en el pack no hay ninguna votación sobre normas estatales comunes ni sobre educación. Se quita. Quedan tres posturas: recuperar competencias (moción de Vox), dejar el reparto como está y traspasar más (AP-9, Cercanías valencianas, Rodalies).

Antes:

**¿Cómo debería evolucionar el reparto de competencias entre el Estado y las comunidades autónomas?**

_En el Congreso se han votado propuestas en sentidos distintos: que el Estado recupere competencias hoy autonómicas, que fije contenidos comunes en ámbitos como la educación, y que se traspasen a las comunidades nuevas competencias, como la gestión de Cercanías ferroviarias._

- `recentralizar`: El Estado debería recuperar competencias que hoy ejercen las comunidades autónomas.
- `normas-comunes`: Las comunidades deberían conservar sus competencias, pero con normas estatales comunes que se apliquen en todo el territorio.
- `mantener-actual`: El reparto actual debería mantenerse tal como está, sin recuperar ni traspasar competencias.
- `mas-traspasos`: El Estado debería traspasar nuevas competencias a las comunidades autónomas que las soliciten.

- Defecto: la respuesta «normas-comunes» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**¿Cómo debería evolucionar el reparto de competencias entre el Estado y las comunidades autónomas?**

_En el Congreso se han votado propuestas en sentidos distintos: que el Estado recupere competencias que hoy tienen las comunidades autónomas, y que se traspasen a las comunidades nuevas competencias, como la autopista AP-9 a Galicia o los servicios de Cercanías ferroviarias._

- `recentralizar`: El Estado debería recuperar competencias que hoy ejercen las comunidades autónomas.
- `mantener-actual`: El reparto actual debería quedarse como está, sin recuperar ni traspasar competencias.
- `mas-traspasos`: El Estado debería traspasar nuevas competencias a las comunidades autónomas que las pidan.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:44+00:00</sub>

### `trabajo-sector-turistico-condiciones@2ba9a1c9bab48b12`: reescribir

Por qué: Solo la votación leg15-s049-20240620-v018 trata este tema, y en ella las tres medidas se votaron juntas. Ninguna votación separa la subcontratación ni las inspecciones por su cuenta. Quedan dos posturas: aplicar el paquete o mantener las normas generales.

Antes:

**¿Qué medidas, si alguna, deberían aplicarse específicamente a las condiciones laborales del sector turístico?**

_El Congreso votó una moción que proponía para el sector turístico tres medidas: permitir jubilarse antes de la edad ordinaria a quienes trabajan en él, prohibir que las empresas turísticas subcontraten a otras empresas actividades que forman parte de su propio negocio, y aumentar las inspecciones de trabajo. Sus defensores sostienen que son medidas adaptadas a las características del sector; sus detractores, que añaden obligaciones a las empresas o que bastan las normas laborales generales._

- `paquete-completo`: Aplicar las tres: jubilación anticipada, prohibición de subcontratar actividades propias e inspecciones reforzadas
- `subcontratacion-inspecciones`: Limitar la subcontratación y reforzar las inspecciones, sin adelantar la jubilación
- `solo-inspecciones`: Reforzar las inspecciones de trabajo, sin crear normas laborales nuevas para el sector
- `normas-generales`: No aplicar medidas específicas: mantener para el sector las normas laborales generales

- Defecto: la respuesta «solo-inspecciones» vale 0 para todos los partidos: no aporta nada al resultado
- Defecto: las respuestas «paquete-completo» y «subcontratacion-inspecciones» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería haber normas laborales específicas para quienes trabajan en el sector turístico?**

_El Congreso votó una moción que proponía para el sector turístico tres medidas a la vez: permitir jubilarse antes de la edad ordinaria con coeficientes reductores, prohibir que las empresas subcontraten actividades de su propio negocio y aumentar las inspecciones de trabajo. Sus defensores sostienen que son medidas adaptadas al sector. Sus detractores sostienen que añaden obligaciones a las empresas o que bastan las normas laborales generales._

- `paquete-completo`: Sí: aplicar al sector la jubilación anticipada, límites a la subcontratación y más inspecciones
- `normas-generales`: No: mantener para el sector turístico las mismas normas laborales que para los demás

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:01+00:00</sub>

### `ue_exterior-justicia-internacional-crimenes@32ebaddc3daf8277`: reescribir

Por qué: v011 (apoyo a la CPI) y v008 (sanciones europeas) tienen las mismas posiciones: sí del bloque PSOE-Sumar-Podemos-ERC-Bildu-PNV-BNG, no de PP-Vox-Junts. Ninguna votación separa «no intervenir» de «solo diplomacia». Quedan dos posturas.

Antes:

**Cuando se denuncian crímenes graves cometidos en un conflicto armado, ¿cómo debería actuar España?**

_Respaldar a tribunales internacionales y sanciones busca exigir responsabilidades, pero puede tensar las relaciones diplomáticas con los países implicados._

- `no-intervenir`: No tomar medidas y dejar el asunto a las partes y a la diplomacia
- `solo-diplomacia`: Pedir investigaciones por vías diplomáticas, sin apoyar procesos judiciales ni sanciones
- `apoyar-tribunal`: Apoyar las investigaciones de la Corte Penal Internacional y los procesos contra los responsables
- `tribunal-y-sanciones`: Apoyar a la Corte Penal Internacional y promover sanciones económicas europeas contra los responsables

- Defecto: las respuestas «apoyar-tribunal» y «tribunal-y-sanciones» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**Cuando se denuncian crímenes graves cometidos en un conflicto armado, ¿cómo debería actuar España?**

_Respaldar a tribunales internacionales y sanciones busca exigir responsabilidades, pero puede tensar las relaciones diplomáticas con los países implicados._

- `solo-diplomacia`: No apoyar procesos judiciales internacionales ni sanciones, y dejar el asunto a la diplomacia
- `tribunal-y-sanciones`: Apoyar a la Corte Penal Internacional y promover sanciones económicas europeas contra los responsables

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:48:11+00:00</sub>

### `ue_exterior-kosovo-reconocimiento@b6279a061bf80928`: reescribir

Por qué: La única votación (leg15-s052-20240627-v022) separa reconocer o no reconocer a Kosovo. Ninguna votación distingue «con-acuerdo» de «no-reconocer», que además tienen el mismo signo para todos los partidos. Las uno en una sola respuesta.

Antes:

**¿Qué postura debería adoptar España sobre el reconocimiento de Kosovo como Estado soberano?**

_Kosovo se declaró independiente de Serbia en 2008. Reconocer o no a un Estado es una decisión del Gobierno en política exterior, y el Congreso votó en 2024 una proposición que le instaba a reconocer a Kosovo._

- `reconocer`: España debería reconocer a Kosovo como Estado soberano ya
- `con-acuerdo`: España debería reconocerlo solo cuando Serbia y Kosovo lo acuerden
- `no-reconocer`: España no debería reconocerlo, ni siquiera con acuerdo entre ambos

- Defecto: las respuestas «con-acuerdo» y «no-reconocer» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Debería España reconocer a Kosovo como Estado soberano?**

_Reconocer o no a un Estado es una decisión del Gobierno en política exterior. En 2024 el Congreso votó una proposición que pedía al Gobierno reconocer a la República de Kosovo como Estado soberano._

- `reconocer`: Sí, España debería reconocer a Kosovo como Estado soberano
- `no-reconocer`: No, España no debería reconocer a Kosovo como Estado soberano

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:27:58+00:00</sub>

### `vivienda-impuestos-acumulacion-grandes-tenedores@9245a82d96bd802c`: reescribir

Por qué: «recargos-municipales» no corresponde a ninguna votación. La sustituyo por quitar ventajas a las SOCIMI sin impuesto por acumulación: es lo que votaron Junts y PNV (sí en v093, no en v090). Así esa postura tiene su respuesta.

Antes:

**¿Qué papel deberían tener los impuestos para frenar la compra de viviendas por parte de grandes propietarios e inversores?**

_Se han planteado recargos o impuestos a quien acumula muchas viviendas, y el fin de ventajas fiscales a ciertas sociedades inmobiliarias. Sus defensores buscan frenar la especulación; sus críticos temen que desincentive la inversión y la oferta._

- `impuesto-acumulacion`: Crear un impuesto a partir del tercer inmueble y eliminar las ventajas fiscales de las sociedades inmobiliarias.
- `recargos-municipales`: Permitir a los ayuntamientos aplicar recargos a grandes propietarios y a viviendas turísticas, sin un impuesto estatal nuevo.
- `prohibir-compra-inversion`: Prohibir comprar vivienda salvo para residir en ella uno mismo o su familia directa.
- `sin-nuevos-impuestos`: No crear nuevos impuestos ni recargos y mantener la fiscalidad actual de los propietarios.

- Defecto: la respuesta «recargos-municipales» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**¿Qué papel deberían tener los impuestos para frenar la compra de viviendas por parte de grandes propietarios e inversores?**

_Se ha propuesto crear un impuesto a quien tiene muchas viviendas y quitar las ventajas fiscales a las sociedades cotizadas de inversión inmobiliaria (SOCIMI). Quienes lo defienden quieren frenar la especulación. Quienes lo critican temen que haya menos inversión y menos viviendas en el mercado._

- `impuesto-acumulacion`: Crear un impuesto a partir de la tercera vivienda y eliminar las ventajas fiscales de las SOCIMI.
- `solo-socimi`: Eliminar las ventajas fiscales de las SOCIMI, sin crear un impuesto nuevo por tener varias viviendas.
- `prohibir-compra-inversion`: Prohibir comprar vivienda salvo para vivir en ella uno mismo o su familia directa.
- `sin-nuevos-impuestos`: No crear impuestos nuevos y mantener las ventajas fiscales actuales de las SOCIMI.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt 82592369b388cd08 · 2026-10-25T14:28:02+00:00</sub>

## Casillas dudosas de los efectos

| Elemento | Partido / respuesta | Valor | Por qué |
|---|---|---|---|
| `bioetica-politicas-igualdad-salud-reproductiva` | vox / garantizar-sanidad | +0 | Votó no a garantizar educación sexual (coincide en esa mitad), pero el pack no tiene votación sobre acceso sanitario al aborto. Por prudencia, 0. |
| `defensa-gasto-militar` | junts / mantener | -1 | Rechazó renunciar a todo aumento y revertirlo, pero se abstuvo en el 2% y en revocar el rearme: señales mixtas, se aleja con prudencia. |
| `economia-impuesto-generacion-electrica` | bng / suprimir-industria | -1 | Votó no al 0% para la industria (v032), pero apoyó el 0% general (v011) y se abstuvo en suprimirlo (v048). Señal mixta: valor prudente. |
| `educacion-educacion-afectivo-sexual` | pnv / garantizada-todos | -1 | Votó no a garantizar de forma efectiva el derecho (s164). Votó sí a impulsarla (s191), así que se aleja sin ser contrario. |
| `inmigracion-competencias-autonomicas` | podemos / delegar | -1 | Votó no a delegar en Cataluña, pero también no a declarar no delegables las competencias. Señales contradictorias: valor prudente. |
| `inmigracion-competencias-autonomicas` | podemos / solo-estado | -1 | Votó no a declarar no delegables las competencias, pero también no a delegar en Cataluña. Señales contradictorias: valor prudente. |
| `inmigracion-expulsiones-retornos` | vox / solo-delitos-graves | -1 | Apoya expulsar condenados, pero vota sí a expulsar/repatriar a todo irregular; limitar la expulsión 'solo' a delitos graves se aleja de su postura. |
| `inmigracion-regularizacion-irregulares` | junts / mantener-vias-actuales | +1 | Rechazó restringir el arraigo y la regularización extraordinaria (encaja), pero apoya más expulsiones y endurecer en otros frentes: coincidencia parcial. |
| `institucional-oficina-anticorrupcion-lobbies` | pp / no-necesario | +1 | Votó no a la Oficina y a regular lobbies, pero apoyó reforzar controles anticorrupción; no consta que crea suficientes los actuales. |
| `institucional-oficina-anticorrupcion-lobbies` | vox / no-necesario | +1 | Votó no a la Oficina y a regular lobbies, pero apoyó reforzar controles anticorrupción; no consta que crea suficientes los actuales. |
| `institucional-responsabilidad-gobierno-corrupcion` | pnv / esperar-justicia | +0 | Señales mixtas: votó no a varias mociones de responsabilidad, pero se abstuvo en dos; ninguna votación trata esperar a la justicia. Valor prudente. |
| `memoria-simbolos-franquistas-retirada` | vox / contextualizar | +0 | Rechaza el catálogo (no retirar), pero también las políticas estatales de memoria; la explicación histórica no consta. Ambiguo: prudente 0. |
| `rural-modelo-explotaciones` | bng / familiares-pequenas | +0 | Contradictorio: no a la ley de agricultura familiar, abstención en riego prioritario familiar, sí al plan cooperativo SAREB. Prudente: neutro, estimada. |
| `sanidad-salud-mental-recursos` | bildu / mantener | +1 | Votó no a ambas mociones con medidas de salud mental, pero incluían otras medidas; el rechazo explícito a más recursos es ambiguo. Valor prudente. |
| `seguridad_justicia-actitud-poder-politico-justicia` | bildu / respaldar-y-discrepar | -1 | Votó no a reconocer la labor de la UCO y sí a reconocer lawfare: se aleja. Moción partidista, por eso solo -1 y estimada. |
| `seguridad_justicia-actitud-poder-politico-justicia` | bng / respaldar-y-discrepar | -1 | Votó no a reconocer la labor de la UCO y sí a reconocer lawfare: se aleja. Moción partidista, por eso solo -1 y estimada. |
| `seguridad_justicia-actitud-poder-politico-justicia` | erc / respaldar-y-discrepar | -1 | Votó no a reconocer la labor de la UCO y sí a reconocer lawfare: se aleja. Moción partidista, por eso solo -1 y estimada. |
| `seguridad_justicia-actitud-poder-politico-justicia` | junts / respaldar-y-discrepar | -1 | Votó no a reconocer la labor de la UCO y sí a reconocer lawfare: se aleja. Moción partidista, por eso solo -1 y estimada. |
| `seguridad_justicia-actitud-poder-politico-justicia` | podemos / respaldar-y-discrepar | -1 | Votó no a reconocer la labor de la UCO y sí a reconocer lawfare: se aleja. Moción partidista, por eso solo -1 y estimada. |
| `social-cuidadoras-familiares` | psoe / prestacion-smi | +0 | Se abstuvo en la PNL que ligaba la prestación al SMI, junto a otros puntos: posición intermedia y ambigua; valor prudente 0. |
| `social-cuidadoras-familiares` | sumar / prestacion-smi | +0 | Se abstuvo en la PNL que ligaba la prestación al SMI, junto a otros puntos: posición intermedia y ambigua; valor prudente 0. |
| `ue_exterior-justicia-internacional-crimenes` | pp / solo-diplomacia | +0 | Votos contradictorios: no a CPI y sanciones sobre Gaza, sí a acudir al TPI contra Maduro. Valor prudente 0. |
| `ue_exterior-justicia-internacional-crimenes` | pp / tribunal-y-sanciones | +0 | Rechazó CPI y sanciones UE sobre Gaza, pero apoyó al TPI contra Maduro: votos contradictorios, valor prudente 0. |
| `ue_exterior-justicia-internacional-crimenes` | vox / solo-diplomacia | +0 | Votos contradictorios: no a CPI y sanciones sobre Gaza, sí a acudir al TPI contra Maduro. Valor prudente 0. |
| `ue_exterior-justicia-internacional-crimenes` | vox / tribunal-y-sanciones | +0 | Rechazó CPI y sanciones UE sobre Gaza, pero apoyó al TPI contra Maduro: votos contradictorios, valor prudente 0. |
| `ue_exterior-venezuela` | junts / presion-maxima | +0 | No votó el reconocimiento; se abstuvo en la orden de arresto y apoyó el comunicado a Maduro. Posición intermedia, por prudencia 0. |
| `ue_exterior-venezuela` | psoe / no-injerencia | -1 | Apoyó exigir elecciones libres con observadores, lo que se aleja de no intervenir; aunque rechazó el reconocimiento y el arresto. |
| `ue_exterior-venezuela` | psoe / presion-moderada | +1 | Sí a elecciones libres con observadores, no al reconocimiento ni al arresto, pero no al comunicado sobre presos: coincide en parte. |

## Casillas dudosas de las corrientes

| Elemento | Corriente / respuesta | Valor | Por qué |
|---|---|---|---|
| `programas/ait/institucional-monarquia-republica` | ait / reformar-estatuto | -2 | Rechaza cualquier forma de Estado; mantener la monarquía, aunque reformada, conserva una forma de Estado. |
| `programas/ait/institucional-monarquia-republica` | ait / referendum | +0 | No trata referendos ni la elección entre monarquía y república; el rechazo al voto parlamentario es genérico. |
| `programas/ait/lgtbi-cupo-laboral-trans` | ait / cupo-publico | +0 | No trata cupos, empleo público ni personas trans; solo condena opresiones en general. Valorarlo sería deducir. |
| `programas/ait/lgtbi-cupo-laboral-trans` | ait / medidas-inclusion-laboral | +0 | No se pronuncia sobre medidas de inclusión laboral ni sobre el empleo de personas trans. |
| `programas/ait/lgtbi-cupo-laboral-trans` | ait / antidiscriminacion-general | +0 | Condena opresiones por sexo u otras diferencias, pero no elige entre medidas generales y acción positiva; sería deducir. |
| `programas/ait/medio_ambiente-politica-climatica` | ait / revisar-periodicamente | +0 | Defiende el medio ambiente en general, pero no trata leyes ni objetivos de emisiones ni su revisión periódica. |
| `programas/ait/rural-grandes-propietarios-tierra` | ait / limitar-compras | +0 | Se opone al monopolio en general, pero no trata la limitación legal de la compra de tierras. |
| `programas/ait/rural-grandes-propietarios-tierra` | ait / banco-publico | +0 | Habla de que los trabajadores tomen la tierra, no de bancos públicos de tierras. |
| `programas/ait/rural-grandes-propietarios-tierra` | ait / incentivo-fiscal | +0 | No trata incentivos fiscales ni la cesión de fincas a jóvenes agricultores. |
| `programas/ait/territorial-autodeterminacion` | ait / referendo-pactado | +0 | Su autodeterminación es de grupos económicos, no territorial; no trata referendos de independencia. |
| `programas/alde/defensa-otan-europa` | alde / salir-otan | -1 | Valora las alianzas de países libres para la seguridad colectiva; renunciar a toda alianza militar se aleja de ello. |
| `programas/alde/defensa-otan-europa` | alde / otan-base-ue-apoyo | +0 | Defiende alianzas en abstracto, pero no menciona la OTAN ni la defensa europea ni elige entre ambas. |
| `programas/ale/igualdad-ley-violencia-genero` | ale / mantener-actualizar | +1 | Defiende combatir la violencia contra las mujeres; mantener la ley encaja en parte, aunque pide abarcar todas las formas. |
| `programas/ale/territorial-encaje-cataluna` | ale / marco-actual-reformado | -1 | Defiende mayor autonomía o independencia según elijan los pueblos; mantener el autogobierno actual sin ampliarlo ni consultar se aleja. |
| `programas/eca/inmigracion-control-fronteras` | eca / control-y-retornos | +0 | Se pone junto a refugiados e inmigrantes, pero no trata el control fronterizo ni los retornos; sería una deducción. |
| `programas/eca/medio_ambiente-ritmo-climatico` | eca / adelantar | +0 | Defiende medidas científicas para proteger el planeta, pero no habla de plazos ni de objetivos de emisiones más exigentes. |
| `programas/eca/medio_ambiente-ritmo-climatico` | eca / ralentizar | +0 | Se opone a la explotación capitalista que causa el cambio climático, pero no se pronuncia sobre los plazos de descarbonización. |
| `programas/eca/medio_ambiente-ritmo-climatico` | eca / suprimir | +0 | Rechaza la Transición Verde de la UE y quiere proteger el planeta; no trata la supresión de obligaciones climáticas. |
| `programas/eca/territorial-autodeterminacion` | eca / referendo-pactado | +0 | Solo dice que examina la secesión con criterio de clase; no fija postura sobre los referendos de autodeterminación. |
| `programas/eca/territorial-autodeterminacion` | eca / votar-pacto | +0 | No trata las votaciones para ratificar acuerdos territoriales con el Estado. |
| `programas/eca/territorial-autodeterminacion` | eca / sin-referendo-dialogo | +0 | No se pronuncia sobre el marco constitucional ni sobre si deben prohibirse las consultas. |
| `programas/eca/territorial-autodeterminacion` | eca / tipificar-consultas | +0 | No trata que las consultas no autorizadas sean delito. |
| `programas/ecpp/bioetica-eutanasia` | ecpp / revisar | +0 | Defiende la vida hasta la muerte natural, pero no dice si revisar la ley encaja o no; no permite decidirlo con claridad. |
| `programas/egp/social-ingreso-minimo-acceso` | egp / universal | +0 | Solo menciona apoyo material 'where necessary'; no trata una renta universal ni la condición de renta. |
| `programas/egp/social-ingreso-minimo-acceso` | egp / mantener-agilizar | +0 | No trata requisitos, cuantías ni la gestión de prestaciones; solo apoyo material genérico. |
| `programas/egp/ue_exterior-ayuda-militar-ucrania` | egp / militar-y-sanciones | +0 | No trata apoyo militar a terceros países ni sanciones; la referencia a intervención militar no cubre esto. |
| `programas/egp/ue_exterior-ayuda-militar-ucrania` | egp / apoyo-sin-armas-nuevas | +0 | No aborda el envío de armas ni la ayuda humanitaria a un país en guerra; sería deducción. |
| `programas/egp/ue_exterior-ayuda-militar-ucrania` | egp / cesar-armas-negociar | +0 | El principio general de no violencia no trata el suministro de armas a un agredido; aplicarlo sería deducir. |
| `programas/egp/ue_exterior-ucrania-apoyo` | egp / apoyo-militar-sanciones | +0 | Habla de intervención militar propia, no de suministrar armas a terceros ni de sanciones. |
| `programas/egp/ue_exterior-ucrania-apoyo` | egp / ayuda-con-diplomacia | +1 | Sostiene que los conflictos entre Estados no se resuelven por la fuerza, lo que respalda una negociación central; la ayuda no se menciona. |
| `programas/egp/ue_exterior-ucrania-apoyo` | egp / alto-fuego-sin-armas | +0 | No trata el envío de armas; además admite medios militares como último recurso. La postura no queda clara. |
| `programas/ela/defensa-otan-permanencia` | ela / complementar | -1 | Pide independencia de seguridad respecto de EEUU y alternativas, no complementar la OTAN; tampoco pide salir de ella. |
| `programas/ela/inmigracion-control-fronteras` | ela / rechazo-con-registro | +0 | Rechaza militarizar fronteras, pero no trata el registro de rechazos en frontera ni los acuerdos con terceros países. |
| `programas/ela/medio_ambiente-politica-climatica` | ela / revisar-periodicamente | -1 | Fija neutralidad en 2040; conservar los objetivos actuales y aplazar su revisión es menos ambicioso que lo que propone. |
| `programas/ela/ue_exterior-ucrania-apoyo` | ela / alto-fuego-sin-armas | +1 | Defiende la paz justa y la diplomacia, lo que encaja con la mediación; no pide alto el fuego ni dejar de enviar armas. |
| `programas/gg/economia-intervencion-precios` | gg / bajar-impuestos | -1 | Quiere gravar la energía no renovable (combustibles, que la pregunta cita como esenciales); rebajarles impuestos se aleja de eso, en parte. |
| `programas/gg/medio_ambiente-ritmo-climatico` | gg / mantener | +1 | Mantener los objetivos va en su dirección, pero la declaración pide una transición rápida; no consta que juzgue insuficientes los vigentes. |
| `programas/gg/rural-grandes-propietarios-tierra` | gg / condicionar-ayudas | +0 | Solo pide revisar de forma genérica la propiedad exclusiva de recursos; no habla de ayudas agrarias ni de compradores de tierra. |
| `programas/gg/rural-grandes-propietarios-tierra` | gg / incentivo-fiscal | +0 | No menciona ventajas fiscales ni ceder tierra a jóvenes agricultores; atribuírselo sería una deducción. |
| `programas/gg/trabajo-despido-reforma` | gg / derogar-45 | +0 | Solo defiende el empleo seguro en general; no trata reformas laborales ni indemnizaciones por despido. |
| `programas/gg/trabajo-despido-reforma` | gg / reforzar-garantias | +0 | El derecho genérico a un empleo seguro no trata las garantías frente al despido ni la reforma vigente. |
| `programas/gg/ue_exterior-ayuda-militar-ucrania` | gg / cesar-armas-negociar | +0 | Principios pacifistas generales y admite fuerza con mandato ONU; no trata el apoyo armado a un país agredido ni Ucrania. |
| `programas/ialp/educacion-competencias-curriculo` | ialp / mantener-reparto | +0 | Defiende la descentralización en general, pero no trata el reparto de competencias educativas ni una prueba de acceso común; no se puede situar el modelo intermedio. |
| `programas/icr/lgtbi-cupo-laboral-trans` | icr / cupo-publico | +0 | No trata cupos ni empleo trans; el rechazo genérico a la política identitaria no basta sin deducir. |
| `programas/icr/lgtbi-cupo-laboral-trans` | icr / medidas-inclusion-laboral | +0 | Se opone a discriminar a personas trans, pero no aborda medidas de inclusión laboral concretas. |
| `programas/icr/sanidad-cartera-copagos` | icr / mantener-cartera | +0 | Pide sanidad garantizada y de calidad, pero no trata el alcance de la cartera ni la ampliación de prestaciones. |
| `programas/icr/seguridad_justicia-ley-mordaza-policia` | icr / derogar | +0 | No menciona la ley; la crítica general a los límites a los derechos no basta para decidir. |
| `programas/icr/seguridad_justicia-ley-mordaza-policia` | icr / reformar | +0 | No menciona la Ley de Seguridad Ciudadana ni su posible reforma. |
| `programas/icr/seguridad_justicia-ley-mordaza-policia` | icr / mantener | +0 | No menciona la Ley de Seguridad Ciudadana. |
| `programas/icr/social-ayuda-hijos` | icr / servicios | +0 | Habla de educación garantizada en general; no trata el apoyo a familias con hijos ni la etapa 0-3 años. |
| `programas/icr/trabajo-salario-minimo` | icr / dialogo-social | +0 | Rechaza la colaboración de clases, pero no trata cómo fijar el salario mínimo. |
| `programas/icr/ue_exterior-ayuda-militar-ucrania` | icr / apoyo-sin-armas-nuevas | +0 | Aprueba boicotear las armas, pero ve la guerra como interimperialista y no respalda apoyar a Ucrania; resultado mixto. |
| `programas/icr/ue_exterior-israel-medidas` | icr / embargo-suspension | +0 | Condena que EEUU arme a Israel, pero no propone embargo ni suspender el acuerdo UE-Israel ni medidas para España. |
| `programas/icr/ue_exterior-israel-palestina` | icr / reconocer-y-limitar | +1 | Condena que se envíen armas a Israel, lo que coincide con suspender ese comercio; no trata el reconocimiento de Palestina. |
| `programas/idu/sanidad-modelo-gestion` | idu / publica-sin-ampliar | +0 | Fomenta iniciativa y elección en servicios en general; no menciona sanidad, financiación pública ni conciertos. Aplicarlo aquí sería deducción. |
| `programas/il/defensa-exportacion-armas` | il / suspender-todas | +1 | Quiere frenar la difusión de armas, lo que toca las exportaciones, pero no pide suspenderlas todas; coincidencia parcial. |
| `programas/il/economia-sector-publico-empresas` | il / ampliar-publico | +0 | Solo rechaza monopolios estatales; no trata la banca pública ni las participaciones del Estado en empresas. |
| `programas/il/economia-sector-publico-empresas` | il / reducir-publico | +0 | Rechazar monopolios estatales no equivale a vender participaciones públicas; la declaración no lo trata. |
| `programas/il/inmigracion-control-fronteras` | il / control-y-retornos | +1 | Defiende una migración controlada y gestionada, con límites; encaja con reforzar el control, aunque no habla de retornos. |
| `programas/il/medio_ambiente-renovables-territorio` | il / garantias-ambientales | +0 | El principio de precaución es genérico; la declaración no trata dónde ni cómo instalar plantas renovables ni su evaluación ambiental. |
| `programas/il/sanidad-cartera-copagos` | il / mantener-cartera | +0 | Pide acceso sanitario para todos, pero no dice qué prestaciones debe cubrir; deducir un rechazo a mantenerla no es explícito. |
| `programas/is/defensa-exportacion-armas` | is / suspender-todas | +1 | Coincide en parte: pide suspender armas a partes en conflicto, no a cualquier país. |
| `programas/is/defensa-gasto-militar` | is / modernizar | -1 | Pide desarme y el menor nivel posible de armamento; mantener el gasto y modernizar el material se aleja algo, aunque rechace el 5 %. |
| `programas/is/rural-grandes-propietarios-tierra` | is / banco-publico | +0 | La reforma agraria solo se menciona para países pobres del Sur; no trata bancos públicos de tierras ni el acceso de jóvenes agricultores. |
| `programas/is/social-ayuda-hijos` | is / universal | +0 | Menciona protección de la infancia y bienestar para todos, pero no el instrumento ni prestaciones por hijo universales. |
| `programas/is/social-ayuda-hijos` | is / dirigida | +0 | No trata si las ayudas por hijo deban limitarse por renta; oponerse sería deducción. |
| `programas/is/social-ingreso-minimo-alcance` | is / condicionar | +0 | Habla de participación activa en general, sin condicionar prestaciones a itinerarios laborales; vincularlo sería una deducción. |
| `programas/iv/economia-impuesto-grandes-fortunas` | iv / temporal | +1 | Apoya gravar los patrimonios; una medida temporal encaja solo en parte. |
| `programas/iv/economia-intervencion-precios` | iv / limites-temporales | +0 | Solo pide regular mercados en general; no trata límites de precios temporales en emergencias. |
| `programas/iv/economia-reglas-fiscales-deficit` | iv / eliminar-deficit | -1 | Rechaza la austeridad fiscal; eliminar déficit y deuda revisando todo el gasto se aleja de esa postura. |
| `programas/iv/economia-reglas-fiscales-deficit` | iv / consolidar | +0 | No trata la reducción del déficit estructural ni la renuncia a subir impuestos en general. |
| `programas/iv/economia-reglas-fiscales-deficit` | iv / flexibilizar | +0 | Pide gran inversión para la transición, pero no dice nada sobre mantener o flexibilizar los límites de déficit. |
| `programas/iv/economia-reglas-fiscales-deficit` | iv / rechazar-reglas | +1 | Abolir las deudas ilegítimas va contra la prioridad del pago de la deuda; no habla de los límites de déficit. |
| `programas/iv/economia-sector-publico-empresas` | iv / mantener-estrategico | -1 | Exige expropiar la energía y la banca, es decir, ampliar lo público; conservar las participaciones actuales se queda corto. |
| `programas/iv/educacion-concertada-papel` | iv / complementaria | +0 | Pide ampliar la escuela pública, pero no trata los conciertos ni su limitación; sería una deducción. |
| `programas/iv/educacion-concertada-papel` | iv / mantener-actualizar | +0 | No menciona los centros concertados ni cómo se financian; rechazarlos sería una deducción a partir de su defensa de lo público. |
| `programas/iv/inmigracion-irregulares-situacion` | iv / regularizar-contrato | +1 | Regularizar va en la línea de que nadie es ilegal, pero exigir contrato es más restrictivo. |
| `programas/iv/inmigracion-regularizacion` | iv / vias-actuales | -1 | Niega que nadie sea ilegal y defiende libre residencia; limitarse a las vías legales actuales se queda corto. |
| `programas/iv/medio_ambiente-gestion-agua` | iv / infraestructuras-conexion | +0 | No trata trasvases ni conexión de cuencas; la crítica a megaproyectos se refiere a países dominados. |
| `programas/iv/medio_ambiente-gestion-agua` | iv / desalacion-reutilizacion | +0 | No trata desalación ni reutilización; el rechazo al tecnosolucionismo es general. |
| `programas/iv/medio_ambiente-renovables-territorio` | iv / vetar-ubicaciones | +1 | Critica las renovables implantadas en tierras campesinas y comunitarias y prefiere energía descentralizada, pero no pide vetos por tipo de suelo. |
| `programas/iv/sanidad-cartera-copagos` | iv / ampliar-gradual-colectivos | +0 | No trata qué prestaciones incluye la cartera sanitaria ni ampliarla por fases. |
| `programas/iv/sanidad-cartera-copagos` | iv / mantener-cartera | -1 | Pide refinanciar masivamente la sanidad; mantenerla sin añadir nada se aleja de eso. |
| `programas/iv/social-dependencia-modelo-cuidados` | iv / ayuda-domicilio | +0 | Defiende los cuidados socializados en general, sin distinguir la ayuda a domicilio de otras modalidades. |
| `programas/iv/tecnologia_cultura-competencias-cultura` | iv / estado | +0 | No trata cómo se reparten las competencias de cultura y deporte entre el Estado y las comunidades. |
| `programas/iv/tecnologia_cultura-competencias-cultura` | iv / transferir-todo | +0 | Su principio de descentralización es genérico; no habla de competencias autonómicas en cultura y deporte. |
| `programas/iv/tecnologia_cultura-competencias-cultura` | iv / fondos-territorializados | +0 | No trata cómo se reparten los fondos estatales de cultura y deporte entre niveles de gobierno. |
| `programas/iv/territorial-autodeterminacion` | iv / votar-pacto | +0 | Defiende la autodeterminación de los pueblos en general, pero no trata referendos territoriales ni votaciones de ratificación de pactos. |
| `programas/iv/trabajo-jornada-laboral` | iv / pilotos-voluntarios | -1 | Pide reducir la jornada de forma colectiva y muy significativa, no pruebas en empresas concretas manteniendo el máximo legal. |
| `programas/iv/ue_exterior-ucrania-apoyo` | iv / alto-fuego-sin-armas | -1 | Ve la paz en la victoria de la autodeterminación y apoya a Ucrania; dejar de enviar armas y pedir alto el fuego se aleja. |
| `programas/iv/vivienda-control-alquileres` | iv / limite-zonas-tensionadas | +1 | Reclama control público del mercado inmobiliario; limitar solo en zonas tensionadas encaja en parte, pero es más restringido. |
| `programas/patriots/defensa-gasto-militar` | patriots / aumentar-mas | +0 | Solo dice estar preparada para defenderse; no habla de gasto militar ni de cuánto aumentarlo. Sería una deducción. |
| `programas/patriots/inmigracion-control-fronteras` | patriots / vias-legales | -1 | La declaración pone la prioridad fronteriza en proteger fronteras y frenar la migración ilegal; no habla de vías legales: se aleja, sin oponerse. |
| `programas/pie/seguridad_justicia-ley-mordaza` | pie / derogar | +0 | Critica leyes represivas en general (2004); no trata esta ley ni su derogación. Asignarle postura sería deducción. |
| `programas/pie/seguridad_justicia-ley-mordaza` | pie / sustituir | +0 | No trata esta ley ni una ley que la sustituya; la crítica genérica a leyes represivas no basta. |
| `programas/pie/seguridad_justicia-ley-mordaza` | pie / reformar | +0 | No habla de conservar ni de reformar parcialmente esta ley; la crítica genérica no permite decidirlo. |
| `programas/pie/seguridad_justicia-ley-mordaza` | pie / endurecer | +0 | Denuncia leyes contra los opositores, no habla de penas por disturbios violentos; oponerla sería deducción. |
| `programas/ppe/defensa-gasto-militar` | ppe / mantener | +0 | No se pronuncia sobre el nivel de gasto nacional en defensa. |
| `programas/ppe/defensa-gasto-militar` | ppe / cumplir-2 | +0 | No menciona el 2 % del PIB ni aumentos de gasto; habla de compartir recursos. |
| `programas/ppe/defensa-gasto-militar` | ppe / aumentar-mas | +0 | No trata el volumen del gasto nacional; solo las capacidades comunes mediante recursos compartidos. |
| `programas/ppe/inmigracion-control-fronteras` | ppe / derogar-rechazo | -1 | Pide reforzar el control fronterizo y combatir la migración irregular, aunque ayuda a perseguidos; suprimir el rechazo se aleja en parte. |
| `programas/ppe/pensiones-edad-jubilacion` | ppe / mantener-sin-cambios | +0 | No menciona la edad de jubilación; «working longer» no precisa si se refiere a ella. |
| `programas/ppe/trabajo-jornada-laboral` | ppe / mantener | +0 | «Working harder and longer» no habla de la jornada semanal legal ni de pactos sectoriales; deducirlo sería inferencia. |
| `programas/ppe/trabajo-jornada-laboral` | ppe / 37-5 | +0 | La declaración no trata la jornada semanal máxima; la frase genérica sobre trabajar más no basta. |
| `programas/ppe/trabajo-jornada-laboral` | ppe / 35 | +0 | La declaración no trata la jornada semanal máxima; la frase genérica sobre trabajar más no basta. |
| `programas/ppe/trabajo-jornada-laboral` | ppe / 32-30 | +0 | La declaración no trata la jornada semanal máxima; la frase genérica sobre trabajar más no basta. |
| `programas/pse/igualdad-paridad-listas` | pse / cremallera-minimo | +1 | Defiende el reparto igual del poder público; la cremallera lo asegura, pero permitir más mujeres va más allá del «por igual»: encaje parcial. |
| `programas/uef/economia-impuestos-grandes-fortunas` | uef / no-subir-reducir | -1 | Propone, como ejemplo para financiar el presupuesto europeo, nuevos impuestos sobre los más ricos; se aleja de no aumentar su tributación. |
| `programas/uef/inmigracion-control-fronteras` | uef / rechazo-con-registro | +0 | No trata rechazos en frontera ni su registro; la crítica a externalizar se refiere a cooperación sobre causas del desplazamiento, no a acuerdos de control. |
| `votaciones/ait/medio_ambiente-pacto-verde-clima` | ait / mantener | +0 | Defiende una producción no dañina, pero no trata compromisos climáticos estatales ni internacionales; además rechaza el Estado. Sería deducción. |
| `votaciones/ait/medio_ambiente-pacto-verde-clima` | ait / suavizar | +0 | No aborda rebajar exigencias regulatorias a campo e industria dentro de pactos estatales; la relación con su crítica al capitalismo es deductiva. |
| `votaciones/ait/medio_ambiente-pacto-verde-clima` | ait / abandonar | +0 | Habla de ecología y anticapitalismo, no de acuerdos climáticos entre Estados, que también podría rechazar como estatales. Postura no explícita. |
| `votaciones/alde/defensa-ayuda-ucrania` | alde / no-enviar | -1 | Se compromete a hacer frente a agresiones contra naciones soberanas; negar ayuda se aleja, aunque no menciona armas ni Ucrania. |
| `votaciones/ale/territorial-competencias-estado` | ale / mantener-actual | -1 | Apoya las aspiraciones de mayor autonomía; congelar el reparto competencial se aleja de ello, aunque no lo rechaza expresamente. |
| `votaciones/eca/defensa-otan-permanencia` | eca / referendum | -1 | Se opone a que sus países sigan en la OTAN; seguir por ahora se aleja, aunque reconoce el derecho a desvincularse. |
| `votaciones/eca/inmigracion-expulsiones-retornos` | eca / acelerar-ordenes | +0 | Se pone junto a los inmigrantes, pero no trata las expulsiones ni la presión a otros países; sería una deducción. |
| `votaciones/eca/inmigracion-expulsiones-retornos` | eca / no-prioridad | +0 | No trata ni las expulsiones ni la integración; deducirlo de la solidaridad con los inmigrantes no basta. |
| `votaciones/egp/defensa-ayuda-ucrania` | egp / enviar | +0 | La carta regula intervenciones militares con mandato ONU, no el suministro de armas a un país invadido; aplicarlo sería deducción. |
| `votaciones/egp/defensa-ayuda-ucrania` | egp / no-enviar | +0 | Pedir menos intervención militar no equivale a pronunciarse sobre enviar armamento a terceros; no consta. |
| `votaciones/ela/bioetica-politicas-igualdad-salud-reproductiva` | ela / mantener | +0 | Defiende el derecho al aborto frente a retrocesos, pero no dice si basta mantener la ley o añadir garantías; ni menciona educación sexual. |
| `votaciones/gg/inmigracion-expulsiones-retornos` | gg / acelerar-ordenes | +0 | Protege a solicitantes de asilo y prohíbe expulsiones colectivas, pero no trata ejecutar órdenes individuales ni presionar a países. |
| `votaciones/gg/inmigracion-regularizacion-irregulares` | gg / retorno-expulsion | -1 | Pide prohibir la expulsión colectiva y la devolución a países de riesgo; expulsar a todos los irregulares se aleja de ello. |
| `votaciones/gg/institucional-oficina-anticorrupcion-lobbies` | gg / otra-forma | +0 | Apoya medidas anticorrupción, pero no rechaza una oficina ni el registro de lobbies; no prefiere medidas distintas. |
| `votaciones/gg/rural-modelo-explotaciones` | gg / grandes-competitivas | +0 | Critica monocultivos y agronegocio, pero no trata cómo repartir ayudas según tamaño de la explotación. |
| `votaciones/ialp/ue_exterior-venezuela` | ialp / presion-maxima | +0 | Rechaza la intervención y defiende la soberanía, pero también combatir el autoritarismo; no trata reconocer ganadores ni el Tribunal Penal Internacional. |
| `votaciones/ialp/ue_exterior-venezuela` | ialp / presion-moderada | +0 | Solo rechaza el autoritarismo en general; no menciona elecciones con observadores ni presos políticos. Deducirlo no está admitido. |
| `votaciones/icr/medio_ambiente-pacto-verde-clima` | icr / mantener | +0 | No menciona París, el Pacto Verde ni compromisos climáticos; solo propone la planificación socialista ante la crisis ambiental. |
| `votaciones/icr/medio_ambiente-pacto-verde-clima` | icr / suavizar | +0 | No trata si deben rebajarse exigencias climáticas al campo o la industria. |
| `votaciones/icr/medio_ambiente-pacto-verde-clima` | icr / abandonar | +0 | Critica el daño ambiental capitalista, pero no se pronuncia sobre los compromisos internacionales; oponerse sería deducción. |
| `votaciones/icr/seguridad_justicia-actitud-poder-politico-justicia` | icr / no-pronunciarse | +0 | No trata cómo debe hablar un Gobierno sobre investigaciones judiciales concretas. |
| `votaciones/icr/seguridad_justicia-actitud-poder-politico-justicia` | icr / respaldar-y-discrepar | +0 | Niega la independencia judicial en clave de clase, pero no aborda las declaraciones gubernamentales sobre actuaciones concretas. |
| `votaciones/icr/seguridad_justicia-actitud-poder-politico-justicia` | icr / denunciar-persecucion | +0 | Su crítica es de clase, no sobre uso de tribunales contra partidos ni sobre declaraciones del Gobierno; vincularlas sería deducción. |
| `votaciones/il/bioetica-politicas-igualdad-salud-reproductiva` | il / mantener | +0 | Denuncia que se nieguen derechos reproductivos, pero no trata el aborto ni la educación sexual ni dice si la regulación actual basta. |
| `votaciones/il/igualdad-paridad-ley` | il / obligar | +0 | Señala la desigualdad en representación política de las mujeres, pero no habla de cuotas ni de paridad obligatoria. |
| `votaciones/il/igualdad-paridad-ley` | il / fomentar | +0 | No dice cómo corregir la infrarrepresentación; no habla de incentivos ni de paridad. |
| `votaciones/il/medio_ambiente-pacto-verde-clima` | il / suavizar | -1 | Evitar el cambio climático es condición previa. Reconoce los costes, pero pide ayudar a países pobres, no rebajar exigencias. Rebajarlas se aleja. |
| `votaciones/il/territorial-inversion-estatal-modelo` | il / criterio-unico | +0 | El acceso equitativo a infraestructuras es genérico; no trata cómo repartir territorialmente la inversión estatal. |
| `votaciones/il/territorial-inversion-estatal-modelo` | il / general-con-excepciones | +0 | No trata el reparto territorial de las inversiones estatales. |
| `votaciones/il/territorial-inversion-estatal-modelo` | il / acuerdos-bilaterales | +0 | No trata los acuerdos bilaterales ni el reparto territorial de las inversiones. |
| `votaciones/is/social-ingreso-minimo-empleo` | is / condicionar-empleo | +0 | Rechaza entender derechos como prestaciones pasivas, pero no trata condicionar una prestación a buscar empleo; sería deducción. |
| `votaciones/is/social-ingreso-minimo-empleo` | is / sin-condicion | +0 | No aborda si una renta garantizada debe exigir búsqueda de empleo. |
| `votaciones/is/ue_exterior-israel-medidas` | is / embargo-total | +1 | Apoya suspender armas a partes en conflicto; el veto a bienes de doble uso va más allá y no se trata. |
| `votaciones/is/ue_exterior-ucrania-gasto-militar` | is / limitada-caso-por-caso | -1 | Pide suspender el suministro de armas a las partes en conflicto; enviar menos material, pero seguir enviándolo, se aleja de esa postura. |
| `votaciones/iv/defensa-ayuda-ucrania` | iv / enviar | +0 | Expresa solidaridad con Ucrania, pero no trata el envío de ayuda militar; deducirlo sería inferencia. |
| `votaciones/iv/defensa-ayuda-ucrania` | iv / no-enviar | +0 | Rechaza aumentar presupuestos militares, pero no se pronuncia sobre enviar armas a Ucrania. |
| `votaciones/iv/defensa-gasto-militar` | iv / mantener | +1 | Rechaza subir el gasto militar; mantenerlo encaja en parte, aunque también pide reducir la producción de armas. |
| `votaciones/iv/pensiones-permiso-parental-pagado` | iv / sin-prestacion | +0 | No trata los permisos parentales ni su retribución. |
| `votaciones/iv/pensiones-permiso-parental-pagado` | iv / prestacion-parcial | +0 | No trata los permisos parentales; partir de la socialización de cuidados sería deducción. |
| `votaciones/iv/pensiones-permiso-parental-pagado` | iv / prestacion-total | +0 | No trata los permisos parentales; partir de la socialización de cuidados sería deducción. |
| `votaciones/iv/rural-catastrofes-seguros-ayudas` | iv / ayudas-extraordinarias | +1 | Pide compensar pérdidas climáticas con financiación pública; prioriza la prevención y no menciona avales ni medidas fiscales. |
| `votaciones/iv/rural-catastrofes-seguros-ayudas` | iv / seguros-renta | +0 | Critica las aseguradoras capitalistas, pero no trata los seguros agrarios de renta con apoyo público. |
| `votaciones/iv/rural-catastrofes-seguros-ayudas` | iv / instrumentos-actuales | -1 | Exige nuevos planes públicos de prevención, también en agricultura; no crear medidas nuevas se aleja de eso. |
| `votaciones/iv/social-cuidadoras-familiares-prestacion` | iv / si-smi-grado | +0 | No trata las prestaciones a cuidadores familiares ni su vínculo con el salario mínimo. |
| `votaciones/iv/social-cuidadoras-familiares-prestacion` | iv / no-ligar-smi | +0 | No se pronuncia sobre las prestaciones a cuidadores familiares; sería inferencia. |
| `votaciones/iv/trabajo-jornada-maxima` | iv / reducir-pactada | +0 | Defiende reducir la jornada colectivamente, pero no trata si debe hacerse por ley o por pactos sectoriales. |
| `votaciones/iv/ue_exterior-ucrania-gasto-militar` | iv / toda-la-solicitada | +0 | Rechaza subir el gasto militar y se solidariza con Ucrania, pero no trata el envío de armas; concluirlo sería deducción. |
| `votaciones/iv/ue_exterior-ucrania-gasto-militar` | iv / solo-no-militar | +0 | Rechaza la OTAN y admite armas para defenderse de agresiones, pero no dice qué tipo de apoyo dar a Ucrania. |
| `votaciones/pi/ue_exterior-justicia-internacional-crimenes` | pi / solo-diplomacia | +1 | Rechaza expresamente las sanciones como instrumento imperialista; no trata los tribunales internacionales. Coincide solo en parte. |
| `votaciones/ppe/defensa-gasto-militar` | ppe / reducir | +0 | Habla de capacidades comunes compartiendo recursos, no del nivel de gasto nacional en defensa. |
| `votaciones/ppe/defensa-gasto-militar` | ppe / mantener | +0 | No se pronuncia sobre el nivel de gasto nacional en defensa. |
| `votaciones/ppe/defensa-gasto-militar` | ppe / subir-gradual | +0 | No menciona aumentar el gasto ni el 2 % del PIB; propone compartir mejor los recursos. |
| `votaciones/ppe/defensa-gasto-militar` | ppe / subir-mas | +0 | No menciona aumentar el gasto por encima de ningún umbral. |
| `votaciones/ppe/inmigracion-expulsiones-retornos` | ppe / expulsion-general | +0 | No trata las expulsiones; combatir la migración irregular no equivale a expulsiones inmediatas generales. |
| `votaciones/ppe/inmigracion-expulsiones-retornos` | ppe / acelerar-ordenes | +0 | «Fighting irregular migration» no menciona expulsiones ni presionar a terceros países; sería una deducción. |
| `votaciones/ppe/inmigracion-expulsiones-retornos` | ppe / solo-delitos-graves | +0 | No trata cuándo procede expulsar ni la vincula a delitos. |
| `votaciones/ppe/inmigracion-expulsiones-retornos` | ppe / no-prioridad | +0 | Apoya la integración y combate la migración irregular, pero no se pronuncia sobre qué prioridad dar a las expulsiones. |
| `votaciones/ppe/social-ingreso-minimo-empleo` | ppe / condicionar-empleo | +1 | Exige esfuerzo propio a quien recibe ayuda; encaja en parte con condicionar la prestación, aunque no menciona la búsqueda de empleo. |
| `votaciones/ppe/social-ingreso-minimo-empleo` | ppe / sin-condicion | -1 | Pide una contrapartida de esfuerzo a quien recibe ayuda, lo que se aleja de una renta sin condiciones. |
| `votaciones/ppe/trabajo-jornada-maxima` | ppe / reducir-pactada | +0 | «Trabajar más y durante más tiempo» es genérico; no trata la jornada máxima legal ni los acuerdos sectoriales. |
| `votaciones/pse/educacion-libros-material` | pse / sin-cambios | +0 | Defiende educación gratuita y universal, pero no habla de libros, material ni de cuánta financiación estatal basta; valorarlo sería deducir. |

