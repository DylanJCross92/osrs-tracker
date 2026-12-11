// Which years in review Discover puts forward. Pure, so the choosing can be tested without a database.

const CANDIDATES = 5

// One card for each way of having a big year. `score` ranks, `figure` is what the card says in large type.
const KINDS = [
  { key: 'xp', label: 'Biggest year', unit: 'XP gained', score: (w) => w.totalXp, figure: (w) => w.totalXp },
  { key: 'nines', label: 'Most new 99s', unit: 'new 99s', score: (w) => w.ninetyNines.length, figure: (w) => w.ninetyNines.length },
  { key: 'levels', label: 'Most levels', unit: 'levels gained', score: (w) => w.levelsGained, figure: (w) => w.levelsGained },
  { key: 'streak', label: 'Longest streak', unit: 'days in a row', score: (w) => (w.daily ? w.streak.days : 0), figure: (w) => w.streak.days },
]

const ninetyNinesGained = (before, after) =>
  Object.entries(after || {}).filter(([skill, s]) => skill !== 'Overall' && s.level >= 99 && (before?.[skill]?.level ?? 1) < 99).length

/**
 * The players worth working a whole year out for: the best few of each kind, from the first and last reading of their year (and the longest
 * streaks, counted by the database). rows: [{ id, baseXp, baseLevel, baseSkills, xp, level, skills }]; streakIds: best first.
 */
export function candidateIds(rows, streakIds = []) {
  const figures = rows
    .map((r) => ({ id: r.id, xp: r.xp - r.baseXp, levels: r.level - r.baseLevel, nines: ninetyNinesGained(r.baseSkills, r.skills) }))
    .filter((f) => f.xp > 0)
  const best = (key) => [...figures].sort((a, b) => b[key] - a[key] || b.xp - a.xp).slice(0, CANDIDATES).map((f) => f.id)
  return [...new Set([...best('xp'), ...best('nines'), ...best('levels'), ...streakIds.slice(0, CANDIDATES)])]
}

/** The cards, from the years in review of the candidates. A different player on each, so there is more than one way to be picked. */
export function pickHighlights(years) {
  const taken = new Set()
  const cards = []
  for (const kind of KINDS) {
    let top = null
    for (const w of years) if (!taken.has(w.username) && kind.score(w) > (top ? kind.score(top) : 0)) top = w
    if (!top) continue
    taken.add(top.username)
    cards.push({
      key: kind.key,
      label: kind.label,
      unit: kind.unit,
      value: kind.figure(top),
      username: top.username,
      displayName: top.displayName,
      topSkill: top.skills[0]?.skill ?? null,
      months: top.months.map((m) => m.xp),
    })
  }
  return cards
}
