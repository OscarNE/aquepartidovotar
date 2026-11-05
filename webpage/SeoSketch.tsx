const sections = [
  ['inicio', '01', 'Test político', '/'],
  ['programas', '02', 'Programas electorales', '/programas-electorales'],
  ['votaciones', '03', 'Votaciones del Congreso', '/votaciones-congreso'],
  ['vivienda', '04', 'Vivienda', '/temas/vivienda'],
  ['inmigracion', '05', 'Inmigración', '/temas/inmigracion'],
  ['metodologia', '06', 'Metodología', '/metodologia'],
] as const

function Pending({ children }: { children: React.ReactNode }) {
  return <p className="pending"><span>Pendiente</span> {children}</p>
}

function Sources() {
  return <aside className="sources"><h3>Detrás de cada comparación</h3>
    <ol><li>Documento y organismo o partido que lo publica.</li>
      <li>Página del programa o fecha y punto de la votación.</li>
      <li>Enlace a la fuente y cita breve, cuando exista.</li>
      <li>Distinción entre evidencia documentada e interpretación estimada.</li></ol>
    <Pending>Conectar las referencias reales y registrar la revisión.</Pending>
  </aside>
}

function Topic({ id, number, title, prompt, subjects }: {
  id: string; number: string; title: string; prompt: string; subjects: string[]
}) {
  return <section id={id} className="page">
    <p className="eyebrow">{number} / Guía temática · /temas/{id}</p>
    <h2>{title}</h2><p className="intro">{prompt}</p>
    <div className="columns"><div>
      <h3>Qué proponen</h3><p>Un bloque por asunto, con soluciones concretas y referencias a los programas de 2023.</p>
      <h3>Qué han votado</h3><p>Un bloque independiente con el acuerdo exacto, la fecha y el voto de cada partido.</p>
      <p>No todos los asuntos aparecen en ambas fuentes. La comparación mostrará esa cobertura.</p>
    </div><Sources /></div>
    <h3>Asuntos que organizarán esta guía</h3>
    <ul className="subjects">{subjects.map(subject => <li key={subject}>{subject}</li>)}</ul>
    <div className="placeholder"><h3>Espacio para la comparación</h3>
      <p>Asunto → solución → partido → evidencia → fuente.</p>
      <Pending>Revisar los datos antes de atribuir propuestas o posturas a partidos.</Pending>
    </div>
    <a className="cta" href="/">Explorar el test →</a> <a href="#metodologia">Cómo se comparará</a>
  </section>
}

export function SeoSketch() {
  return <div className="sketch">
    <header><a href="/">¿A qué partido votar?</a><span>Boceto de arquitectura · 21 oct 2026</span></header>
    <div className="notice"><strong>Boceto de trabajo.</strong> Estructura propuesta, sin comparaciones políticas publicadas. No indexable. Las rutas indicadas son futuras.</div>
    <nav aria-label="Secciones del boceto">{sections.map(([id, number, title]) =>
      <a key={id} href={`#${id}`}><small>{number}</small> {title}</a>)}</nav>
    <main>
      <section id="inicio" className="page hero">
        <p className="eyebrow">01 / Portada · /</p><h1>Una pregunta.<br />Más contexto para decidir.</h1>
        <p className="intro">El test sigue siendo la puerta de entrada. Las nuevas guías permiten explorar las fuentes antes de responder.</p>
        <div className="columns"><div><h2>Tu portada, con su cubo.</h2>
          <p>Se conserva el cubo animado, la elección entre programas y votaciones y las tres duraciones del test.</p>
          <a className="cta" href="/">Ver la portada actual →</a></div>
          <div className="cube-placeholder" aria-label="Lugar reservado al cubo de la portada"><span>◇</span><p>El cubo sigue aquí.</p></div></div>
        <h3>Nuevo acceso a información</h3>
        <div className="cards">{sections.slice(1).map(([id, number, title, route]) =>
          <a href={`#${id}`} key={id}><small>{number} / {route}</small><strong>{title} ↗</strong></a>)}</div>
      </section>
      <section id="programas" className="page">
        <p className="eyebrow">02 / Índice · /programas-electorales</p><h2>Qué proponen los partidos.</h2>
        <p className="intro">Comparar por asuntos, con el programa a mano.</p>
        <div className="columns"><div><h3>Alcance visible</h3><p>Programas de las generales de 2023. La versión actual del test incluye nueve partidos. Esto no representa una comparación de futuros programas electorales.</p>
          <h3>Entrada por temas</h3><ul><li><a href="#vivienda">Vivienda →</a></li><li><a href="#inmigracion">Inmigración →</a></li></ul>
          <Pending>Listado documental revisado por partido, páginas citadas y procedencia de las copias.</Pending>
        </div><Sources /></div>
      </section>
      <section id="votaciones" className="page">
        <p className="eyebrow">03 / Índice · /votaciones-congreso</p><h2>Del programa al hemiciclo.</h2>
        <p className="intro">Explorar qué se votó y qué hizo cada partido, con el acuerdo exacto como referencia.</p>
        <div className="columns"><div><h3>Una selección, no todo el Congreso</h3><p>La guía partirá de las votaciones utilizadas por el test de la XV legislatura. Cada ficha mostrará fecha, título y voto registrado.</p>
          <p>Una moción, una enmienda y la aprobación de una ley tienen alcances distintos. La ficha debe explicarlo.</p>
          <ul><li><a href="#vivienda">Votaciones sobre vivienda →</a></li><li><a href="#inmigracion">Votaciones sobre inmigración →</a></li></ul>
          <Pending>Fichas revisadas y distinción entre el voto literal y su interpretación en el test.</Pending>
        </div><Sources /></div>
      </section>
      <Topic id="vivienda" number="04" title="Vivienda" prompt="Distintas soluciones para un problema que te afecta de cerca."
        subjects={['Alquileres', 'Parque público', 'Acceso a la compra', 'Oferta de vivienda', 'Ocupación y desalojos']} />
      <Topic id="inmigracion" number="05" title="Inmigración" prompt="Entender las propuestas y los acuerdos, con sus matices."
        subjects={['Regularización', 'Fronteras', 'Internamiento', 'Migración laboral', 'Competencias autonómicas']} />
      <section id="metodologia" className="page">
        <p className="eyebrow">06 / Transparencia · /metodologia</p><h2>Cómo llegamos a una comparación.</h2>
        <p className="intro">La explicación debe ser tan accesible como el resultado.</p>
        <div className="cards">{[
          ['01', 'Fuentes y fechas', 'Qué documentos se utilizan, qué periodo cubren y qué queda fuera.'],
          ['02', 'Selección de preguntas', 'Cómo se reparten los temas y se eligen las soluciones del test.'],
          ['03', 'Afinidad', 'Qué significan los efectos de −2 a +2 y cómo se calcula el resultado.'],
          ['04', 'Incertidumbre', 'Qué está documentado, qué es estimado y qué no consta.'],
          ['05', 'Revisión', 'Participación del pipeline y de modelos; qué ha revisado una persona.'],
          ['06', 'Privacidad', 'Qué ocurre en el navegador y qué estadísticas se recogen realmente.'],
        ].map(([number, title, text]) => <article key={number}><small>{number}</small><h3>{title}</h3><p>{text}</p></article>)}</div>
        <Pending>Redacción final contrastada con el código, datos de revisión y configuración real de recogida de estadísticas.</Pending>
      </section>
    </main><footer>Boceto para retomar el trabajo. <a href="#inicio">Volver arriba ↑</a></footer>
  </div>
}
