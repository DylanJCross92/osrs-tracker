// The quest pages the site is built with (dist/quest-pages.json, written by the build: see vite.config.js), read once for the Discord bot's /quest command.
// The site's own server reads the same file for its quest pages, so the bot and the site always agree on what a quest needs.

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

let cached = null

/** Every quest and miniquest page ({ name, slug, own, before, chain, ... }), or [] when the build output is not there. */
export function questPages() {
  if (cached) return cached
  try {
    const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../dist/quest-pages.json')
    cached = JSON.parse(readFileSync(file, 'utf-8')).pages || []
  } catch {
    // Not cached, so it is looked for again next time (the build may simply not have run yet).
    return []
  }
  return cached
}
