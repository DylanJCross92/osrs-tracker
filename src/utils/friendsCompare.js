// The rows of the friends comparison table. Pure; the page is views/FriendsCompareView.vue. The first person is always you.

/** What a person scores on one row: the skill's level, its XP, or the XP gained in it over the last 7 days. `Overall` is the whole account. */
export function scoreOf(person, skill, mode) {
  if (skill === 'Overall') return mode === 'level' ? person.overallLevel || 0 : mode === 'xp' ? person.overallXp || 0 : person.weekGain || 0
  const s = person.skills?.[skill]
  if (!s) return 0
  return mode === 'level' ? s.level || 0 : mode === 'xp' ? s.xp || 0 : s.week || 0
}

// The cells of a row from each person's figure, in their order. See compareRows.
function cellsOf(values, missing = () => false) {
  const top = Math.max(...values, 0)
  const everyoneLevel = values.every((v) => v === top)
  const mine = values[0]
  return values.map((value, i) => ({
    value,
    best: top > 0 && value === top && !everyoneLevel,
    missing: missing(i),
    share: top > 0 ? value / top : 0,
    vs: i === 0 ? null : mine > value ? 'ahead' : mine < value ? 'behind' : 'tied',
    diff: Math.abs(mine - value),
  }))
}

/**
 * One row for each skill: { name, cells: [{ value, best, missing, share, vs, diff }] } with a cell for each person, in their order.
 * `best` is marked when there is something to lead: the highest figure, shared by everyone who has it, but not when everyone in the row is level
 * (a row of 99s has no leader) and never a zero. `share` is how far the figure is toward the row's highest (0 to 1), for a bar. For each friend,
 * `vs` says how YOU stand against them: 'ahead', 'behind' or 'tied' (two with nothing are tied), and `diff` by how much.
 */
export function compareRows(people, mode, skills) {
  return skills.map((name) => ({
    name,
    cells: cellsOf(
      people.map((p) => scoreOf(p, name, mode)),
      (i) => name !== 'Overall' && !people[i].skills?.[name],
    ),
  }))
}

/**
 * Three things worth knowing, each { skill, friend: index in people, diff } or null: the skill you are closest to overtaking a friend in, the one you
 * trail furthest in, and the one you lead by the most. Measured against the best of your friends in each skill, as a share of the figure, so a few
 * levels and a few million XP are comparable. Overall is left out, and so are skills nobody has anything in.
 */
export function insights(rows) {
  const behind = []
  const ahead = []
  for (const r of rows) {
    if (r.name === 'Overall') continue
    const mine = r.cells[0].value
    let best = 0
    let who = 0
    r.cells.slice(1).forEach((c, k) => {
      if (c.value > best) (best = c.value), (who = k + 1)
    })
    if (best > mine) behind.push({ skill: r.name, friend: who, diff: best - mine, share: (best - mine) / best })
    else if (mine > best && mine > 0) ahead.push({ skill: r.name, friend: who, diff: mine - best, share: (mine - best) / mine })
  }
  const pick = (list, sign) => list.reduce((a, b) => (!a || (b.share - a.share) * sign > 0 ? b : a), null)
  return { closest: pick(behind, -1), furthest: pick(behind, 1), strongest: pick(ahead, 1) }
}
