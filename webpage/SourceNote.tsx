import { Arrow } from './Arrow'

// A source as the pipeline releases it (public/data/README.md, "Optional evidence").
export type Source = {
  type: string, title: string, url: string, date?: string
  meaning?: string, quote?: string, quoteUrl?: string, votes?: Record<string, 'yes' | 'no' | 'abstain'>
}

const VOTE = { yes: 'votó sí', no: 'votó no', abstain: 'se abstuvo' } as const
export const longDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

// One source, as the reader needs it: what it is, the literal text when there is one,
// and the way to the original. `party`: whose vote to tell, for a vote. The topic pages
// and the result's review of the answers (ResultReview.tsx) share it.
export function SourceNote({ source, party }: { source: Source, party: string }) {
  const vote = source.type === 'vote' ? source.votes?.[party] : undefined
  return (
    <li>
      <small>{source.type === 'vote' ? `Votación del Congreso${source.date ? `, ${longDate(source.date)}` : ''}` : source.title}</small>
      {source.type === 'vote' && <strong>{source.title}</strong>}
      {source.meaning && <span>{source.meaning}{vote && <b> Este partido {VOTE[vote]}.</b>}</span>}
      {source.quote && <blockquote>«{source.quote}»</blockquote>}
      <a href={source.quoteUrl ?? source.url} target="_blank" rel="noopener noreferrer">Ver el original<Arrow /></a>
    </li>
  )
}
