// The one line under a page's name is made of text and numbers. A number is green only when it is growth (up on the stretch before); every other
// number that is the focus of the line is gold. Pure helpers: a line is an array of strings and { t, tone } numbers.

/** A number in the line: tone is 'good' (green, growth) or '' (gold). */
export const num = (text, tone = '') => ({ t: String(text), tone })

/** Green when it grew against the stretch before; gold when it is the same, lower or there is nothing to compare with. */
export const against = (now, before) => (before && now > before ? 'good' : '')

/** The words of a line without the colours. */
export const lineText = (line) => (Array.isArray(line) ? line.map((p) => (typeof p === 'string' ? p : p.t)).join('') : line)
