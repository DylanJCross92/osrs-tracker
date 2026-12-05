// Campfires: every skill that players have trained today (the 6 AM to 6 AM game day) has a fire, and the more XP it has had, the bigger it is.
// Pure rules, so they are easy to test; services/campfires.service.js reads the players and keeps the warms and phrases.

// The sizes a fire grows through. Set from the real daily totals in December 2026, when a whole day put about 1.5M XP on the quietest skill and
// 15M to 28M on the busiest ones.
export const STAGES = [
  { key: 'ember', label: 'Ember', from: 0 },
  { key: 'campfire', label: 'Campfire', from: 2_000_000 },
  { key: 'bonfire', label: 'Bonfire', from: 10_000_000 },
]

// The campfire wins it takes to unlock the Eternal flame profile theme.
export const ETERNAL_WINS = 10

// The only things that can be said at a fire. No free text, so there is nothing to moderate.
export const PHRASES = [
  { key: 'gains', text: 'Nice gains' },
  { key: 'burning', text: 'Keep it burning' },
  { key: 'gz', text: 'Gz on the level' },
  { key: 'tomorrow', text: 'Back tomorrow' },
]
export const phraseText = (key) => PHRASES.find((p) => p.key === key)?.text || null

/** { key, label, from, next, toGo, pct } for a fire holding `xp`: `next` is the following size (null at the top), `pct` how far to it (0 to 100). */
export function stageOf(xp) {
  const at = STAGES.findLastIndex((s) => xp >= s.from)
  const stage = STAGES[Math.max(at, 0)]
  const next = STAGES[Math.max(at, 0) + 1] || null
  return {
    key: stage.key,
    label: stage.label,
    from: stage.from,
    next: next ? { key: next.key, label: next.label, at: next.from } : null,
    toGo: next ? next.from - xp : 0,
    pct: next ? Math.min(100, Math.max(0, Math.floor(((xp - stage.from) / (next.from - stage.from)) * 100))) : 100,
  }
}

/**
 * The fires from the players who have a snapshot today. rows: [{ id, username, displayName, badge, claimed, skills, baseSkills }] where
 * `baseSkills` is the player's state when the day began (the same rule as every "today" figure on the site). `names` are the skills there are.
 * Returns { players, fires }: how many players are at any fire, and the lit fires (biggest first), each { skill, xp, campers } with the
 * campers by XP, biggest first.
 */
export function buildFires(rows, names) {
  const bySkill = new Map(names.map((skill) => [skill, []]))
  const seen = new Set()
  for (const r of rows) {
    for (const skill of names) {
      const now = r.skills?.[skill]
      if (!now) continue
      const was = r.baseSkills?.[skill]
      const gain = now.xp - (was?.xp ?? now.xp)
      if (!(gain > 0)) continue
      seen.add(r.id)
      bySkill.get(skill).push({
        id: r.id,
        username: r.username,
        displayName: r.displayName,
        badge: r.badge || null,
        claimed: Boolean(r.claimed),
        gain,
        level: now.level,
        // Above `level` only when a level was gained today.
        startLevel: was?.level ?? now.level,
      })
    }
  }
  const fires = [...bySkill]
    .filter(([, campers]) => campers.length)
    .map(([skill, campers]) => ({
      skill,
      xp: campers.reduce((sum, c) => sum + c.gain, 0),
      campers: campers.sort((a, b) => b.gain - a.gain || a.displayName.localeCompare(b.displayName)),
    }))
    .sort((a, b) => b.xp - a.xp || a.skill.localeCompare(b.skill))
  return { players: seen.size, fires }
}

/** The XP that arrived between two readings of the same day's fires, the biggest first: [{ skill, username, displayName, gain }]. */
export function gainsBetween(before, after) {
  const had = new Map()
  for (const f of before) for (const c of f.campers) had.set(`${c.id}|${f.skill}`, c.gain)
  const out = []
  for (const f of after) {
    for (const c of f.campers) {
      const gain = c.gain - (had.get(`${c.id}|${f.skill}`) || 0)
      if (gain > 0) out.push({ skill: f.skill, username: c.username, displayName: c.displayName, gain })
    }
  }
  return out.sort((a, b) => b.gain - a.gain)
}

const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase()

/** The campers of a fire as the page shows them: the first `max`, and `you` (with their place) for the viewer's own player wherever they are. */
export function campersFor(campers, me, max = 100) {
  const placed = (c, i) => ({ ...c, place: i + 1 })
  const at = me ? campers.findIndex((c) => same(c.username, me)) : -1
  return { campers: campers.slice(0, max).map(placed), you: at < 0 ? null : placed(campers[at], at) }
}

/** { skill: XP gained today } for one player, from the lit fires. */
export function fireGains(fires, me) {
  const out = {}
  if (!me) return out
  for (const f of fires) {
    const c = f.campers.find((x) => same(x.username, me))
    if (c) out[f.skill] = c.gain
  }
  return out
}
