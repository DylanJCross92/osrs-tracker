import { pool } from '../db.js'
import { womQueueItems } from './players.service.js'
import { womAllowance } from './wiseOldMan.service.js'
import { processRole } from '../utils/role.js'
import { readWorkerImports } from './workerState.service.js'

// What is being brought in from Wise Old Man right now, for the admin Imports report: the clan imports (people being added to a clan), the history
// imports (each new player's older snapshots, one at a time, see players.service.js), and how much of Wise Old Man's allowance is used.
// The whole line is sent (the page filters it), up to this many; a clan can hold 500 and the cap only protects the answer's size.
const SHOWN_WAITING = 1500

const iso = (ms) => (ms ? new Date(ms).toISOString() : null)

/** One history import as the report shows it. `names` maps a player id to how they are written, `clans` to the imported clan they came in with. */
function historyItem(item, names, clans) {
  const name = names.get(item.playerId)
  return {
    playerId: item.playerId,
    username: name?.username ?? item.username,
    displayName: name?.displayName ?? item.username,
    lane: item.background ? 'clan' : 'person',
    clan: item.background ? clans.get(item.playerId) || null : null,
    queuedAt: iso(item.queuedAt),
    startedAt: item.running ? iso(item.startedAt) : null,
    snapshots: item.snapshots || 0,
  }
}

export async function womImportsOverview() {
  let queue = womQueueItems()
  let allowance = womAllowance()
  // With the jobs on a worker, most imports run there: its note in the database adds them to this server's own (a person's import started here).
  if (processRole() === 'web') {
    const worker = await readWorkerImports().catch(() => null)
    if (worker) {
      const mine = new Set(queue.map((q) => q.playerId))
      queue = [...queue, ...worker.queue.filter((q) => !mine.has(q.playerId))]
      allowance = worker.allowance
    }
  }
  const running = queue.filter((q) => q.running)
  const waiting = queue.filter((q) => !q.running)
  const shown = [...running, ...waiting.slice(0, SHOWN_WAITING)]

  // The clan a background import came in with: the most recently imported clan the player is in.
  const backgroundIds = queue.filter((q) => q.background).map((q) => q.playerId)
  const [people, byClan, counts, clans] = await Promise.all([
    shown.length ? pool.query('SELECT id, username, display_name FROM players WHERE id = ANY($1::int[])', [shown.map((q) => q.playerId)]) : { rows: [] },
    backgroundIds.length
      ? pool.query(
          `SELECT DISTINCT ON (cm.player_id) cm.player_id AS id, c.name, c.slug
             FROM clan_members cm JOIN clan_imports ci ON ci.clan_id = cm.clan_id JOIN clans c ON c.id = cm.clan_id
            WHERE cm.player_id = ANY($1::int[])
            ORDER BY cm.player_id, ci.created_at DESC`,
          [backgroundIds],
        )
      : { rows: [] },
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
  const clanOf = new Map(byClan.rows.map((r) => [r.id, { name: r.name, slug: r.slug }]))
  const perClan = new Map()
  for (const w of waiting) {
    const c = w.background ? clanOf.get(w.playerId) : null
    if (c) perClan.set(c.slug, { ...c, n: (perClan.get(c.slug)?.n || 0) + 1 })
  }
  const inDb = Object.fromEntries(counts.rows.map((r) => [r.status, r.n]))

  return {
    at: new Date().toISOString(),
    allowance,
    history: {
      // Every history being fetched right now (up to three with an API key), the oldest first.
      running: running.map((q) => historyItem(q, names, clanOf)),
      waiting: waiting.slice(0, SHOWN_WAITING).map((q) => historyItem(q, names, clanOf)),
      // How many of the waiting players came in with each imported clan (the running one is not counted).
      waitingByClan: [...perClan.values()].sort((x, y) => y.n - x.n),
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
