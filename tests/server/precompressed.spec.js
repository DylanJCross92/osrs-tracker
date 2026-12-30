// @vitest-environment node
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { pickEncoding, precompressedAssets } from '../../server/src/utils/precompressed.js'

const express = createRequire(new URL('../../server/package.json', import.meta.url))('express')

describe('which encoding a browser is sent', () => {
  it('prefers brotli, then gzip, and nothing when neither is accepted', () => {
    expect(pickEncoding('gzip, deflate, br')).toBe('br')
    expect(pickEncoding('gzip')).toBe('gzip')
    expect(pickEncoding('identity')).toBe('')
    expect(pickEncoding('')).toBe('')
    expect(pickEncoding('br;q=0, gzip')).toBe('gzip')
  })
})

describe('built files sent already compressed', () => {
  let server
  let port
  beforeAll(async () => {
    const dist = mkdtempSync(path.join(tmpdir(), 'tg-dist-'))
    mkdirSync(path.join(dist, 'assets'))
    writeFileSync(path.join(dist, 'assets/app-1.js'), 'plain')
    writeFileSync(path.join(dist, 'assets/app-1.js.br'), 'brotli-bytes')
    writeFileSync(path.join(dist, 'assets/app-1.js.gz'), 'gzip-bytes')
    writeFileSync(path.join(dist, 'assets/only-plain.js'), 'plain only')
    const app = express()
    app.use(precompressedAssets(dist))
    app.use((req, res) => res.status(404).send('fell through'))
    server = http.createServer(app)
    await new Promise((resolve) => server.listen(0, resolve))
    port = server.address().port
  })
  afterAll(() => server.close())
  const get = (url, headers = {}) =>
    new Promise((resolve) => {
      http.get({ port, path: url, headers }, (res) => {
        let body = ''
        res.on('data', (c) => (body += c))
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }))
      })
    })

  it('sends the brotli copy with its headers, kept for a year', async () => {
    const r = await get('/assets/app-1.js', { 'Accept-Encoding': 'gzip, br' })
    expect(r.status).toBe(200)
    expect(r.body).toBe('brotli-bytes')
    expect(r.headers['content-encoding']).toBe('br')
    expect(r.headers['content-type']).toMatch(/javascript/)
    expect(r.headers.vary).toMatch(/Accept-Encoding/i)
    expect(r.headers['cache-control']).toContain('immutable')
  })
  it('falls back to gzip, and passes on when the browser takes neither or no copy exists', async () => {
    expect((await get('/assets/app-1.js', { 'Accept-Encoding': 'gzip' })).body).toBe('gzip-bytes')
    expect((await get('/assets/app-1.js', { 'Accept-Encoding': 'identity' })).body).toBe('fell through')
    expect((await get('/assets/only-plain.js', { 'Accept-Encoding': 'br' })).body).toBe('fell through')
  })
  it('does not reach outside the assets folder', async () => {
    expect((await get('/assets/..%2Fapp.js', { 'Accept-Encoding': 'br' })).body).toBe('fell through')
    expect((await get('/assets/%2e%2e/%2e%2e/etc/passwd.js', { 'Accept-Encoding': 'br' })).body).toBe('fell through')
  })
})
