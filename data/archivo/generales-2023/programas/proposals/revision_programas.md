# Revisión final: test programas

Generado por la pipeline (`aqpv pipeline`); no editar. Cada decisión la toma Opus con solo lo que va en su entrada; su registro completo está en `data/proposals/revision_preguntas_programas.jsonl`, `revision_efectos_programas.jsonl` y `revision_corrientes.jsonl`.

## Preguntas con defectos en sus efectos

### `bioetica-aborto-regimen@83eaf992794721aa`: reescribir

Por qué: Ningún programa propone dejar la ley tal cual: PSOE, Sumar y ERC piden reforzar el acceso (psoe-bioetica-1/2, sumar-bioetica-1, erc-bioetica-1/2). Uno «mantener» con «ampliar-garantias»; quedan derogar (vox-bioetica-1/3), más requisitos (pp-bioetica-1) y reforzar el acceso.

Antes:

**¿Qué regulación del aborto te parece más adecuada?**

_Hoy existe una ley que permite abortar en determinados plazos. Está en juego cuánto se protege la decisión de la mujer frente a la protección del feto._

- `derogar-prohibir`: Derogar la ley actual y restringir el aborto, ofreciendo alternativas a la mujer embarazada
- `limitar-condiciones`: Mantener el aborto pero con más requisitos, como el consentimiento de los padres en menores
- `mantener`: Mantener la regulación actual tal como está
- `ampliar-garantias`: Mantener el aborto y reforzar su acceso real y su protección como derecho en toda España

- Defecto: las respuestas «mantener» y «ampliar-garantias» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué regulación del aborto te parece más adecuada?**

_Hoy hay una ley que permite abortar dentro de ciertos plazos. Hay quien quiere derogarla, quien quiere añadirle requisitos y quien quiere reforzar que se cumpla en todas partes._

- `derogar-prohibir`: Derogar la ley actual y ofrecer a la embarazada alternativas como la adopción
- `limitar-condiciones`: Mantener el aborto con más requisitos, como el permiso de los padres en menores
- `ampliar-garantias`: Mantener el aborto y asegurar el acceso a él en la sanidad pública de toda España

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-10-25T15:04:33+00:00</sub>

### `institucional-consultas-territoriales@0984fd6d0a2070e2`: reescribir

Por qué: «solo-instituciones-estatales» y «solo-ciudadania-estatal» tienen valores idénticos y ninguna propuesta las separa. Las uno en una sola. Mantengo la consulta sin autorización (ERC, Bildu, BNG) y el acuerdo que pasa por las urnas (Sumar).

Antes:

**¿Quién debería poder convocar una consulta sobre el futuro político de un territorio, como una comunidad autónoma?**

_Algunos partidos proponen que los territorios puedan votar sobre su relación con el Estado, y discrepan sobre quién tiene la capacidad de convocar esas consultas._

- `territorio-propio`: El propio territorio, por decisión de sus instituciones y sin necesitar autorización del Estado.
- `acuerdo-territorio-estado`: El territorio y el Estado de común acuerdo, tras una negociación previa entre ambos.
- `solo-instituciones-estatales`: Solo las instituciones del Estado, que decidirían si se convoca o no una consulta.
- `solo-ciudadania-estatal`: Solo el conjunto de la ciudadanía española, mediante una votación en todo el Estado.

- Defecto: las respuestas «solo-instituciones-estatales» y «solo-ciudadania-estatal» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Quién debería poder convocar una consulta sobre el futuro político de un territorio, como una comunidad autónoma?**

_Algunos partidos proponen que los territorios puedan votar sobre su relación con el Estado. Hay desacuerdo sobre quién puede convocar esas consultas._

- `territorio-propio`: El propio territorio, por decisión de sus instituciones y sin necesitar autorización del Estado.
- `acuerdo-territorio-estado`: El territorio y el Estado de común acuerdo, tras una negociación previa entre ambos.
- `solo-estado`: Solo el Estado, que decidiría si se convoca una consulta y quién vota en ella.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-10-25T15:04:34+00:00</sub>

### `medio_ambiente-objetivos-climaticos@b68a20cd5d7d2639`: reescribir

Por qué: «revisar-al-alza» y «endurecer-ya» tienen el mismo signo para todos los partidos (PSOE revisar siempre al alza; Sumar, ERC y Bildu endurecer 2030/2040). Las uno. Mantengo «mantener», con efectos propios, y «derogar-salir» (Vox).

Antes:

**¿Qué postura prefieres sobre los compromisos de España contra el cambio climático?**

_Endurecer los objetivos de reducción de emisiones puede exigir cambios en industria, transporte y energía; relajarlos reduce esos costes pero aleja a España de los acuerdos internacionales._

- `derogar-salir`: Derogar la ley de cambio climático y abandonar el Acuerdo de París.
- `mantener`: Mantener los objetivos actuales sin endurecerlos.
- `revisar-al-alza`: Revisar los objetivos periódicamente, siempre elevándolos.
- `endurecer-ya`: Fijar ya metas más duras para 2030 y la neutralidad climática en 2040.

- Defecto: las respuestas «revisar-al-alza» y «endurecer-ya» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué postura prefieres sobre los compromisos de España contra el cambio climático?**

_Endurecer los objetivos de reducción de emisiones puede exigir cambios en industria, transporte y energía; relajarlos reduce esos costes pero aleja a España de los acuerdos internacionales._

- `derogar-salir`: Derogar la ley de cambio climático y abandonar el Acuerdo de París.
- `mantener`: Mantener los objetivos actuales sin endurecerlos ni rebajarlos.
- `endurecer`: Endurecer los objetivos de reducción de emisiones y elevarlos con el tiempo.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-10-25T15:04:39+00:00</sub>

### `pensiones-financiacion@bf80688289fe1270`: reescribir

Por qué: «presupuestos» y «cotizaciones-contributivas» tienen el mismo signo en todos los partidos. ERC, BNG, PNV, Junts y PSOE proponen dar más peso a los Presupuestos o separar las fuentes; Sumar propone más cotizantes y bases. Se unen esas dos respuestas.

Antes:

**¿Cuál debería ser la principal fuente de financiación de las pensiones públicas?**

_Hoy las pensiones públicas se pagan sobre todo con las cotizaciones sociales de trabajadores y empresas, y también con aportaciones de los Presupuestos del Estado. Los programas difieren en qué fuente debería tener más peso._

- `presupuestos`: Los Presupuestos del Estado, financiados con impuestos generales, más que las cotizaciones de los trabajadores
- `cotizaciones-contributivas`: Las cotizaciones, solo para pensiones contributivas, y los Presupuestos asumen el resto de gastos
- `cotizaciones-ampliadas`: Las cotizaciones, con más cotizantes y mayores bases de cotización para obtener más ingresos

- Defecto: las respuestas «presupuestos» y «cotizaciones-contributivas» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Cómo deberían financiarse principalmente las pensiones públicas?**

_Hoy las pensiones públicas se pagan sobre todo con las cotizaciones sociales de trabajadores y empresas, y también con aportaciones de los Presupuestos del Estado. Los programas difieren en qué fuente debería tener más peso._

- `presupuestos`: Con más aportación de los Presupuestos del Estado, que asumirían los gastos que no son pensiones contributivas
- `cotizaciones-ampliadas`: Con más ingresos por cotizaciones, gracias a que haya más cotizantes y bases de cotización más altas

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-10-25T15:15:03+00:00</sub>

### `rural-tauromaquia-apoyo@d641fa82d53b195d`: mantener

Por qué: Prohibir las corridas (erc-rural-8) y solo derogar la ley de 2013 (sumar-rural-10) son posturas distintas para el votante, y los valores las separan (ERC 2/1, Sumar 1/2). Si se unieran, quien quiere prohibirlas o solo quitarles la protección se quedaría sin su respuesta.

Antes:

**¿Qué trato deberían dar las administraciones públicas del Estado a la tauromaquia?**

_La tauromaquia está regulada por una ley estatal de 2013 que la protege como patrimonio cultural. Los programas electorales plantean medidas distintas sobre esa ley, sobre su apoyo económico y sobre la propia práctica._

- `abolir`: Abolir las corridas de toros y derogar la ley que las protege como patrimonio cultural.
- `derogar-ley`: Derogar la ley que las protege como patrimonio cultural, sin prohibir las corridas.
- `mantener`: Mantener la ley actual de protección cultural, sin añadir ventajas fiscales ni créditos específicos.
- `apoyar`: Mantener la ley actual y añadir ventajas fiscales y créditos específicos para el sector taurino.

- Defecto: las respuestas «abolir» y «derogar-ley» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-10-25T15:04:33+00:00</sub>

### `sanidad-gestion-privada@bc0c361e7e1261cf`: reescribir

Por qué: «Suprimir» y «reducir» solo cambian en intensidad: Sumar (desprivatización), Bildu (derogar Ley 15/1997), BNG (gestión exclusivamente pública) y PSOE no los separan. Ninguna propuesta defiende «mantenerlos como están». Vox propone reforzar los conciertos.

Antes:

**¿Qué papel deberían tener los centros privados que atienden a pacientes de la sanidad pública mediante conciertos?**

_Los conciertos son acuerdos por los que centros privados atienden a pacientes de la sanidad pública, por ejemplo a personas en lista de espera. Los partidos discrepan sobre si conviene suprimirlos, reducirlos o reforzarlos._

- `solo-publica`: Suprimirlos: la atención pública debe prestarse solo en centros de gestión pública.
- `reducir-conciertos`: Reducirlos: usarlos solo de forma excepcional y por un tiempo limitado.
- `mantener-conciertos`: Mantenerlos: conservarlos como están, junto a la red pública.
- `ampliar-conciertos`: Ampliarlos: usarlos más para atender a más pacientes públicos.

- Defecto: las respuestas «solo-publica» y «reducir-conciertos» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué papel deberían tener los centros privados que atienden a pacientes de la sanidad pública mediante conciertos?**

_Los conciertos son acuerdos por los que centros privados atienden a pacientes de la sanidad pública, por ejemplo a personas en lista de espera. Unas propuestas buscan que la atención pública se preste en centros públicos y otras, usar más los conciertos._

- `solo-publica`: Reducirlos o suprimirlos: la atención pública debe prestarse en centros de gestión pública.
- `ampliar-conciertos`: Reforzarlos: usarlos más para atender a pacientes públicos y reducir las esperas.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-10-25T15:04:49+00:00</sub>

### `social-gestion-prestaciones-territorio@0a0efb9ae6a3b108`: reescribir

Por qué: Ninguna propuesta defiende una gestión compartida (vale 0 para todos). ERC, Junts y BNG piden traspasar el IMV a las comunidades; PSOE quiere integrar las prestaciones no contributivas en torno al IMV estatal. Quedan esas dos posturas.

Antes:

**¿Qué administración debería encargarse de gestionar el Ingreso Mínimo Vital, la ayuda económica para hogares con muy pocos recursos?**

_El Ingreso Mínimo Vital es una ayuda mensual para hogares con pocos ingresos. Hoy lo gestiona la Administración del Estado, y varias comunidades autónomas tienen además sus propias rentas de inclusión._

- `estado`: La gestión debería seguir en manos del Estado, que la llevaría para todo el país.
- `comunidades`: La gestión debería pasar a las comunidades autónomas, que la unirían a sus propias rentas.
- `compartida`: La gestión debería repartirse: el Estado fijaría las condiciones y las comunidades las aplicarían.

- Defecto: la respuesta «compartida» vale 0 para todos los partidos: no aporta nada al resultado

Después:

**¿Qué administración debería encargarse de gestionar el Ingreso Mínimo Vital, la ayuda económica para hogares con muy pocos recursos?**

_El Ingreso Mínimo Vital es una ayuda mensual para hogares con pocos ingresos. Hoy lo gestiona la Administración del Estado, y varias comunidades autónomas tienen además sus propias rentas de inclusión._

- `estado`: La gestión debería seguir en manos del Estado, que la llevaría para todo el país.
- `comunidades`: La gestión debería pasar a las comunidades autónomas, que la unirían a sus propias rentas.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-10-25T15:04:43+00:00</sub>

### `territorial-reparto-competencias@40dc6ac82d2259ad`: reescribir

Por qué: «completar-traspasos» y «ampliar-autogobierno» tienen el mismo signo para todos los partidos (vox -2; erc, junts, bildu, pnv, bng positivos). Ninguna propuesta separa una de otra (bildu-3, pnv-3, junts-9, bng-3, erc-6), así que las uno.

Antes:

**¿Qué reparto de competencias debería haber entre el Estado y las comunidades autónomas?**

_Competencias como educación, sanidad, seguridad o justicia pueden gestionarse desde el Estado o desde las comunidades; también hay quien propone más traspasos._

- `devolver-estado`: Devolver al Estado competencias como educación, sanidad, seguridad y justicia.
- `delimitar`: Mantener las competencias actuales, delimitándolas mejor para evitar duplicidades.
- `completar-traspasos`: Completar las transferencias pendientes a las comunidades que las reclaman.
- `ampliar-autogobierno`: Ampliar el autogobierno, incluidas policía propia, infraestructuras y justicia.

- Defecto: las respuestas «completar-traspasos» y «ampliar-autogobierno» solo se diferencian en intensidad (mismo signo para cada partido): para el resultado son la misma postura

Después:

**¿Qué reparto de competencias debería haber entre el Estado y las comunidades autónomas?**

_Competencias como la educación, la sanidad, la seguridad o la justicia pueden gestionarse desde el Estado o desde las comunidades autónomas._

- `devolver-estado`: Devolver al Estado competencias como educación, sanidad, seguridad y justicia.
- `delimitar`: Mantener las competencias actuales, delimitándolas mejor para evitar duplicidades.
- `mas-traspasos`: Traspasar más competencias a las comunidades, como policía, transporte o justicia.

<sub>claude-haiku-5-5,claude-opus-5-5 · prompt f6d67b397369e542 · 2026-10-25T15:04:54+00:00</sub>

## Casillas dudosas de los efectos

| Elemento | Partido / respuesta | Valor | Por qué |
|---|---|---|---|
| `defensa-otan-europa` | bng / sustituir-otan-ue | -1 | Quiere salir de la OTAN y disolverla por imperialista, no sustituirla gradualmente; no propone defensa de la UE. Se aleja, deducido. |
| `defensa-otan-europa` | psoe / salir-otan | -1 | Cumple compromisos internacionales de inversión y apoya a aliados; no cita la OTAN expresamente, así que se aleja solo por deducción. |
| `defensa-otan-europa` | psoe / sustituir-otan-ue | +0 | Refuerza la defensa europea y PESCO, pero nada sobre sustituir a la OTAN; ambiguo, valor prudente 0. |
| `economia-reglas-fiscales-deficit` | sumar / eliminar-deficit | -1 | Quiere reformar la ley de estabilidad por institucionalizar la austeridad y permitir inversión; se aleja de eliminar déficit, aunque no lo rechaza explícitamente. |
| `igualdad-ley-violencia-genero` | erc / mantener-actualizar | +1 | Conserva la LO 1/2004 y propone ampliarla, pero no menciona el Pacto de Estado: coincide solo en parte. |
| `igualdad-ley-violencia-genero` | junts / derogar-sin-sustituto | -1 | No habla de derogar, pero pide normas procesales específicas para la violencia machista, lo contrario de aplicar solo el Código Penal general. |
| `inmigracion-control-fronteras` | vox / rechazo-con-registro | -1 | Coincide en el control, pero pide expulsión inmediata y bloqueo naval; no habla del registro garantista, que se deduce que no comparte. Valor prudente. |
| `inmigracion-irregulares-situacion` | bng / regularizar-contrato | +1 | Propone facilitar la regularización en general, lo que incluiría a quienes tienen contrato; no menciona ese criterio concreto. Coincidencia parcial deducida. |
| `social-ayuda-hijos` | junts / dirigida | +0 | Ambiguo: pide subir ya la prestación por hijo actual, pero quiere que sea universal en el futuro. Choca con el «solo», así que lo prudente es 0. |
| `tecnologia_cultura-apoyo-fiscal-cultura` | vox / gasto-directo | +0 | Señales mixtas: plan público de patrimonio (gasto), pero prohíbe ayudas directas a medios y prefiere vías fiscales y mecenazgo. Valor prudente. |
| `territorial-encaje-cataluna` | erc / nuevo-pacto-votado | -1 | Pide traspasos (más autogobierno), pero su vía es un referéndum de autodeterminación, no un pacto dentro de España. Postura mixta: se aleja. |
| `territorial-encaje-cataluna` | junts / nuevo-pacto-votado | -1 | Quiere más competencias, pero su objetivo es la autodeterminación y un Estado propio, no un pacto dentro de España. Se aleja. |
| `ue_exterior-ayuda-militar-ucrania` | erc / cesar-armas-negociar | +0 | Solo expresa solidaridad con Ucrania; no habla de dejar de enviar armas ni de negociar. El recorte del 50% en armamento es general. Prudente: 0. |
| `ue_exterior-ayuda-militar-ucrania` | erc / militar-y-sanciones | +1 | Su solidaridad con Ucrania ante la invasión encaja en parte con mantener el apoyo; no concreta armas ni sanciones. |
| `ue_exterior-ayuda-militar-ucrania` | sumar / militar-y-sanciones | +0 | Refuerza la ayuda humanitaria y la reconstrucción; no dice nada de armas ni sanciones. Callar no es oponerse: lo prudente es 0. |
| `vivienda-control-alquileres` | psoe / topes-autonomicos | +0 | Apoya contener precios con la Ley de Vivienda, pero el pack no dice quién decide los topes; ambiguo, valor prudente 0. |

