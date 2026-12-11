// The live activity feed shows one line per player per update. Everything a player's saved stats changed by in one update (several level-ups, a 99,
// the XP gained, a milestone) shares one time, so it comes together as one line; what they do later, in a later update, is a line of its own.

/**
 * events: the feed's events, newest first ({ id, kind: 'levelup' | 'max' | 'gain' | 'milestone', playerId, username, displayName, at, skill, from, to, xp, days, title, cheer }).
 * Returns the lines in the same order, each: { key, playerId, username, displayName, at, events, single (the event when the line has just one),
 * levels (level-ups and 99s, the biggest jump first), maxes, gain, milestones, totalLevels, kind (the one that gives the line its look), days, cheer }.
 */
export function groupActivity(events) {
  const lines = new Map()
  for (const e of events || []) {
    const when = new Date(e.at).getTime()
    const key = `${e.playerId ?? e.username}:${Number.isFinite(when) ? when : e.at}`
    let line = lines.get(key)
    if (!line) {
      line = { key, playerId: e.playerId, username: e.username, displayName: e.displayName, at: e.at, events: [] }
      lines.set(key, line)
    }
    line.events.push(e)
  }
  return [...lines.values()].map((line) => {
    const levels = line.events.filter((e) => e.kind === 'levelup' || e.kind === 'max').sort((a, b) => b.to - b.from - (a.to - a.from) || b.to - a.to)
    const maxes = levels.filter((e) => e.kind === 'max')
    const milestones = line.events.filter((e) => e.kind === 'milestone')
    const gain = line.events.find((e) => e.kind === 'gain') || null
    return {
      ...line,
      single: line.events.length === 1 ? line.events[0] : null,
      levels,
      maxes,
      gain,
      milestones,
      totalLevels: levels.reduce((sum, e) => sum + (e.to - e.from), 0),
      kind: maxes.length ? 'max' : levels.length ? 'levelup' : milestones.length ? 'milestone' : 'gain',
      days: line.events.find((e) => e.days)?.days || null,
      cheer: (maxes[0] || line.events.find((e) => e.cheer)) ?? null,
    }
  })
}

// The words for the levels in a grouped line: "Magic level 45" for one, "5 new levels in 3 skills" for several, "level 99 Magic" for a single 99.
export function levelsText(g) {
  if (g.levels.length === 1) return g.maxes.length ? `level 99 ${g.levels[0].skill}` : `${g.levels[0].skill} level ${g.levels[0].to}`
  if (g.maxes.length === g.levels.length) return `level 99 in ${g.maxes.length} skills`
  const plural = `${g.totalLevels} new levels in ${g.levels.length} skills`
  // A 99 among the others is worth saying
  return g.maxes.length ? `${plural}, including level 99 ${g.maxes[0].skill}${g.maxes.length > 1 ? ` and ${g.maxes.length - 1} more` : ''}` : plural
}
