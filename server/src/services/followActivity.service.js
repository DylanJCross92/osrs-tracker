import { pool } from '../db.js'
import { listPlayers } from './players.service.js'
import { recentBestDays } from './bestDays.service.js'
import { achievementDefinitions, recordCheer } from './milestones.service.js'
import { addNotification, ownerOfPlayer } from './inbox.service.js'
import { followedIds } from './follows.service.js'
import { ACTIVITY_DAYS, ACTIVITY_MAX, activityDays, bossDays, buildActivity, clueDays, refKey, xpDays } from '../utils/followActivity.js'
import { APP_TIMEZONE, localDay } from '../utils/dates.js'

const TITLES = new Map(achievementDefinitions().map((d) => [`${d.type}|${d.skill}|${d.value}`, d.title]))

/** Everything that happened to these players lately, newest first, without the 🎉 counts. */
async function activityFor(ids) {
  if (!ids.length) return []
  const players = await listPlayers({ ids })
  const today = localDay(new Date())
  // A day more than the list shows: game days start at 6 AM, and anything older is dropped when it is built.
  const span = ACTIVITY_DAYS + 1

  const [milestones, goals, activity, readings] = await Promise.all([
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
    // The last skills reading of each game day (6 AM to 6 AM) in the window, plus the one before it, so a day's XP is measured from the day before.
    pool.query(
      `WITH tracked AS (
         SELECT s.player_id, s.captured_at, s.skills, to_char((s.captured_at AT TIME ZONE $3) - interval '6 hours', 'YYYY-MM-DD') AS day
         FROM snapshots s JOIN players p ON p.id = s.player_id
         WHERE s.player_id = ANY($1::int[]) AND s.captured_at > now() - make_interval(days => $2) AND s.captured_at >= p.created_at - interval '1 minute'
       )
       (SELECT DISTINCT ON (player_id, day) player_id, day, captured_at, skills FROM tracked ORDER BY player_id, day, captured_at DESC)
       UNION ALL
       SELECT b.player_id, NULL, b.captured_at, b.skills FROM unnest($1::int[]) AS i(id)
         CROSS JOIN LATERAL (
           SELECT player_id, captured_at, skills FROM snapshots
           WHERE player_id = i.id AND captured_at <= now() - make_interval(days => $2)
           ORDER BY captured_at DESC LIMIT 1
         ) b
       ORDER BY player_id, captured_at`,
      [ids, span, APP_TIMEZONE],
    ),
  ])

  // Only someone who gained this week can have just had their biggest day.
  const bestDays = await recentBestDays(players.filter((p) => p.gains?.week?.xp > 0).map((p) => p.id), today)

  const activityRows = activity.rows.map((r) => ({ playerId: r.player_id, capturedAt: r.captured_at, activities: r.activities }))

  return buildActivity({
    players,
    today,
    milestones: milestones.rows.flatMap((m) => {
      const title = TITLES.get(`${m.milestone_type}|${m.skill}|${Number(m.value)}`)
      return title ? [{ playerId: m.player_id, type: m.milestone_type, skill: m.skill, value: Number(m.value), title, at: m.occurred_at }] : []
    }),
    goals: goals.rows.map((g) => ({ playerId: g.player_id, id: g.id, skill: g.skill, targetType: g.target_type, target: Number(g.target_value), at: g.reached_at })),
    bosses: bossDays(activityRows, activityDays(today)),
    clues: clueDays(activityRows, activityDays(today)),
    xp: xpDays(readings.rows.map((r) => ({ playerId: r.player_id, day: r.day, at: r.captured_at, skills: r.skills })), activityDays(today)),
    bestDays,
  })
}

/** The 🎉 count on each of these items, and whether this person has already given one. */
async function withCheers(items, visitor) {
  if (!items.length) return []
  const ids = [...new Set(items.map((i) => i.playerId))]
  const { rows } = await pool.query(
    `SELECT player_id, milestone_type, skill, value, COUNT(*)::int AS n, bool_or(visitor_hash = ANY($2::text[])) AS mine
     FROM milestone_cheers WHERE player_id = ANY($1::int[]) GROUP BY player_id, milestone_type, skill, value`,
    [ids, [visitor || ''].flat()],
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
 * Celebrates one line of the list. Returns the new count, or null if there is no such line (any more). One per person per line, and the owner of a
 * claimed profile is told the first time.
 */
export async function addActivityCheer(playerId, ref, visitor, cheerer = null) {
  const item = (await activityFor([playerId])).find((i) => refKey(i.ref) === refKey(ref))
  if (!item) return null
  const { isNew, count } = await recordCheer(playerId, item.ref, visitor)
  if (isNew) notifyCheer(item, [visitor].flat()[0], cheerer)
  return count
}

/** The same wording and privacy as a congratulation on a profile: named only by a profile of their own, otherwise "Someone". Never throws. */
async function notifyCheer(item, visitor, cheerer) {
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
      text: `${mine[0]?.display_name || 'Someone'} sent you 🎉 for ${item.praise}`,
      link: `/player/${encodeURIComponent(item.username)}`,
      dedupeKey: `cheer:${item.playerId}:${item.ref.type}:${item.ref.skill}:${item.ref.value}:${cheerer?.id ? `u${cheerer.id}` : visitor}`,
      subject: mine[0]?.username || null,
    })
  } catch (err) {
    console.error('[following] could not notify the owner of a celebration:', err.message)
  }
}
