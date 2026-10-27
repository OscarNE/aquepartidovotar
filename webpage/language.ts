// The site's languages: Spanish, and the co-official ones, each named in itself. Only the
// choice for now (the selector in the menu): the texts are still all in Spanish. Choosing
// another keeps it (localStorage) and says, in that language, that its translation is on
// its way; once the texts come, they hang off this same choice.

export const LANGUAGES = [
  { code: 'es', name: 'Castellano', soon: '' },
  { code: 'ca', name: 'Català', soon: 'La traducció al català arribarà aviat.' },
  { code: 'eu', name: 'Euskara', soon: 'Euskarazko itzulpena laster iritsiko da.' },
  { code: 'gl', name: 'Galego', soon: 'A tradución ao galego chegará pronto.' },
] as const

export type LanguageCode = (typeof LANGUAGES)[number]['code']

const KEY = 'language'

export function storedLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'es'
  const value = localStorage.getItem(KEY)
  return LANGUAGES.some((language) => language.code === value) ? (value as LanguageCode) : 'es'
}

export function storeLanguage(code: LanguageCode) {
  localStorage.setItem(KEY, code)
}
