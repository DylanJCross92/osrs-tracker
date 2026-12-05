// The numbers about profile themes for the owner's statistics: who is wearing one, and how many people have tried them. Pure, so it is easy to test.

/** The events that make up the way from opening the themes to wearing one. */
export const THEME_EVENTS = ['theme_try_open', 'profile_theme_open', 'theme_try', 'theme_try_claim', 'claim_started', 'profile_theme']

const STEPS = [
  { key: 'opened', label: 'Opened the themes', test: (e) => e.name === 'theme_try_open' || e.name === 'profile_theme_open' },
  { key: 'tried', label: 'Tried one on', test: (e) => e.name === 'theme_try' },
  { key: 'asked', label: 'Pressed claim from a try-on', test: (e) => e.name === 'theme_try_claim' },
  { key: 'claimed', label: 'Started a claim from a try-on', test: (e) => e.name === 'claim_started' && e.from === 'theme_try' },
  { key: 'saved', label: 'Saved a theme', test: (e) => e.name === 'profile_theme' && e.theme !== 'classic' },
]

const peopleIn = (events) => new Set(events.map((e) => e.person)).size

/** How many different people tried each theme, most first: [{ theme, n }]. */
function byTheme(events) {
  const seen = new Map()
  for (const e of events) if (e.theme) seen.set(e.theme, (seen.get(e.theme) || new Set()).add(e.person))
  return [...seen].map(([theme, people]) => ({ theme, n: people.size })).sort((a, b) => b.n - a.n || a.theme.localeCompare(b.theme))
}

/**
 * wearing: [{ username, displayName, theme }], claimed: how many players are claimed, events: [{ name, person, theme, mode, from }]
 * (person null for a browser that cannot be followed: it cannot be counted as a person, so it is left out).
 */
export function summarizeThemes({ wearing, claimed, events }) {
  const known = events.filter((e) => e.person)
  const tries = known.filter((e) => e.name === 'theme_try')
  const worn = new Map()
  for (const w of wearing) worn.set(w.theme, (worn.get(w.theme) || 0) + 1)
  return {
    wearing: wearing.length,
    claimed,
    players: wearing,
    worn: [...worn].map(([theme, n]) => ({ theme, n })).sort((a, b) => b.n - a.n || a.theme.localeCompare(b.theme)),
    tried: { people: peopleIn(tries), visitors: peopleIn(tries.filter((e) => e.mode === 'try')), owners: peopleIn(tries.filter((e) => e.mode === 'owner')) },
    steps: STEPS.map((s) => ({ key: s.key, label: s.label, people: peopleIn(known.filter(s.test)) })),
    triedThemes: byTheme(tries),
  }
}
