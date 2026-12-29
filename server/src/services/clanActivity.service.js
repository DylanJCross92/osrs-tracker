import { pool } from '../db.js'
import { achievementDefinitions } from './milestones.service.js'
import { listClanCompetitions } from './competitions.service.js'
import { listClanBingo } from './bingo.service.js'
import { computeRecords } from '../utils/records.js'
import { bestPersonalRecords, bingoItems, clanHistoryRecords, competitionItems, mergeFeed, milestoneItems } from '../utils/clanActivity.js'

// A clan's Activity tab: what happened lately (99s and big milestones, competitions starting and finishing) and the clan's records (best day,
// week and streak of any member, most wins, most 99s). All of it comes from data the site already keeps. Records read members' snapshots, so the
// answer is kept for a few minutes.
const CACHE_MS = 5 * 60_000
const MAX_RECORD_MEMBERS = 300
const RECORD_HISTORY_DAYS = 400
const RECORD_CHUNK = 15
const cache = new Map()
const pending = new Map()

const titles = () => new Map(achievementDefinitions().map((d) => [`${d.type}|${d.skill}|${d.value}`, d.title]))

async function compute(clan) {
  const { rows: people } = await pool.query(
    `SELECT p.id, p.username, p.display_name, p.created_at
     FROM clan_members cm JOIN players p ON p.id = cm.player_id
     WHERE cm.clan_id = $1 ORDER BY p.last_checked_at DESC NULLS LAST LIMIT $2`,
    [clan.id, MAX_RECORD_MEMBERS],
  )
  const who = new Map(people.map((p) => [p.id, { username: p.username.toLowerCase(), displayName: p.display_name }]))
  const ids = people.map((p) => p.id)

  const [milestones, competitions, ninetyNines, bingos] = await Promise.all([
    ids.length
      ? pool.query(
          `SELECT m.player_id, m.milestone_type, m.skill, m.value, m.occurred_at,
                  (SELECT MAX(s.captured_at) FROM snapshots s WHERE s.player_id = m.player_id AND s.captured_at < m.occurred_at) AS occurred_after
           FROM player_milestones m
           WHERE m.player_id = ANY($1::int[]) AND m.occurred_at > now() - interval '30 days'
           ORDER BY m.occurred_at DESC LIMIT 400`,
          [ids],
        )
      : { rows: [] },
    listClanCompetitions(clan.id, 200),
    ids.length
      ? pool.query(`SELECT player_id, count(*)::int AS count FROM player_milestones WHERE player_id = ANY($1::int[]) AND milestone_type = 'skill_level' AND value = 99 GROUP BY player_id`, [ids])
      : { rows: [] },
    listClanBingo(clan.id, 50),
  ])

  const feed = mergeFeed([...milestoneItems(milestones.rows, who, titles()), ...competitionItems(competitions), ...bingoItems(bingos)])

  // Records read up to a year of snapshots for up to 300 members, each with every skill: loaded all at once that is hundreds of MB (it once used up
  // the server's memory), so the members are read a few at a time and each one's snapshots are dropped as soon as their records are worked out.
  const personal = []
  for (let i = 0; i < people.length; i += RECORD_CHUNK) {
    const chunk = people.slice(i, i + RECORD_CHUNK)
    const { rows } = await pool.query(
      `SELECT player_id, captured_at, overall_xp, overall_level, skills FROM snapshots
       WHERE player_id = ANY($1::int[]) AND captured_at > now() - ($2 * interval '1 day') ORDER BY player_id, captured_at`,
      [chunk.map((p) => p.id), RECORD_HISTORY_DAYS],
    )
    const byId = new Map()
    for (const r of rows) {
      if (!byId.has(r.player_id)) byId.set(r.player_id, [])
      byId.get(r.player_id).push({ capturedAt: r.captured_at, overallXp: Number(r.overall_xp), overallLevel: r.overall_level, skills: r.skills })
    }
    for (const p of chunk) personal.push({ who: who.get(p.id), records: computeRecords(byId.get(p.id) || [], { createdAt: p.created_at }).records })
    await new Promise((resolve) => setImmediate(resolve)) // let other requests through between chunks
  }
  const counts = ninetyNines.rows.map((r) => ({ ...who.get(r.player_id), count: r.count })).filter((r) => r.username)

  return { feed, records: [...bestPersonalRecords(personal), ...clanHistoryRecords(competitions, counts)] }
}

/** { feed, records } for a clan (see utils/clanActivity.js for their shapes). */
export async function getClanActivity(clan) {
  const hit = cache.get(clan.id)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value
  // Two people opening the tab at once share one calculation.
  if (!pending.has(clan.id)) {
    pending.set(
      clan.id,
      compute(clan)
        .then((value) => {
          cache.set(clan.id, { at: Date.now(), value })
          return value
        })
        .finally(() => pending.delete(clan.id)),
    )
  }
  return pending.get(clan.id)
}
