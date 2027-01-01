import { pool } from '../db.js'
import { ownedPlayerIds } from './clans.service.js'
import { QUIET_WINDOW_DAYS, shapeReportMember, summarizeReport } from '../utils/clanReport.js'

/** Everything the leaders' member report needs for one clan: each member with how long it has been since their XP last went up, and the headline numbers. */
export async function clanReport(clan) {
  const owners = new Set(await ownedPlayerIds(clan.owner_user_id))
  const { rows } = await pool.query(
    `SELECT p.id AS player_id, p.username, p.display_name, gm.role, gm.joined_at, gm.rank_title, gm.ehp, ls.overall_level, fs.first_at
     FROM clan_members gm
     JOIN players p ON p.id = gm.player_id
     LEFT JOIN LATERAL (SELECT overall_level FROM snapshots WHERE player_id = p.id ORDER BY captured_at DESC LIMIT 1) ls ON true
     LEFT JOIN LATERAL (SELECT min(captured_at) AS first_at FROM snapshots WHERE player_id = p.id) fs ON true
     WHERE gm.clan_id = $1`,
    [clan.id],
  )
  // The last moment each member's total XP went up: the newest check that is higher than the one before it.
  const { rows: gains } = rows.length
    ? await pool.query(
        `SELECT player_id, max(captured_at) AS last_gain FROM (
           SELECT player_id, captured_at, overall_xp, gap_from, lag(overall_xp) OVER (PARTITION BY player_id ORDER BY captured_at) AS prev
           FROM snapshots WHERE player_id = ANY($1::int[]) AND captured_at > now() - make_interval(days => $2)
         ) t WHERE prev IS NOT NULL AND overall_xp > prev AND gap_from IS NULL GROUP BY player_id`,
        [rows.map((r) => r.player_id), QUIET_WINDOW_DAYS + 7],
      )
    : { rows: [] }
  const lastGain = new Map(gains.map((g) => [g.player_id, g.last_gain]))
  const now = Date.now()
  const members = rows
    .map((r) =>
      shapeReportMember(
        { username: r.username, displayName: r.display_name, role: r.role, isOwner: owners.has(r.player_id), rankTitle: r.rank_title, joinedAt: r.joined_at, overallLevel: r.overall_level, ehp: r.ehp == null ? null : Number(r.ehp), firstTrackedAt: r.first_at, lastGainAt: lastGain.get(r.player_id) || null },
        now,
      ),
    )
    // The ones quiet the longest first; people not tracked yet last.
    .sort((a, b) => (b.quietDays ?? -1) - (a.quietDays ?? -1) || a.username.localeCompare(b.username))
  return { members, summary: summarizeReport(members), windowDays: QUIET_WINDOW_DAYS }
}
