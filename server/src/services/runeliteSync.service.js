import { pool } from '../db.js'
import { MAX_CHARACTERS, SyncPayloadError, addToHistory, hashValue, historyEntry, newSyncKey, summarise } from '../utils/runeliteSync.js'

/** Makes a new sync key for the account, replacing any it had. The key itself is returned once and only its hash is kept. */
export async function createKey(userId) {
  const key = newSyncKey()
  await pool.query(
    `INSERT INTO runelite_keys (user_id, key_hash) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET key_hash = EXCLUDED.key_hash, created_at = now(), last_used_at = NULL`,
    [userId, hashValue(key)],
  )
  return key
}

export async function deleteKey(userId) {
  await pool.query('DELETE FROM runelite_keys WHERE user_id = $1', [userId])
}

/** The account a key belongs to, or null. */
export async function userForKey(key) {
  if (!key) return null
  const { rows } = await pool.query('UPDATE runelite_keys SET last_used_at = now() WHERE key_hash = $1 RETURNING user_id', [hashValue(key)])
  return rows[0]?.user_id ?? null
}

export async function status(userId) {
  const [keys, chars] = await Promise.all([
    pool.query('SELECT created_at, last_used_at FROM runelite_keys WHERE user_id = $1', [userId]),
    pool.query('SELECT id, display_name, data, history, first_synced_at, changed_at, synced_at FROM runelite_characters WHERE user_id = $1 ORDER BY synced_at DESC', [userId]),
  ])
  const k = keys.rows[0]
  return {
    key: k ? { createdAt: k.created_at.toISOString(), lastUsedAt: k.last_used_at ? k.last_used_at.toISOString() : null } : null,
    characters: chars.rows.map(summarise),
  }
}

/** Saves what the plugin sent for one character. changed_at only moves when something is different, so the site knows when there is news. */
export async function saveSync(userId, { accountKey, name, data }) {
  const json = JSON.stringify(data)
  const { rows: found } = await pool.query('SELECT display_name, data, history, first_synced_at, changed_at FROM runelite_characters WHERE user_id = $1 AND account_key = $2', [userId, accountKey])
  const prev = found[0]
  if (!prev) {
    const { rows: count } = await pool.query('SELECT count(*)::int AS n FROM runelite_characters WHERE user_id = $1', [userId])
    if (count[0].n >= MAX_CHARACTERS) throw new SyncPayloadError(`Your TickGains account already has ${MAX_CHARACTERS} synced characters. Remove one on the website first.`)
  }
  // A character from before history was kept gets its first line written down now, from what it had then.
  const before = prev && !prev.history.length ? [historyEntry(null, prev.display_name, prev.data, (prev.first_synced_at || prev.changed_at).toISOString())] : prev?.history
  const history = addToHistory(before, historyEntry(prev ? { name: prev.display_name, data: prev.data } : null, name, data, new Date().toISOString()))
  await pool.query(
    `INSERT INTO runelite_characters AS c (user_id, account_key, display_name, data, history) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)
     ON CONFLICT (user_id, account_key) DO UPDATE SET
       display_name = EXCLUDED.display_name,
       data = EXCLUDED.data,
       history = EXCLUDED.history,
       synced_at = now(),
       changed_at = CASE WHEN c.data = EXCLUDED.data AND c.display_name = EXCLUDED.display_name THEN c.changed_at ELSE now() END`,
    [userId, accountKey, name, json, JSON.stringify(history)],
  )
}

export async function deleteCharacter(userId, id) {
  const { rowCount } = await pool.query('DELETE FROM runelite_characters WHERE user_id = $1 AND id = $2', [userId, id])
  return rowCount > 0
}

export async function getUserRoles(userId) {
  const { rows } = await pool.query('SELECT roles FROM users WHERE id = $1', [userId])
  return rows[0]?.roles || []
}
