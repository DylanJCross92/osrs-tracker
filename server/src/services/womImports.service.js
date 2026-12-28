import { pool } from '../db.js'
import { womQueueItems } from './players.service.js'
import { womAllowance } from './wiseOldMan.service.js'

// What is being brought in from Wise Old Man right now, for the admin Imports report: the clan imports (people being added to a clan), the history
// imports (each new player's older snapshots, one at a time, see players.service.js), and how much of Wise Old Man's allowance is used.
const SHOWN_WAITING = 40

const iso = (ms) => (ms ? new Date(ms).toISOString() : null)

/** One history import as the report shows it. `names` maps a player id to how they are written. */
function historyItem(item, names) {
  const name = names.get(item.playerId)
  return {
    playerId: item.playerId,
    username: name?.username ?? item.username,
    displayName: name?.displayName ?? item.username,
    lane: item.background ? 'clan' : 'person',
    queuedAt: iso(item.queuedAt),
    startedAt: item.running ? iso(item.startedAt) : null,
    snapshots: item.snapshots || 0,
  }
}

export async function womImportsOverview() {
  const queue = womQueueItems()
  const running = queue.find((q) => q.running) || null
  const waiting = queue.filter((q) => !q.running)
  const shown = [...(running ? [running] : []), ...waiting.slice(0, SHOWN_WAITING)]

  const [people, counts, clans] = await Promise.all([
    shown.length ? pool.query('SELECT id, username, display_name FROM players WHERE id = ANY($1::int[])', [shown.map((q) => q.playerId)]) : { rows: [] },
    pool.query(`SELECT wom_import_status AS status, count(*)::int AS n FROM players WHERE wom_import_status IN ('pending', 'running', 'failed') GROUP BY 1`),
    pool.query(
      `SELECT ci.id, ci.status, ci.total, ci.added, jsonb_array_length(ci.pending) AS remaining, jsonb_array_length(ci.skipped) AS skipped,
              ci.created_at AS "startedAt", ci.finished_at AS "finishedAt", ci.wom_group_id AS "groupId", c.name, c.slug,
              (SELECT count(*)::int FROM clan_members cm JOIN players p ON p.id = cm.player_id
                WHERE cm.clan_id = ci.clan_id AND p.wom_import_status IN ('pending', 'running')) AS "historyFilling"
         FROM clan_imports ci JOIN clans c ON c.id = ci.clan_id
        WHERE ci.status = 'running' OR ci.finished_at > now() - interval '24 hours'
        ORDER BY (ci.status = 'running') DESC, ci.created_at DESC
        LIMIT 30`,
    ),
  ])
  const names = new Map(people.rows.map((r) => [r.id, { username: r.username, displayName: r.display_name || r.username }]))
  const inDb = Object.fromEntries(counts.rows.map((r) => [r.status, r.n]))

  return {
    at: new Date().toISOString(),
    allowance: womAllowance(),
    history: {
      running: running ? historyItem(running, names) : null,
      waiting: waiting.slice(0, SHOWN_WAITING).map((q) => historyItem(q, names)),
      waitingTotal: waiting.length,
      waitingForPeople: waiting.filter((q) => !q.background).length,
      waitingForClans: waiting.filter((q) => q.background).length,
      // What the database says is still to do, which includes anything a server that is starting has not picked up yet.
      unfinished: (inDb.pending || 0) + (inDb.running || 0),
      failed: inDb.failed || 0,
    },
    clanImports: clans.rows,
  }
}
