import { Arrow } from './Arrow'
import type { ReactNode } from 'react'
import { Brand, ElectionNotice, Navigation, SiteFooter } from './App'
import { LEGAL } from './legal'
import { RollingCubes } from './RollingCubes'

// The layout of the site's static pages (prerender.mjs): the landing's header and
// footer around a single readable column. `path` is the page's own href, for the menu.
export function InfoPage({ path, children }: { path: string; children: ReactNode }) {
  return (
    <div className="landing method-page" data-theme="light">
      <ElectionNotice />
      <header className="landing-header">
        <a className="landing-brand" href="/" aria-label="Vota Mejor, inicio"><Brand /></a>
        <div className="header-actions"><Navigation current={path} /></div>
      </header>
      <main className="method">{children}</main>
      <SiteFooter />
    </div>
  )
}

const Email = () => <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>

export function Contact() {
  return (
    <InfoPage path="/dist/contacto/index.html">
      {/* As Metodología and Fuentes: a small label, the title on one line (data-fit, by
          main.tsx; "shrink": a short title keeps its size). */}
      <p className="method-kicker">Vota Mejor</p>
      <h1 data-fit="shrink"><span>Contacto</span></h1>
      <p className="method-lede">
        Para avisarnos de un error, proponer una mejora o preguntar cualquier cosa, escríbenos a <Email />.
      </p>
      <p>
        Si se trata de un error en los datos, dinos en qué test, qué pregunta y qué partido: así podremos
        revisarlo con sus fuentes.
      </p>
    </InfoPage>
  )
}

export function Cookies() {
  return (
    <InfoPage path="/dist/cookies/index.html">
      <p className="method-kicker">Información legal</p>
      <h1 data-fit="shrink"><span>Política de cookies</span></h1>
      <p className="method-lede">Esta web no usa cookies.</p>
      <p>
        Tampoco usa herramientas de analítica ni publicidad. Lo único que guarda en tu navegador, en su
        almacenamiento local, es si prefieres el tema claro u oscuro (porque tú lo eliges) y si ya has visto
        las indicaciones del test y del resultado, para no repetírtelas. No guarda nada de tus respuestas ni de tu
        resultado, no sale de tu dispositivo y puedes borrarlo desde los ajustes del navegador.
      </p>
      <p>Si esto cambia, lo explicaremos aquí y te pediremos permiso antes.</p>
    </InfoPage>
  )
}

export function LegalNotice() {
  return (
    <InfoPage path="/dist/aviso-legal/index.html">
      <p className="method-kicker">Información legal</p>
      <h1 data-fit="shrink"><span>Aviso legal</span></h1>
      <section>
        <h2>Titular</h2>
        <dl className="method-facts">
          <dt>Titular</dt><dd>{LEGAL.holder}</dd>
          <dt>NIF</dt><dd>{LEGAL.taxId}</dd>
          <dt>Domicilio</dt><dd>{LEGAL.address}</dd>
          <dt>Correo</dt><dd><Email /></dd>
        </dl>
      </section>
      <section>
        <h2>Qué es esta web</h2>
        <p>
          Vota Mejor es un proyecto independiente de información política. Su test compara tus respuestas con
          las posiciones de cada partido, según sus programas electorales y sus votaciones en el Congreso. El
          resultado es orientativo: no recomienda a quién votar. Cómo se calcula está explicado en la{' '}
          <a href="../metodologia/index.html">metodología</a>.
        </p>
      </section>
      <section>
        <h2>Enlaces a otras webs</h2>
        <p>
          Las fuentes enlazan a documentos de terceros, como los programas de los partidos o los datos abiertos
          del Congreso. Su contenido es responsabilidad de quien los publica.
        </p>
      </section>
    </InfoPage>
  )
}

export function Privacy() {
  return (
    <InfoPage path="/dist/privacidad/index.html">
      <p className="method-kicker">Información legal</p>
      <h1 data-fit="shrink"><span>Política de privacidad</span></h1>
      <p className="method-lede">
        Hoy no recogemos datos tuyos: tus respuestas se procesan en tu navegador y no se envían a ningún servidor.
      </p>
      <section>
        <h2>Responsable</h2>
        <p>{LEGAL.holder}, <Email />.</p>
      </section>
      <section>
        <h2>Qué datos tratamos</h2>
        <p>
          No hace falta registrarse. El test se calcula en tu dispositivo y tus respuestas no salen de él. No
          usamos cookies ni herramientas de analítica.
        </p>
        <p>
          Lo único que guardamos, y en tu propio navegador, es si prefieres el tema claro u oscuro y si ya has
          visto las indicaciones del test y del resultado. Nada de tus respuestas ni de tu resultado. Puedes borrarlo desde
          los ajustes del navegador.
        </p>
      </section>
      <section>
        <h2>El alojamiento</h2>
        <p>
          La web se sirve desde Amazon Web Services. Como cualquier servidor, recibe los datos técnicos de la
          conexión, como tu dirección IP, para enviarte las páginas y protegerlas de ataques.
        </p>
      </section>
      <section>
        <h2>Tus derechos</h2>
        <p>
          Puedes escribirnos a <Email /> para cualquier pregunta sobre tus datos. También puedes reclamar ante la{' '}
          <a href="https://www.aepd.es/">Agencia Española de Protección de Datos</a>.
        </p>
      </section>
      <section>
        <h2>Si esto cambia</h2>
        <p>
          Si algún día recogemos respuestas para elaborar estadísticas, lo explicaremos aquí y te lo preguntaremos
          antes de hacerlo.
        </p>
      </section>
    </InfoPage>
  )
}

// What the sources page lists, computed from the quiz files at build time (prerender.tsx).
export type SourceList = {
  programs: { party: string; color: string; title: string; url: string; host: string; citations: number }[]
  votes: { date: string; title: string; url: string }[]
}

const date = (iso: string) =>
  new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso))
const number = new Intl.NumberFormat('es')

export function Sources({ programs, votes }: SourceList) {
  return (
    <InfoPage path="/dist/fuentes/index.html">
      {/* As Metodología: the page's name small, the question it answers on one line. */}
      <p className="method-kicker">Fuentes</p>
      <h1 data-fit><span>¿En qué se basa el test?</span></h1>
      <p className="method-lede">
        Los documentos en los que se apoya cada test. Las listas salen de los propios datos del test: son
        exactamente los que usa.
      </p>
      <section>
        <h2>Programas electorales</h2>
        <p>
          Programas para las elecciones generales de 2023. Cada postura cita una página concreta de uno de estos
          documentos.
        </p>
        <ul className="method-sources">
          {programs.map((p) => (
            <li key={p.url}>
              <strong><i className="method-swatch" style={{ background: p.color }} aria-hidden="true" />{p.party}</strong>{' '}
              <a href={p.url}>{p.title}</a>{' '}
              <small>{p.host} · {number.format(p.citations)} citas</small>
            </li>
          ))}
        </ul>
      </section>
      {/* The votes, set apart: a band of the other colour, like Metodología's. */}
      <section className="method-band inverted">
        <h2>Votaciones del Congreso</h2>
        <p className="method-band-lede">
          {number.format(votes.length)} votaciones del Pleno del Congreso de los Diputados en la XV legislatura,
          {votes.length > 0 && <> de {date(votes.at(-1)!.date)} a {date(votes[0].date)},</>} tomadas de sus{' '}
          <a href="https://www.congreso.es/es/opendata/votaciones">datos abiertos</a>.
        </p>
        <details className="method-more">
          <summary>Ver las {number.format(votes.length)} votaciones<Arrow /></summary>
          {/* A search over the list, like the result's (filtered by main.tsx: the page is
              static, its script adds this). */}
          <div className="quiz-review-tools method-search">
            <label className="quiz-review-search">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
              <span className="sr-only">Buscar en las votaciones</span>
              <input type="search" data-filter="votes" placeholder="Buscar: vivienda, energía…" />
            </label>
            <p className="quiz-review-count" data-filter-count="votes" aria-live="polite">{number.format(votes.length)} votaciones</p>
          </div>
          <ol className="method-sources" data-filter-list="votes">
            {votes.map((v) => (
              <li key={v.url}><small>{date(v.date)}</small> <a href={v.url}>{v.title}</a></li>
            ))}
          </ol>
        </details>
        {/* The landing's party cubes rolling across the brand, to close, on the band's dark
            (paced by main.tsx). */}
        <RollingCubes />
      </section>
    </InfoPage>
  )
}
