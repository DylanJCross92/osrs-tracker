const norm = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '')

/** Two RuneScape names are the same player: case, spaces, hyphens and underscores do not matter. */
export const sameName = (a, b) => !!a && !!b && norm(a) === norm(b)
export const normName = norm
