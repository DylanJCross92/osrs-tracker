// The built JS and CSS are compressed once, when the site is built (vite.config.js writes name.js.br and name.js.gz next to each file). This sends
// those copies, so a visitor's request costs a file read instead of compressing a few hundred kilobytes again, which was most of the web
// server's busy time when many pages loaded together.
import { existsSync } from 'node:fs'
import path from 'node:path'

const TYPES = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }
const ENCODINGS = [['br', '.br'], ['gzip', '.gz']]

/** The encoding to use for a request's Accept-Encoding, in order of preference: 'br', 'gzip' or ''. */
export function pickEncoding(header = '') {
  const accepted = new Set(
    String(header)
      .split(',')
      .map((part) => part.trim().toLowerCase())
      .filter((part) => part && !/;\s*q=0(\.0*)?$/.test(part))
      .map((part) => part.split(';')[0]),
  )
  return ENCODINGS.find(([name]) => accepted.has(name))?.[0] || ''
}

/** Middleware for /assets/*.js and *.css: sends the file's .br or .gz copy when the browser accepts it and the copy exists; otherwise passes on. */
export function precompressedAssets(distPath) {
  const root = path.resolve(distPath, 'assets')
  const found = new Map()
  const has = (file) => {
    if (!found.has(file)) found.set(file, existsSync(file))
    return found.get(file)
  }
  return function servePrecompressed(req, res, next) {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || !req.path.startsWith('/assets/')) return next()
    const type = TYPES[path.extname(req.path)]
    const encoding = type ? pickEncoding(req.headers['accept-encoding']) : ''
    if (!encoding) return next()
    let name
    try {
      name = decodeURIComponent(req.path.slice('/assets/'.length))
    } catch {
      return next()
    }
    const original = path.resolve(root, name)
    if (!original.startsWith(root + path.sep)) return next()
    const suffix = ENCODINGS.find(([n]) => n === encoding)[1]
    const file = original + suffix
    if (!has(file)) return next()
    res.set({ 'Content-Type': type, 'Content-Encoding': encoding, Vary: 'Accept-Encoding', 'Cache-Control': 'public, max-age=31536000, immutable' })
    res.sendFile(file, { cacheControl: false, dotfiles: 'deny' }, (err) => {
      if (err && !res.headersSent) {
        res.removeHeader('Content-Encoding')
        next()
      }
    })
  }
}
