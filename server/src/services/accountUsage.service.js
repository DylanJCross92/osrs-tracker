import { pool } from '../db.js'
import { summarizeUsage } from '../utils/accountUsage.js'

// The first part of the page address: 'player', 'planner', '' for the home page.
const AREA = `lower(split_part(ltrim(split_part(split_part(e.props->>'page_path', '#', 1), '?', 1), '/'), '/', 1))`
// Safety net so a very busy range cannot pull the whole table into memory.
const MAX_ROWS = 300_000

/**
 * What signed-up accounts used in the last `days` days and where their time went (see utils/accountUsage.js). Events from a browser
 * count for the account it later signed in as. Admins and owners are never recorded, so they are not in it. With `accountId`, only that one account.
 */
export async function accountUsage(days, accountId = null) {
  const { rows } = await pool.query(
    `SELECT COALESCE(e.account_id, vl.account_id) AS account, e.at, e.name,
            CASE WHEN e.name = 'spa_page_view' THEN ${AREA} ELSE '' END AS area
     FROM events e LEFT JOIN visitor_links vl ON vl.visitor_id = e.visitor_id
     WHERE e.at >= now() - $1::int * interval '1 day' AND COALESCE(e.account_id, vl.account_id) IS NOT NULL
       AND ($2::int IS NULL OR COALESCE(e.account_id, vl.account_id) = $2::int)
     ORDER BY 1, e.at, e.id
     LIMIT ${MAX_ROWS}`,
    [days, accountId],
  )
  return { days, account: accountId, ...summarizeUsage(rows) }
}
