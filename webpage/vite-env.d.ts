/// <reference types="vite/client" />

// vite.config.js: each test's lengths, metadata.test.levels of its quiz file.
declare module 'virtual:quiz-levels' {
  const levels: Record<'programas' | 'votaciones', number[]>
  export default levels
}
