// Each deploy's built files are also kept in the database for a few days, so any server can serve any recent build's files. During a deploy the old and
// new servers both answer for a moment: a page from one asks the other for files it does not have on disk, and without this they are "not found" and the
// page does not load. The new server saves its files before it takes traffic.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

const KEEP_DAYS = 3
const NAME = /^[\w-][\w.-]*$/

/** Saves the files in `dir` (ones already saved are only marked as still in use) and drops those no build has had for a few days. */
export async function publishBuildAssets(dir, db) {
  if (!existsSync(dir)) return 0
  const names = readdirSync(dir).filter((n) => NAME.test(n))
  const { rows } = await db.query('UPDATE build_assets SET seen_at = now() WHERE name = ANY($1) RETURNING name', [names])
  const saved = new Set(rows.map((r) => r.name))
  const fresh = names.filter((n) => !saved.has(n))
  for (const name of fresh) {
    await db.query('INSERT INTO build_assets (name, body) VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET seen_at = now()', [name, gzipSync(readFileSync(path.join(dir, name)))])
  }
  await db.query('DELETE FROM build_assets WHERE seen_at < now() - make_interval(days => $1)', [KEEP_DAYS])
  return fresh.length
}

/** For /assets/<name> that is not on this server's disk: the saved copy, or a real 404 that nothing may keep. */
export function buildAssetFallback(db) {
  return async (req, res) => {
    const name = req.path.slice('/assets/'.length)
    try {
      const row = NAME.test(name) ? (await db.query('SELECT body FROM build_assets WHERE name = $1', [name])).rows[0] : null
      if (row) {
        res.set('Cache-Control', 'public, max-age=31536000, immutable')
        return res.type(path.extname(name)).send(gunzipSync(row.body))
      }
    } catch (err) {
      console.error(`[assets] lookup failed: ${err.message}`)
    }
    res.set('Cache-Control', 'no-store').status(404).type('text/plain').send('Not found')
  }
}
