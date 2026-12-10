import { pool } from '../db.js'
import { listPlayers } from './players.service.js'
import { getPlayerRecords } from './records.service.js'
import { achievementDefinitions } from './milestones.service.js'
import { addNotification, ownerOfPlayer } from './inbox.service.js'
import { followedIds } from './follows.service.js'
import { ACTIVITY_DAYS, ACTIVITY_MAX, activityDays, bossDays, buildActivity, refKey } from '../utils/followActivity.js'
import { localDay } from '../utils/dates.js'
import { keptMap } from '../utils/keptMap.js'

const TITLES = new Map(achievementDefinitions().map((d) => [`${d.type}|${d.skill}|${d.value}`, d.title]))

// A biggest day means reading a player's whole history, so only the busiest few are looked at, and the answer is kept a while.
const BEST_DAY_PLAYERS = 25
const bestDayOf = keptMap(10 * 60_000, async (player) => {
  const { records } = await getPlayerRecords(player)
  const r = records.find((x) => x.key === 'best-day' && x.fresh)
  return r ? { day: r.end, xp: r.value, skill: r.detail?.skill || null } : null
})

/** Everything that happened to these players lately, newest first, without the Gz counts. */
async function activityFor(ids) {
  if (!ids.length) return []
  const players = await listPlayers({ ids })
  const today = localDay(new Date())
  // A day more than the list shows: game days start at 6 AM, and anything older is dropped when it is built.
  const span = ACTIVITY_DAYS + 1

  const [milestones, goals, activity] = await Promise.all([
    pool.query(
      `SELECT player_id, milestone_type, skill, value, occurred_at FROM player_milestones
       WHERE player_id = ANY($1::int[]) AND occurred_at IS NOT NULL AND occurred_at > now() - make_interval(days => $2)`,
      [ids, span],
    ),
    pool.query(
      `SELECT player_id, id, skill, target_type, target_value, reached_at FROM profile_goals
       WHERE player_id = ANY($1::int[]) AND reached_at > now() - make_interval(days => $2)`,
      [ids, span],
    ),
    // The change log inside the window, plus each player's last reading before it to measure the first change from.
    pool.query(
      `SELECT player_id, captured_at, activities FROM activity_snapshots
         WHERE player_id = ANY($1::int[]) AND captured_at > now() - make_interval(days => $2)
       UNION ALL
       SELECT b.player_id, b.captured_at, b.activities FROM unnest($1::int[]) AS i(id)
         CROSS JOIN LATERAL (
           SELECT player_id, captured_at, activities FROM activity_snapshots
           WHERE player_id = i.id AND captured_at <= now() - make_interval(days => $2)
           ORDER BY captured_at DESC LIMIT 1
         ) b
       ORDER BY player_id, captured_at`,
      [ids, span],
    ),
  ])

  const busiest = players
    .filter((p) => p.gains?.week?.xp > 0)
    .sort((a, b) => b.gains.week.xp - a.gains.week.xp)
    .slice(0, BEST_DAY_PLAYERS)
  const bestDays = []
  for (const p of busiest) {
    const best = await bestDayOf(p.id, p)
    if (best) bestDays.push({ playerId: p.id, ...best })
  }

  return buildActivity({
    players,
    today,
    milestones: milestones.rows.flatMap((m) => {
      const title = TITLES.get(`${m.milestone_type}|${m.skill}|${Number(m.value)}`)
      return title ? [{ playerId: m.player_id, type: m.milestone_type, skill: m.skill, value: Number(m.value), title, at: m.occurred_at }] : []
    }),
    goals: goals.rows.map((g) => ({ playerId: g.player_id, id: g.id, skill: g.skill, targetType: g.target_type, target: Number(g.target_value), at: g.reached_at })),
    bosses: bossDays(activity.rows.map((r) => ({ playerId: r.player_id, capturedAt: r.captured_at, activities: r.activities })), activityDays(today)),
    bestDays,
  })
}

/** The Gz count on each of these items, and whether this visitor has already said it. */
async function withCheers(items, visitor) {
  if (!items.length) return []
  const ids = [...new Set(items.map((i) => i.playerId))]
  const { rows } = await pool.query(
    `SELECT player_id, milestone_type, skill, value, COUNT(*)::int AS n, bool_or(visitor_hash = $2) AS mine
     FROM milestone_cheers WHERE player_id = ANY($1::int[]) GROUP BY player_id, milestone_type, skill, value`,
    [ids, visitor || ''],
  )
  const counts = new Map(rows.map((r) => [`${r.player_id}|${refKey({ type: r.milestone_type, skill: r.skill, value: Number(r.value) })}`, r]))
  return items.map(({ playerId, praise, ...item }) => {
    const c = counts.get(`${playerId}|${refKey(item.ref)}`)
    return { ...item, cheers: c?.n || 0, cheered: !!c?.mine }
  })
}

/** { today, items } for a list of followed names. Public data only, so it works for follows kept in a browser too. */
export async function getFollowingActivity(rawNames, visitor) {
  const items = await activityFor(await followedIds(rawNames))
  return { today: localDay(new Date()), items: await withCheers(items.slice(0, ACTIVITY_MAX), visitor) }
}

/**
 * Says Gz to one line of the list. Returns the new count, or null if there is no such line (any more). One per visitor per line, and the owner of a
 * claimed profile is told the first time.
 */
export async function addActivityCheer(playerId, ref, visitor, cheerer = null) {
  const item = (await activityFor([playerId])).find((i) => refKey(i.ref) === refKey(ref))
  if (!item) return null
  const values = [playerId, item.ref.type, item.ref.skill, item.ref.value]
  const { rowCount: isNew } = await pool.query(
    `INSERT INTO milestone_cheers (player_id, milestone_type, skill, value, visitor_hash) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
    [...values, visitor],
  )
  if (isNew) notifyGz(item, visitor, cheerer)
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM milestone_cheers WHERE player_id = $1 AND milestone_type = $2 AND skill = $3 AND value = $4', values)
  return rows[0].n
}

/** The same wording and privacy as a congratulation on a profile: named only by a profile of their own, otherwise "Someone". Never throws. */
async function notifyGz(item, visitor, cheerer) {
  try {
    const ownerId = await ownerOfPlayer(item.playerId)
    if (!ownerId || ownerId === cheerer?.id) return
    const { rows: mine } = cheerer
      ? await pool.query(
          `SELECT p.username, p.display_name FROM profile_claims c JOIN players p ON p.id = c.player_id WHERE c.user_id = $1 AND c.status = 'verified' ORDER BY c.decided_at ASC LIMIT 1`,
          [cheerer.id],
        )
      : { rows: [] }
    await addNotification(ownerId, {
      type: 'cheer',
      text: `${mine[0]?.display_name || 'Someone'} said gz on ${item.praise}`,
      link: `/player/${encodeURIComponent(item.username)}`,
      dedupeKey: `cheer:${item.playerId}:${item.ref.type}:${item.ref.skill}:${item.ref.value}:${cheerer?.id ? `u${cheerer.id}` : visitor}`,
      subject: mine[0]?.username || null,
    })
  } catch (err) {
    console.error('[following] could not notify the owner of a gz:', err.message)
  }
}
