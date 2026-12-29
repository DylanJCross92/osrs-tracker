import { pool } from '../db.js'
import { shapeLive, LIVE_MINUTES } from '../utils/liveActivity.js'

// The last half hour of events, newest first: the page that refreshes every few seconds reads this, so it is capped and kept for a moment.
const ROWS_SQL = `
  SELECT e.at, e.name, e.props, e.account_id, e.visitor_id, vl.account_id AS linked_account
  FROM events e LEFT JOIN visitor_links vl ON vl.visitor_id = e.visitor_id
  WHERE e.at >= now() - interval '${LIVE_MINUTES} minutes'
  ORDER BY e.at DESC, e.id DESC LIMIT 2000`

// Signed-in accounts whose last request was in the half hour (the overview's "Online now" counts these too). Admins are never counted.
const REQUESTS_SQL = `
  SELECT id, last_seen_at AS at FROM users
  WHERE last_seen_at >= now() - interval '${LIVE_MINUTES} minutes' AND NOT (roles && ARRAY['admin', 'owner'])`

const NAMES_SQL = `
  SELECT u.id, u.email,
         coalesce((SELECT array_agg(p.display_name ORDER BY p.display_name) FROM profile_claims c JOIN players p ON p.id = c.player_id
                   WHERE c.user_id = u.id AND c.status = 'verified'), '{}') AS players
  FROM users u WHERE u.id = ANY($1::int[])`

const CACHE_MS = 4_000
let cached = null
let running = null

async function compute() {
  const { rows } = await pool.query(ROWS_SQL)
  const requests = (await pool.query(REQUESTS_SQL)).rows
  const ids = [...new Set([...rows.map((r) => r.account_id ?? r.linked_account), ...requests.map((q) => q.id)].filter((id) => id != null))]
  const who = new Map()
  if (ids.length) for (const a of (await pool.query(NAMES_SQL, [ids])).rows) who.set(a.id, a)
  return shapeLive(rows, who, { requests })
}

/** Who is on the site right now and what they have just done (the last 30 minutes). Calls within a few seconds share one answer. */
export function liveActivity() {
  if (cached && Date.now() - cached.at < CACHE_MS) return Promise.resolve(cached.data)
  running ??= compute()
    .then((data) => {
      cached = { at: Date.now(), data }
      return data
    })
    .finally(() => {
      running = null
    })
  return running
}

export const resetLiveActivityCache = () => {
  cached = null
  running = null
}
