// How the result speaks, shared by the result (Quiz.tsx, ResultReview.tsx), its card
// (ShareResult.tsx) and the methodology, so all of them say the same.

// A party's affinity, −100 to +100 (calculateResults in Quiz.tsx), with its sign: the
// minus a real one, as the type has it. null: no answer of yours says anything of it.
export const signedScore = (score: number | null) =>
  score === null ? '—' : score > 0 ? `+${score}` : score < 0 ? `−${-score}` : '0'

// What an answer's effect on a party (−2 to +2, the pipeline's) means, in words: the
// visitor sees these, never the numbers, which mean nothing to them.
export const EFFECT_WORDS: Record<number, string> = {
  2: 'Coincide',
  1: 'Coincide en parte',
  0: 'Neutra',
  [-1]: 'Se aleja',
  [-2]: 'Contraria',
}
