import { pool } from '../db.js'
import { SQL_STATS_TODAY } from '../utils/statsDay.js'
import { THEME_EVENTS, summarizeThemes } from '../utils/themeStats.js'

const CLAIMED = `EXISTS (SELECT 1 FROM profile_claims c JOIN players cp ON cp.id = c.player_id WHERE cp.username = p.username AND c.status = 'verified')`

/** Who is wearing a theme now, and what people have done with the themes in the last `days` days. */
export async function themeStats(days) {
  const [wearing, claimed, events] = await Promise.all([
    // One line a name: a name's two characters share a claim.
    pool.query(
      `SELECT * FROM (
         SELECT DISTINCT ON (p.username) p.username, p.display_name, pp.theme, pp.updated_at
         FROM profile_pages pp JOIN players p ON p.id = pp.player_id
         WHERE pp.theme IS NOT NULL AND ${CLAIMED}
         ORDER BY p.username, pp.updated_at DESC
       ) t ORDER BY updated_at DESC`,
    ),
    pool.query(`SELECT count(DISTINCT p.username)::int AS n FROM profile_claims c JOIN players p ON p.id = c.player_id WHERE c.status = 'verified'`),
    // A person is an account when the event (or the browser behind it) belongs to one, otherwise a browser.
    pool.query(
      `SELECT e.name, e.props->>'theme' AS theme, e.props->>'mode' AS mode, e.props->>'from' AS source,
              COALESCE('a' || COALESCE(e.account_id, l.account_id), 'v' || e.visitor_id) AS person
       FROM events e LEFT JOIN visitor_links l ON l.visitor_id = e.visitor_id
       WHERE e.name = ANY($2::text[]) AND e.day > ${SQL_STATS_TODAY} - $1::int`,
      [days, THEME_EVENTS],
    ),
  ])
  return {
    days,
    ...summarizeThemes({
      wearing: wearing.rows.map((r) => ({ username: r.username, displayName: r.display_name, theme: r.theme })),
      claimed: claimed.rows[0].n,
      events: events.rows.map((r) => ({ name: r.name, theme: r.theme, mode: r.mode, from: r.source, person: r.person })),
    }),
  }
}
