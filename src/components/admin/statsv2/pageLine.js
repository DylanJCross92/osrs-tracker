// The one line under a page's name is made of text and numbers; each number is coloured by whether it is good news (green), bad news (red) or has no
// verdict (gold). Pure helpers: a line is an array of strings and { t, tone } numbers.

/** A number in the line: tone is 'good', 'bad' or '' (gold). */
export const num = (text, tone = '') => ({ t: String(text), tone })

/** Good when it is above zero, bad when it is nothing at all. */
export const positive = (n) => (n > 0 ? 'good' : 'bad')

/** Good when it grew against the stretch before, bad when it shrank, no verdict when it is the same or there is nothing to compare with. */
export const against = (now, before) => (!before ? '' : now > before ? 'good' : now < before ? 'bad' : '')

/** Bad when there is any, no verdict when there is none. */
export const problem = (n) => (n > 0 ? 'bad' : '')

/** The words of a line without the colours. */
export const lineText = (line) => (Array.isArray(line) ? line.map((p) => (typeof p === 'string' ? p : p.t)).join('') : line)
