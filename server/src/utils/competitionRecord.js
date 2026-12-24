// A player's lifetime record in competitions, worked out from the frozen results of every competition they finished: wins, podium
// finishes, how many they took part in, their best place, a winning streak and the XP they gained while competing, plus the badges
// those earn. Pure, so it is tested without a database; nothing here is stored, so a badge is always something really won.
import { metricLabel } from './competitions.js'

/** A race needs at least this many players who gained something to count: winning a race against nobody means nothing. */
export const MIN_FIELD = 2
/** How many competitions someone has taken part in, as steps. */
export const PLAYED_TIERS = [1, 5, 10, 25, 50]
/** How many wins in a row, as steps. */
export const STREAK_TIERS = [2, 3, 5, 10]

const RECENT = 6

/**
 * `rows`: every finished competition the player was in, [{ id, title, metric, skill, ends_at, results, official, clan_name }] (any
 * order). `playerId` is their id on the site. Returns { played, wins, runnerUps, podiums, weeklyWins, best, totalXp, streak,
 * skillWins, recent, achievements }.
 */
export function competitionRecord(rows, playerId) {
  const entries = []
  for (const row of rows || []) {
    const results = Array.isArray(row.results) ? row.results : []
    const field = results.filter((r) => !r.pending).length
    const mine = results.find((r) => r.playerId === playerId && !r.pending)
    if (!mine || field < MIN_FIELD) continue
    const placed = mine.gain > 0
    entries.push({
      id: row.id,
      title: row.title,
      label: metricLabel(row),
      skill: row.metric === 'overall_xp' ? 'Overall' : row.skill,
      // Only XP races count towards the XP total and the skill champion badges; a boss or clue race counts as a competition played and won.
      xp: row.metric !== 'activity',
      official: Boolean(row.official),
      clanName: row.clan_name || '',
      endsAt: row.ends_at,
      rank: mine.rank,
      of: field,
      gain: mine.gain,
      win: placed && mine.rank === 1,
      runnerUp: placed && mine.rank === 2,
      podium: placed && mine.rank <= 3,
    })
  }
  entries.sort((a, b) => new Date(a.endsAt) - new Date(b.endsAt) || a.id - b.id)

  let streak = 0
  let longest = 0
  for (const e of entries) {
    streak = e.win ? streak + 1 : 0
    longest = Math.max(longest, streak)
  }
  const wins = entries.filter((e) => e.win)
  const placedEntries = entries.filter((e) => e.gain > 0)
  const best = placedEntries.length ? [...placedEntries].sort((a, b) => a.rank - b.rank || b.of - a.of || new Date(b.endsAt) - new Date(a.endsAt))[0] : null

  const skillCounts = new Map()
  for (const w of wins.filter((e) => !e.official && e.xp)) skillCounts.set(w.skill, (skillCounts.get(w.skill) || 0) + 1)
  const skillWins = [...skillCounts.entries()].map(([skill, count]) => ({ skill, count })).sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))

  const record = {
    played: entries.length,
    wins: wins.length,
    runnerUps: entries.filter((e) => e.runnerUp).length,
    podiums: entries.filter((e) => e.podium).length,
    weeklyWins: wins.filter((e) => e.official).length,
    best: best && { rank: best.rank, of: best.of, id: best.id, title: best.title },
    totalXp: entries.filter((e) => e.xp).reduce((n, e) => n + e.gain, 0),
    streak: { current: streak, longest },
    skillWins,
    recent: [...entries].reverse().slice(0, RECENT).map(({ id, title, label, xp, clanName, endsAt, rank, of, gain, win }) => ({ id, title, label, xp, clanName, endsAt, rank, of, gain, win })),
  }
  return { ...record, achievements: competitionAchievements(record) }
}

const highest = (tiers, n) => tiers.filter((t) => t <= n).pop() || 0
const next = (tiers, n) => tiers.find((t) => t > n) || null

/** The badges a record earns, earned ones and the ones still to win. Each: { key, kind, title, description, earned, count, skill?, next? }. */
export function competitionAchievements(r) {
  const out = [
    { key: 'weekly_champion', kind: 'trophy', title: 'Weekly Champion', description: 'Win a TickGains weekly race', earned: r.weeklyWins > 0, count: r.weeklyWins },
    { key: 'runner_up', kind: 'medal', title: 'Runner-up', description: 'Finish second in a competition', earned: r.runnerUps > 0, count: r.runnerUps },
    { key: 'top3', kind: 'ribbon', title: 'Top 3 Finish', description: 'Finish in the top three of a competition', earned: r.podiums > 0, count: r.podiums },
  ]
  if (r.skillWins.length) {
    for (const s of r.skillWins) out.push({ key: `champion:${s.skill}`, kind: 'skill', skill: s.skill, title: `${s.skill} Champion`, description: `Win a ${s.skill === 'Overall' ? 'overall XP' : `${s.skill} XP`} competition`, earned: true, count: s.count })
  } else {
    out.push({ key: 'champion', kind: 'skill', skill: '', title: 'Skill Champion', description: 'Win a skill XP competition in a clan', earned: false, count: 0 })
  }
  const played = highest(PLAYED_TIERS, r.played)
  out.push({ key: 'played', kind: 'shield', title: `${played || PLAYED_TIERS[0]} ${(played || PLAYED_TIERS[0]) === 1 ? 'Competition' : 'Competitions'}`, description: `Take part in ${played || PLAYED_TIERS[0]} ${(played || PLAYED_TIERS[0]) === 1 ? 'competition' : 'competitions'}`, earned: played > 0, count: r.played, next: next(PLAYED_TIERS, r.played) })
  const run = highest(STREAK_TIERS, r.streak.longest)
  const shown = run || STREAK_TIERS[0]
  out.push({ key: 'streak', kind: 'flame', title: run ? `${run} Win Streak` : 'Winning Streak', description: `Win ${shown} competitions in a row`, earned: run > 0, count: r.streak.longest, next: next(STREAK_TIERS, r.streak.longest) })
  return out
}
