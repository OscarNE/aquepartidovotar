// PENDIENTE: datos de prueba («example», «????», «11111»), para no olvidar que hacen
// falta. Sustituir por los reales antes de publicar: mientras quede alguno, el prerender
// lo avisa en cada build (PLACEHOLDER).
export const LEGAL = {
  // Who leads the project and answers for it (aviso legal, privacidad).
  holder: 'Nombre Example Example',
  taxId: '11111111?',
  address: 'Calle Example 1, 11111 ????',
  email: 'contacto@example.com',
}

// Where people write for help, shown in the footer. Real.
export const SUPPORT = { email: 'soporte.votamejor@gmail.com' }

// A coffee for the project (Ko-fi): in the footer's Contacto, the menu and at the end of
// the review. PENDIENTE: the account is not made yet; this is the name meant for it.
export const KOFI = { url: 'https://ko-fi.com/votamejor' }

// Who did the visual design, commissioned: credited in the footer, not the holder. Real.
export const DESIGNER = {
  name: 'Claudia Rodríguez Mayán',
  alias: 'Cayi',
  email: 'claudia.rmayan@gmail.com',
  linkedin: 'https://www.linkedin.com/in/cayi',
  github: 'https://github.com/ElCayi',
}

export const PLACEHOLDER = /example|\?{4}|1{5}/i
