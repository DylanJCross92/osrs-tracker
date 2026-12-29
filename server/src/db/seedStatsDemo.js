// Fills a LOCAL database with made-up traffic so the owner's statistics pages (/statistics-v2 and /admin/stats) have something to show.
//   node src/db/seedStatsDemo.js           adds the demo traffic (clears an earlier demo first)
//   node src/db/seedStatsDemo.js --remove  takes it all out again
// It refuses to run unless the database is on this machine, and never in production. Real rows are not touched: the demo's events carry visitor
// ids starting 'dede0000' or belong to 'zz-demo-*@example.test' accounts, and its share counts use kinds a real local database does not have.
import 'dotenv/config'
import crypto from 'node:crypto'
import { pool } from '../db.js'
import { createVerification, signUp, verifyEmail } from '../services/auth.service.js'
import { DEMO_EMAIL_PATTERN, DEMO_SHARE_KINDS, DEMO_VISITOR_PREFIX, generateDemo } from './statsDemo.js'

const DEMO_ACCOUNTS = 36
const DAYS = 60

function localOnly() {
  const host = (() => {
    try {
      return new URL(process.env.DATABASE_URL || '').hostname
    } catch {
      return ''
    }
  })()
  if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1', '::1'].includes(host)) {
    console.error('Refusing to run: this only works on a database on this machine, and never in production.')
    process.exit(1)
  }
}

async function remove() {
  const { rows: users } = await pool.query('SELECT id FROM users WHERE email LIKE $1', [DEMO_EMAIL_PATTERN])
  const ids = users.map((u) => u.id)
  const e1 = await pool.query('DELETE FROM events WHERE visitor_id LIKE $1', [`${DEMO_VISITOR_PREFIX}%`])
  const e2 = ids.length ? await pool.query('DELETE FROM events WHERE account_id = ANY($1::int[])', [ids]) : { rowCount: 0 }
  const s1 = await pool.query(`DELETE FROM share_stats WHERE (type = 'visit' AND kind = 'site') OR kind = ANY($1::text[])`, [DEMO_SHARE_KINDS])
  const s2 = await pool.query(`DELETE FROM share_hours WHERE kind = 'site' OR kind = ANY($1::text[])`, [DEMO_SHARE_KINDS])
  const u = await pool.query('DELETE FROM users WHERE email LIKE $1', [DEMO_EMAIL_PATTERN])
  console.log(`Removed ${e1.rowCount + e2.rowCount} events, ${s1.rowCount + s2.rowCount} share counts and ${u.rowCount} demo accounts.`)
}

async function add() {
  await remove()
  const { rows } = await pool.query(`SELECT (date_trunc('day', now() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York') AS start`)
  const todayStart = rows[0].start
  const now = new Date()

  // Demo accounts, made at spread-out moments over the period (a real signup, so they are counted like any other).
  const accounts = []
  for (let i = 0; i < DEMO_ACCOUNTS; i++) {
    const pw = `zz-Demo-${crypto.randomBytes(8).toString('hex')}-Aa1`
    const email = `zz-demo-${String(i + 1).padStart(2, '0')}@example.test`
    const user = await signUp(email, pw, pw, {})
    await verifyEmail(await createVerification(user.id, false))
    const ageDays = Math.min(DAYS - 1, Math.floor(Math.pow(Math.random(), 1.6) * DAYS))
    const made = new Date(todayStart.getTime() - ageDays * 86_400_000 + Math.random() * 20 * 3_600_000)
    await pool.query('UPDATE users SET created_at = $2, email_verified_at = $2 WHERE id = $1', [user.id, made > now ? now : made])
    accounts.push({ id: user.id, ageDays })
  }

  const demo = generateDemo({ todayStart, now, accounts, days: DAYS })
  const BATCH = 2000
  for (let i = 0; i < demo.events.length; i += BATCH) {
    const part = demo.events.slice(i, i + BATCH)
    await pool.query(
      `INSERT INTO events (name, props, account_id, visitor_id, at, day)
       SELECT t.n, t.p::jsonb, t.a, t.v, t.at, (t.at AT TIME ZONE 'America/New_York')::date
       FROM unnest($1::text[], $2::text[], $3::int[], $4::text[], $5::timestamptz[]) AS t(n, p, a, v, at)`,
      [part.map((e) => e.name), part.map((e) => JSON.stringify(e.props)), part.map((e) => e.accountId), part.map((e) => e.visitorId), part.map((e) => e.at)],
    )
  }
  for (const r of demo.siteVisits) {
    await pool.query(`INSERT INTO share_stats (day, type, kind, detail, n) VALUES ($1, 'visit', 'site', $2, $3) ON CONFLICT (day, type, kind, detail) DO UPDATE SET n = share_stats.n + EXCLUDED.n`, [r.day, r.source, r.n])
  }
  for (const r of demo.shares) {
    await pool.query(`INSERT INTO share_stats (day, type, kind, detail, n) VALUES ($1, 'share', $2, $3, $4) ON CONFLICT (day, type, kind, detail) DO UPDATE SET n = share_stats.n + EXCLUDED.n`, [r.day, r.kind, r.method, r.n])
  }
  for (const r of demo.sharedVisits) {
    await pool.query(`INSERT INTO share_stats (day, type, kind, detail, n) VALUES ($1, 'visit', $2, $3, $4) ON CONFLICT (day, type, kind, detail) DO UPDATE SET n = share_stats.n + EXCLUDED.n`, [r.day, r.kind, r.source, r.n])
  }
  for (const r of demo.hours) {
    await pool.query(`INSERT INTO share_hours (hour, type, kind, item, detail, n) VALUES ($1, 'visit', 'site', '', $2, $3) ON CONFLICT (hour, type, kind, item, detail) DO UPDATE SET n = share_hours.n + EXCLUDED.n`, [r.hour, r.source, r.n])
  }
  console.log(`Added ${demo.events.length} events, ${demo.siteVisits.length + demo.shares.length + demo.sharedVisits.length} daily share counts and ${accounts.length} demo accounts. Take them out with: node src/db/seedStatsDemo.js --remove`)
}

localOnly()
try {
  if (process.argv.includes('--remove')) await remove()
  else await add()
} finally {
  await pool.end()
}
