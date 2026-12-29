import 'dotenv/config'
import pg from 'pg'

// Managed Postgres hosts (Railway, Render, etc.) terminate with a
// self-signed cert on their internal network; rejectUnauthorized: false
// accepts that without requiring a CA bundle. Local/dev Postgres has no TLS
// at all, so this only applies once NODE_ENV=production (set by the host).
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  // Three history imports each hold a connection for the whole of their fetch (see withAdvisoryLock), so a little more room than the default 10.
  max: Number(process.env.PG_POOL_MAX) || 14,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
})

// A database restart (the host's maintenance) drops every open connection. Node ends the process on an 'error' nobody listens for, so both places
// one arrives are listened to: the pool, for idle connections, and each connection itself, for one a job is holding (the pool stops listening to
// those). The pool throws the dead connection away and opens a new one on the next query. Only the message is logged: the error object carries the
// connection's details.
pool.on('error', (err) => console.error(`[db] idle connection lost: ${err.message}`))
pool.on('connect', (client) => {
  client.on('error', (err) => console.error(`[db] connection lost: ${err.message}`))
})
