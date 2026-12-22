// Builds src/data/questDetails.generated.js from the OSRS Wiki: for every quest in src/data/questData.generated.js, the words of its "Quest details"
// box: where it starts, its description, the items to bring, what the Wiki recommends, the enemies to defeat, and the requirements that are not a
// skill level or a quest (things like "started the pyre ship part of Barbarian Training" or "100 Kudos").
//
//   node scripts/build-quest-details.mjs            fetch from the Wiki (about 215 small requests, a little over a minute)
//   node scripts/build-quest-details.mjs --cache d   keep and reuse the downloaded pages in folder d (default: the system temp folder)
//
// Run by hand when the Wiki changes; the result is committed and reviewed (git diff). Nothing here runs on the site. The Wiki's text is
// licensed CC BY-NC-SA 3.0, so the pages that show it say where it comes from and link to the quest's Wiki page. Anything the Wiki does not say is
// left out. Requests are spaced out and say what they are, as the Wiki asks.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { QUEST_DATA } from '../src/data/questData.generated.js'

const API = 'https://oldschool.runescape.wiki/api.php'
const UA = 'TickGains quest data build script (run by hand)'
const DELAY_MS = 350
const here = path.dirname(fileURLToPath(import.meta.url))
const outFile = path.join(here, '..', 'src', 'data', 'questDetails.generated.js')
const cacheArg = process.argv.indexOf('--cache')
const cacheDir = cacheArg > -1 ? process.argv[cacheArg + 1] : path.join(os.tmpdir(), 'tickgains-quest-cache')
const onlyArg = process.argv.indexOf('--only')
const only = onlyArg > -1 ? new Set(process.argv[onlyArg + 1].split('|')) : null
fs.mkdirSync(cacheDir, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function wikitext(page) {
  const file = path.join(cacheDir, `${page.replace(/[^a-z0-9]+/gi, '_')}.txt`)
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8')
  const url = `${API}?action=parse&page=${encodeURIComponent(page)}&prop=wikitext&redirects=1&format=json&formatversion=2`
  await sleep(DELAY_MS)
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${page}: HTTP ${res.status}`)
  const text = (await res.json())?.parse?.wikitext
  if (typeof text !== 'string') throw new Error(`${page}: no wikitext`)
  fs.writeFileSync(file, text)
  return text
}

/** The {{...}} that starts at `at`, braces balanced. */
function balanced(text, at) {
  let depth = 0
  for (let i = at; i < text.length - 1; i++) {
    const two = text.slice(i, i + 2)
    if (two === '{{') (depth++, i++)
    else if (two === '}}') {
      depth--
      i++
      if (depth === 0) return text.slice(at, i + 1)
    }
  }
  return text.slice(at)
}

/** Fields of a template as { name: value }, splitting only on the | that are not inside {{ }} or [[ ]]. */
function fields(template) {
  const inner = template.slice(2, -2)
  const parts = []
  let depth = 0
  let cur = ''
  for (let i = 0; i < inner.length; i++) {
    const two = inner.slice(i, i + 2)
    if (two === '{{' || two === '[[') (depth++, (cur += two), i++)
    else if (two === '}}' || two === ']]') (depth--, (cur += two), i++)
    else if (inner[i] === '|' && depth === 0) (parts.push(cur), (cur = ''))
    else cur += inner[i]
  }
  parts.push(cur)
  const out = {}
  for (const p of parts.slice(1)) {
    const eq = p.indexOf('=')
    if (eq > -1) out[p.slice(0, eq).trim()] = p.slice(eq + 1).trim()
  }
  return out
}

// --- wikitext to plain words -------------------------------------------------------------------------------------------------------

const DROP = /^(boostable|questreqstart|okay|notokay|yes|no|tick|cross|leagueregion|floornumber|uk|clear|sic|nbsp|!|=)$/i
/** One template (no braces inside) as words: a skill level, coins, an item link; anything else is dropped. */
function template(body) {
  const parts = body.split('|').map((p) => p.trim())
  const name = parts[0].toLowerCase()
  const args = parts.slice(1).filter((p) => !/^\w+=/.test(p))
  if (name === 'scp') {
    const [skill, level] = args
    if (!skill || !level) return ''
    if (/^quest$/i.test(skill)) return `${level} quest points`
    if (/^combat$/i.test(skill)) return `combat level ${level}`
    return `${level} ${skill}`
  }
  if (name === 'coins' || name === 'nocoins') return args[0] ? `${args[0]} coins` : 'coins'
  if (name === 'plink' || name === 'plinkp' || name === 'plinkt' || name === 'item' || name === 'itemsprite') return args[0] || ''
  if (name === 'fairy ring' || name === 'fr') return args[0] ? `fairy ring ${args[0]}` : 'fairy ring'
  if (DROP.test(name)) return ''
  // Unknown template with a plain first word: its text is more likely a name than markup; drop it so nothing odd reaches the page.
  return ''
}

function plain(raw) {
  let t = String(raw || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<\/?poem>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
  // Innermost templates first.
  for (let i = 0; i < 12 && /\{\{/.test(t); i++) t = t.replace(/\{\{([^{}]*)\}\}/g, (m, body) => template(body))
  t = t
    .replace(/\[\[(?:File|Image|Category):[^\]]*\]\]/gi, '')
    .replace(/\[\[([^\]|]+)\|([^\]]*)\]\]/g, '$2')
    .replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?\]\]/g, '$1')
    .replace(/\[\[#([^\]|]+)\]\]/g, '$1')
    .replace(/\[https?:\/\/\S+ ([^\]]+)\]/g, '$1')
    .replace(/'{2,5}/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/_/g, ' ')
  return t.replace(/[ \t]+/g, ' ').replace(/\s+([,.;:)])/g, '$1').replace(/\(\s+/g, '(').trim()
}

/** A bulleted value as [{ t, d }]: text and depth (0 for a line that is not a bullet, 1 for "*", 2 for "**"). */
function bullets(raw) {
  const out = []
  for (const line of String(raw || '').split('\n')) {
    const m = line.match(/^(\*+)\s*(.*)$/)
    const d = m ? m[1].length : 0
    const t = plain(m ? m[2] : line)
    if (t) out.push({ t: t[0].toUpperCase() + t.slice(1), d: Math.min(d, 3) })
  }
  return out
}

/** Paragraphs: blank lines split them. */
const paragraphs = (raw) =>
  String(raw || '')
    .split(/\n\s*\n/)
    .map((p) => plain(p.replace(/\n/g, ' ')))
    .filter(Boolean)

/** What the requirements say apart from skill levels and quests: the top-level lines with neither. */
function otherRequirements(raw, questNames) {
  const out = []
  for (const line of String(raw || '').split('\n')) {
    const m = line.match(/^\*(?!\*)\s*(.*)$/)
    if (!m) continue
    if (/\{\{SCP\|/i.test(m[1])) continue
    const t = plain(m[1])
    if (!t || /^completion of( the (following )?quests?)?:?$/i.test(t) || /^completion of the following quests/i.test(t)) continue
    // Only quests named ("Completed Priest in Peril", "Started Desert Treasure I and The Restless Ghost"): they come first, which the page already lists.
    const names = t
      .replace(/^(have )?(completion of|completed|started|partial completion of|finished)( the quests?)? /i, '')
      .split(/,| and /i)
      .map((n) => n.trim().replace(/ \(?(partial|started)\)?$/i, ''))
      .filter(Boolean)
    if (questNames.has(names.join(' and ')) || (names.length && names.every((n) => questNames.has(n)))) continue
    out.push(t[0].toUpperCase() + t.slice(1))
  }
  return out
}

// --- run ---------------------------------------------------------------------------------------------------------------------------

const questNames = new Set(QUEST_DATA.map((q) => q.name))
const out = {}
const problems = []
for (const q of QUEST_DATA) {
  if (only && !only.has(q.name)) continue
  try {
    const text = await wikitext(q.name)
    const at = text.indexOf('{{Quest details')
    if (at < 0) {
      problems.push(`${q.name}: no "Quest details" box`)
      continue
    }
    const f = fields(balanced(text, at))
    const entry = {
      start: plain(f.start),
      description: paragraphs(f.description),
      items: bullets(f.items),
      recommended: bullets(f.recommended),
      kills: bullets(f.kills),
      other: otherRequirements(f.requirements, questNames),
    }
    for (const k of Object.keys(entry)) if (!entry[k] || (Array.isArray(entry[k]) && !entry[k].length)) delete entry[k]
    const leftovers = JSON.stringify(entry).match(/\{\{|\}\}|\[\[|\]\]|<\w/)
    if (leftovers) problems.push(`${q.name}: markup left over (${leftovers[0]})`)
    out[q.slug] = entry
  } catch (err) {
    problems.push(`${q.name}: ${err.message}`)
  }
}

if (only) {
  console.log(JSON.stringify(out, null, 1))
} else {
  const header = `// GENERATED by scripts/build-quest-details.mjs from the OSRS Wiki (${new Date().toISOString().slice(0, 10)}). Do not edit by hand: change the script and run it again.
// By quest slug: where it starts, its description (paragraphs), the items to bring, what the Wiki recommends, the enemies to defeat, and the requirements
// that are not a skill level or a quest. Lists are [{ t: text, d: depth }]. The text is the OSRS Wiki's (CC BY-NC-SA 3.0): pages that show it say so.
`
  fs.writeFileSync(outFile, `${header}export const QUEST_DETAILS = ${JSON.stringify(out)}\n`)
  console.log(`wrote ${Object.keys(out).length} quests to ${path.relative(process.cwd(), outFile)}`)
}
if (problems.length) console.log(`\n${problems.length} to check by hand:\n${problems.join('\n')}`)
