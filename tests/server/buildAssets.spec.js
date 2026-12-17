// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { buildAssetFallback, publishBuildAssets } from '../../server/src/utils/buildAssets.js'

const dir = mkdtempSync(path.join(tmpdir(), 'assets-'))
writeFileSync(path.join(dir, 'index-a1.js'), 'export default 1')
writeFileSync(path.join(dir, 'index-b2.css'), 'body{}')
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const response = () => {
  const res = { headers: {}, code: 200 }
  res.set = (k, v) => ((res.headers[k] = v), res)
  res.status = (c) => ((res.code = c), res)
  res.type = (t) => ((res.kind = t), res)
  res.send = (b) => ((res.body = String(b)), res)
  return res
}

describe('built files kept for other servers during a deploy', () => {
  it('saves only the files not already there, gzipped, and drops old ones', async () => {
    const query = vi.fn(async (sql) => ({ rows: sql.startsWith('UPDATE') ? [{ name: 'index-b2.css' }] : [] }))
    expect(await publishBuildAssets(dir, { query })).toBe(1)
    const insert = query.mock.calls.find(([sql]) => sql.startsWith('INSERT'))
    expect(insert[1][0]).toBe('index-a1.js')
    expect(String(gunzipSync(insert[1][1]))).toBe('export default 1')
    expect(query.mock.calls.at(-1)[0]).toContain('DELETE FROM build_assets')
  })

  it('serves a saved file, and answers anything else with a 404 that is not cached', async () => {
    const query = vi.fn(async (_sql, [name]) => ({ rows: name === 'index-a1.js' ? [{ body: gzipSync('export default 1') }] : [] }))
    const serve = buildAssetFallback({ query })
    const found = response()
    await serve({ path: '/assets/index-a1.js' }, found)
    expect(found).toMatchObject({ code: 200, kind: '.js', body: 'export default 1' })
    expect(found.headers['Cache-Control']).toContain('immutable')

    for (const p of ['/assets/gone-c3.js', '/assets/..%2Findex.html', '/assets/sub/x.js']) {
      const missing = response()
      await serve({ path: p }, missing)
      expect(missing.code, p).toBe(404)
      expect(missing.headers['Cache-Control']).toBe('no-store')
    }

    const down = response()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await buildAssetFallback({ query: async () => Promise.reject(new Error('down')) })({ path: '/assets/index-a1.js' }, down)
    expect(down.code).toBe(404)
  })
})
