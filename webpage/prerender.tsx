import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { App, type Page } from './App'
import type { TestStats } from './Methodology'
import type { SourceList } from './Pages'
import { SITE } from './site'

export function render(page: Page = 'landing') {
  return renderToString(<StrictMode><App page={page} /></StrictMode>)
}

export async function renderSketch() {
  const { SeoSketch } = await import('./SeoSketch')
  return renderToString(<SeoSketch />)
}

type Source = { type: string; title: string; url: string; date?: string }
// Each answer's evidence names its sources by id, in the file's `sources`.
type QuizFile = {
  parties: { id: string; name: string; shortName: string; color: string }[]
  questions: {
    topic: string
    answers: { evidence?: Record<string, { confidence: string; sources?: string[] }> }[]
  }[]
  sources: Record<string, Source>
}
const sourcesOf = (quiz: QuizFile, ids: string[] = []) => ids.flatMap((id) => (quiz.sources[id] ? [quiz.sources[id]] : []))

// The figures the methodology states, read from the released quiz file. Build time
// only: the landing's bundle never includes these files.
function stats(quiz: QuizFile): TestStats {
  const evidence = quiz.questions.flatMap((q) => q.answers.flatMap((a) => Object.values(a.evidence ?? {})))
  const dates = evidence.flatMap((e) => sourcesOf(quiz, e.sources).flatMap((s) => (s.date ? [s.date] : []))).sort()
  return {
    questions: quiz.questions.length,
    parties: quiz.parties.map((p) => ({ shortName: p.shortName, name: p.name, color: p.color })),
    documented: evidence.filter((e) => e.confidence === 'documented').length,
    estimated: evidence.filter((e) => e.confidence === 'estimated').length,
    topics: new Set(quiz.questions.map((q) => q.topic)).size,
    firstDate: dates[0],
    lastDate: dates.at(-1),
  }
}

// Every document the quiz files cite: each program once (its pages are one document), with
// how often it is cited, and each vote once, the latest first.
function sources(programas: QuizFile, votaciones: QuizFile): SourceList {
  const cited = (quiz: QuizFile) => quiz.questions.flatMap((q) => q.answers.flatMap((a) =>
    Object.entries(a.evidence ?? {}).flatMap(([party, e]) => sourcesOf(quiz, e.sources).map((source) => ({ party, source })))))
  const programs = new Map<string, SourceList['programs'][number]>()
  for (const { party, source } of cited(programas)) {
    if (source.type !== 'program') continue
    const url = source.url.replace(/#.*$/, '')
    const known = programs.get(url)
    if (known) { known.citations++; continue }
    programs.set(url, {
      party: programas.parties.find((p) => p.id === party)?.name ?? party,
      color: programas.parties.find((p) => p.id === party)?.color ?? 'currentColor',
      title: source.title.replace(/, p\. \d+(-\d+)?$/, ''),
      url, host: new URL(url).hostname.replace(/^www\./, ''), citations: 1,
    })
  }
  const votes = new Map<string, SourceList['votes'][number]>()
  for (const { source } of cited(votaciones)) {
    if (source.type === 'vote' && source.date) votes.set(source.url, { date: source.date, title: source.title, url: source.url })
  }
  return {
    programs: [...programs.values()].sort((a, b) => b.citations - a.citations),
    votes: [...votes.values()].sort((a, b) => b.date.localeCompare(a.date)),
  }
}

// The site's static pages: where each goes, its title and description, and its markup.
export async function renderPages() {
  const { Methodology } = await import('./Methodology')
  const { Contact, Cookies, LegalNotice, Privacy, Sources } = await import('./Pages')
  const votaciones = (await import('../public/data/quiz-votaciones.json')).default as unknown as QuizFile
  const programas = (await import('../public/data/quiz-programas.json')).default as unknown as QuizFile
  return [
    {
      dir: 'metodologia', title: 'Metodología', script: true, // the rolling cubes' pace (main.tsx)
      description: 'Cómo se eligen las preguntas, cómo se decide qué respuesta encaja con cada partido y cómo se calcula tu afinidad.',
      markup: renderToString(<Methodology votaciones={stats(votaciones)} programas={stats(programas)} />),
    },
    {
      dir: 'fuentes', title: 'Fuentes', script: true, // the title's fit and the rolling cubes (main.tsx)
      description: 'Los programas electorales y las votaciones del Congreso en los que se apoya cada test.',
      markup: renderToString(<Sources {...sources(programas, votaciones)} />),
    },
    { dir: 'contacto', script: true, title: 'Contacto', description: 'Cómo escribirnos.', markup: renderToString(<Contact />) },
    { dir: 'aviso-legal', script: true, title: 'Aviso legal', description: 'Titular del proyecto e información legal.', markup: renderToString(<LegalNotice />) },
    { dir: 'cookies', script: true, title: 'Política de cookies', description: 'Esta web no usa cookies.', markup: renderToString(<Cookies />) },
    { dir: 'privacidad', script: true, title: 'Política de privacidad', description: 'Qué datos tratamos: hoy, ninguno tuyo.', markup: renderToString(<Privacy />) },
  ]
}

// The topic pages: one per topic with questions, from the pipeline's release
// (public/data/elecciones.json and the current election's folder), the current election
// at /temas/<topic>/ and every election at /<election>/temas/<topic>/, whose canonical
// is the former while it is current. Plus the index, /temas/.
export async function renderTopicPages() {
  const { TopicIndex, TopicPage } = await import('./Topics')
  // Build time only (vite's SSR loader): the browser bundle never includes these files.
  const files = import.meta.glob(['../public/data/elecciones.json', '../public/data/*/temas.json', '../public/data/*/temas/*.json'], { eager: true, import: 'default' })
  const read = async <T,>(path: string): Promise<T> => {
    const file = files[`../public/data/${path}`]
    if (!file) throw new Error(`Missing public/data/${path}`)
    return file as T
  }
  const elections = await read<{ current: string, elections: { id: string }[] }>('elecciones.json')
  const pages = []
  for (const { id: election } of elections.elections) {
    const index = await read<import('./Topics').TopicIndexData>(`${election}/temas.json`)
    const current = election === elections.current
    for (const topic of index.topics.filter((item) => item.page)) {
      const data = await read<import('./Topics').TopicData>(`${election}/temas/${topic.id}.json`)
      const page = {
        // The site's bundle too: its «Comenzar test» keys open the test (main.tsx).
        script: true,
        title: `${data.topic.name}: qué han votado y qué proponen los partidos`,
        description: data.intro?.summary ?? data.topic.description,
        // Indexed where the data says so (enough questions, paginas.toml), only at the
        // current election's address; the archive copy points to it.
        indexable: data.indexable && current,
        canonical: `${SITE}/temas/${topic.id}/`,
        markup: renderToString(<TopicPage data={data} index={index} />),
      }
      if (current) pages.push({ ...page, dir: `temas/${topic.id}` })
      pages.push({ ...page, dir: `${election}/temas/${topic.id}`, indexable: false })
    }
    if (current) {
      pages.push({
        dir: 'temas', title: 'Temas', description: 'Qué ha votado y qué propone cada partido, tema a tema, con sus fuentes.',
        indexable: true, canonical: `${SITE}/temas/`, markup: renderToString(<TopicIndex index={index} />),
      })
    }
  }
  return pages
}

