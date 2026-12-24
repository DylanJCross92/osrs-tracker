import { pool } from '../db.js'
import { detectMilestones, settingOf } from '../utils/clanDiscord.js'

// Writing down what happens in a clan so it can be posted to its Discord channel (services/clanDiscord.service.js does the posting). Kept apart from
// that service so the code where things happen (competitions, hiscores checks) can use it without pulling the rest in. A clan with no Discord
// channel, or with that kind of post switched off, gets no row at all.

/** Queues one event for a clan. `dedupeKey` makes sure the same thing is never written twice. */
export async function enqueueClanEvent(clanId, kind, payload, dedupeKey = null) {
  const setting = settingOf(kind)
  if (!setting) return false
  const { rowCount } = await pool.query(
    `INSERT INTO clan_events (clan_id, kind, payload, dedupe_key)
     SELECT c.id, $2, $3::jsonb, $4 FROM clans c
     WHERE c.id = $1 AND c.discord_webhook IS NOT NULL AND COALESCE((c.discord_settings ->> $5)::boolean, true)
     ON CONFLICT (clan_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,
    [clanId, kind, JSON.stringify(payload), dedupeKey, setting],
  )
  return rowCount > 0
}

/** Queues a milestone for every clan the player is in that posts them. */
async function enqueueMilestone(playerId, name, m) {
  await pool.query(
    `INSERT INTO clan_events (clan_id, kind, payload, dedupe_key)
     SELECT c.id, 'milestone', $2::jsonb, $3 FROM clan_members cm JOIN clans c ON c.id = cm.clan_id
     WHERE cm.player_id = $1 AND c.discord_webhook IS NOT NULL AND COALESCE((c.discord_settings ->> 'milestones')::boolean, true)
     ON CONFLICT (clan_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,
    [playerId, JSON.stringify({ name, type: m.type, skill: m.skill }), `ms:${playerId}:${m.type}:${m.skill || ''}`],
  )
}

/**
 * After a player's hiscores check saved a new snapshot: any 99, 200m or maxed since the last one is queued for their clans. `prev` and `stats`
 * hold { skills: { Mining: { xp, level } } }. Never throws: a clan post must not break saving a snapshot.
 */
export async function queueMilestonesSafe(playerId, prev, stats) {
  try {
    const found = detectMilestones(prev, stats)
    if (!found.length) return
    const { rows } = await pool.query('SELECT display_name FROM players WHERE id = $1', [playerId])
    if (!rows[0]) return
    for (const m of found) await enqueueMilestone(playerId, rows[0].display_name, m)
  } catch (err) {
    console.error(`[clan-events] could not queue milestones for player ${playerId}:`, err.message)
  }
}
