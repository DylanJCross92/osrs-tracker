// The pure parts of the Discord bot: checking that a request really came from Discord, the list of slash commands, reading what the person
// typed, and the shape of every reply. Nothing here touches the database or the network, so it is all tested directly (tests/server/discordBot.spec.js).
// The code that looks things up and answers is services/discordBot.service.js.

import crypto from 'node:crypto'
import { xpAtLevel, levelAtXp } from './xp.js'

const SITE = () => process.env.SITE_URL || 'https://tickgains.com'
export const GOLD = 0xd9af52
const MAX_AGE_SECONDS = 300

// ---------------------------------------------------------------------------------------------------------------------------------------
// Is this request from Discord?
// Discord signs every request with the application's key: the signature is over the timestamp header followed by the exact body bytes.
// ---------------------------------------------------------------------------------------------------------------------------------------

// The 12 bytes that turn a raw 32 byte Ed25519 public key into the DER form Node reads.
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex')

export function verifyDiscordRequest({ publicKey, signature, timestamp, rawBody, now = Date.now() }) {
  try {
    if (!/^[0-9a-f]{64}$/i.test(publicKey || '') || !/^[0-9a-f]{128}$/i.test(signature || '')) return false
    const sent = Number(timestamp)
    if (!Number.isFinite(sent) || Math.abs(now / 1000 - sent) > MAX_AGE_SECONDS) return false
    const key = crypto.createPublicKey({ key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKey, 'hex')]), format: 'der', type: 'spki' })
    return crypto.verify(null, Buffer.concat([Buffer.from(String(timestamp)), Buffer.from(rawBody)]), key, Buffer.from(signature, 'hex'))
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// The commands
// ---------------------------------------------------------------------------------------------------------------------------------------

export const SKILLS = [
  'Attack', 'Defence', 'Strength', 'Hitpoints', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking',
  'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecraft', 'Hunter', 'Construction', 'Sailing',
]

const STRING = 3
const INTEGER = 4
const SUB_COMMAND = 1
const choice = (name) => ({ name, value: name })
const clanOption = () => ({ type: STRING, name: 'clan', description: 'The clan name. Leave it out in a server the clan has connected.', required: false, autocomplete: true, max_length: 60 })
const playerOption = (description = 'The player. Leave it out to use yours (set with /me set).') => ({ type: STRING, name: 'player', description, required: false, max_length: 12 })

// What is sent to Discord to register the commands (scripts/registerDiscordCommands.js). A command that asks for a player and gets none uses the one
// the person linked with /me set. Required options must come before optional ones.
const DEFINITIONS = [
  {
    name: 'gains',
    description: 'XP gained today, this week or this month, with the top skills.',
    options: [
      playerOption(),
      { type: STRING, name: 'period', description: 'How far back (default: this week).', required: false, choices: [{ name: 'Today', value: 'day' }, { name: 'This week', value: 'week' }, { name: 'Last 30 days', value: 'month' }] },
      { type: STRING, name: 'skill', description: 'One skill, or Overall (default).', required: false, choices: ['Overall', ...SKILLS].map(choice) },
    ],
  },
  { name: 'stats', description: 'Levels, total XP and rank.', options: [playerOption()] },
  { name: 'plan', description: "A player's plan and goals from the Account Planner, with progress.", options: [playerOption()] },
  {
    name: 'wrapped',
    description: "A player's year in review: XP, levels, best day, streak and their playstyle.",
    options: [playerOption(), { type: INTEGER, name: 'year', description: 'The year (default: this year, or last year during January).', required: false, min_value: 2020, max_value: 2100 }],
  },
  { name: 'resolutions', description: "New year's resolutions: the hours max cape and more take, and if they fit in the year.", options: [playerOption()] },
  { name: 'price', description: 'The Grand Exchange price of an item, with how it has moved.', options: [{ type: STRING, name: 'item', description: 'The item name.', required: true, autocomplete: true, max_length: 100 }] },
  {
    name: 'xp',
    description: 'The XP to a level, and how long it takes at your recent pace.',
    options: [
      { type: STRING, name: 'skill', description: 'The skill.', required: true, choices: SKILLS.map(choice) },
      { type: INTEGER, name: 'level', description: 'The level to reach (default: 99).', required: false, min_value: 2, max_value: 126 },
      playerOption('The player, for the time it takes. Leave it out to use yours.'),
    ],
  },
  {
    name: 'quest',
    description: 'What a quest needs: skill levels, quests to finish first, other requirements and rewards.',
    options: [
      { type: STRING, name: 'quest', description: 'The quest name.', required: true, autocomplete: true, max_length: 100 },
      playerOption('A player to check the skill levels against. Leave it out to use yours, if you linked one.'),
    ],
  },
  {
    name: 'compare',
    description: 'Two players side by side.',
    options: [{ type: STRING, name: 'versus', description: 'The player to compare with.', required: true, max_length: 12 }, playerOption('The first player. Leave it out to use yours.')],
  },
  {
    name: 'clan',
    description: "A clan's top gainers, competition and bingo standings, and details.",
    options: [
      { type: SUB_COMMAND, name: 'top', description: "The clan's biggest XP gainers this week.", options: [clanOption()] },
      { type: SUB_COMMAND, name: 'competition', description: "The clan's competition: standings while it runs, results after.", options: [clanOption()] },
      { type: SUB_COMMAND, name: 'bingo', description: "The clan's bingo: how each team stands while it runs, the result after.", options: [clanOption()] },
      { type: SUB_COMMAND, name: 'info', description: 'Members, XP this week, who runs it and what is on.', options: [clanOption()] },
    ],
  },
  { name: 'invite', description: 'Share your TickGains invite link. Friends who join and claim their profile follow you back.', options: [playerOption('Your player. Leave it out to use yours (set with /me set).')] },
  {
    name: 'me',
    description: 'Link your player name, so the other commands work without typing it.',
    options: [
      { type: SUB_COMMAND, name: 'set', description: 'Link your player name.', options: [{ type: STRING, name: 'player', description: 'Your player name.', required: true, max_length: 12 }] },
      { type: SUB_COMMAND, name: 'show', description: 'See which player is linked.' },
      { type: SUB_COMMAND, name: 'clear', description: 'Forget your linked player.' },
    ],
  },
]

// Where the commands can be used: installed in a server (0) or on a person's own account (1), and in servers (0), in the bot's DMs (1) and in any
// other DM or group chat (2). Without this a command is shown in servers only.
export const COMMANDS = DEFINITIONS.map((c) => ({ ...c, integration_types: [0, 1], contexts: [0, 1, 2] }))

/** The command name, the subcommand if there is one, and the options as { name: value }. */
export function readInteraction(data) {
  const out = { command: data?.name || '', sub: null, options: {}, focused: null }
  let opts = data?.options || []
  if (opts[0]?.type === SUB_COMMAND) {
    out.sub = opts[0].name
    opts = opts[0].options || []
  }
  for (const o of opts) {
    out.options[o.name] = o.value
    if (o.focused) out.focused = { name: o.name, value: String(o.value ?? '') }
  }
  return out
}

/** A player name as the game allows one (letters, digits, spaces, hyphens and underscores, 1 to 12 long), or null. */
export function cleanPlayerName(raw) {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim()
  return /^[A-Za-z0-9 _-]{1,12}$/.test(name) ? name : null
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// Words and numbers
// ---------------------------------------------------------------------------------------------------------------------------------------

const trim = (s) => s.replace(/\.0+(?=[KMB]$)/, '').replace(/(\.\d)0(?=[KMB]$)/, '$1')

/** 2234905 -> "2.23M", 893300 -> "893K", 1900 -> "1.9K", 42 -> "42". */
export function compact(n) {
  if (!Number.isFinite(n)) return '-'
  const a = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (a >= 1e9) return trim(`${sign}${(a / 1e9).toFixed(2)}B`)
  if (a >= 1e6) return trim(`${sign}${(a / 1e6).toFixed(a >= 1e8 ? 0 : 2)}M`)
  if (a >= 1e3) return trim(`${sign}${(a / 1e3).toFixed(a >= 1e5 ? 0 : 1)}K`)
  return `${sign}${Math.round(a)}`
}
export const plus = (n) => (n > 0 ? `+${compact(n)}` : compact(n))
export const full = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : '-')
export const gp = (n) => (n == null ? '-' : `${full(n)} gp`)

export function percent(p) {
  if (p == null || !Number.isFinite(p)) return 'no change data'
  if (Math.abs(p) < 0.05) return '0%'
  return `${p > 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(Math.abs(p) >= 10 ? 0 : 1)}%`
}

/** A name safe to put in Discord's text: its formatting characters are escaped. */
export const escapeMd = (s) => String(s ?? '').replace(/([\\*_~`|>])/g, '\\$1')

/** A game day ('2026-12-23') as "Fri, Jan 9, 2027" (the same for everyone: it is the day, not a moment). */
const gameDayText = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
const stamp = (date, style) => `<t:${Math.floor(new Date(date).getTime() / 1000)}:${style}>`
export const PERIOD_TEXT = { day: 'today', week: 'this week', month: 'in the last 30 days' }
export const PERIOD_DAYS = { day: 1, week: 7, month: 30 }

const profileUrl = (username) => `${SITE()}/player/${encodeURIComponent(username)}`
const footer = { text: 'tickgains.com' }

// ---------------------------------------------------------------------------------------------------------------------------------------
// Replies. Each returns the body of a Discord message: { embeds: [...] }.
// ---------------------------------------------------------------------------------------------------------------------------------------

export function notice(text) {
  return { embeds: [{ description: text, color: GOLD }] }
}

/** The year new year's resolutions are for: next year from November on, else this one (the same rule as the page). */
export const resolutionsYear = (now = new Date()) => now.getFullYear() + (now.getMonth() >= 10 ? 1 : 0)

/** The invite link for a player: opens the head-to-head with them and, once a friend signs up and claims a profile, connects the two. */
export const inviteLink = (player) => `${SITE()}/invite/${encodeURIComponent(player.username)}${player.mode === 'hardcore' ? '?world=hardcore' : ''}`

/** /invite: a message to post in a channel. `weekXp` is the player's XP gained this week, when known. */
export function inviteReply(player, { weekXp = 0 } = {}) {
  const name = escapeMd(player.displayName)
  const url = inviteLink(player)
  const e = {
    color: GOLD,
    url,
    footer,
    title: `${player.displayName} invited you to TickGains`,
    description: `${name} tracks their Old School RuneScape gains on TickGains. Open the link to see how you stack up${weekXp > 0 ? `, ${name} gained **${compact(weekXp)} XP** this week` : ''}. Create a free account and claim your profile and you follow each other.\n\n[Join ${name} on TickGains](${url})`,
  }
  if (weekXp > 0) e.image = { url: `${SITE()}/api/players/${encodeURIComponent(player.username)}/challenge/image.png${player.mode === 'hardcore' ? '?mode=hardcore' : ''}` }
  return { embeds: [e] }
}

/** /resolutions: a link to the page, opened on the player when there is one. The hours are worked out on the page, from the planner. */
export function resolutionsReply(player = null, { now = new Date(), saved = null } = {}) {
  const year = resolutionsYear(now)
  const name = player?.displayName ? cleanPlayerName(player.displayName) : null
  const url = `${SITE()}/resolutions${name ? `?u=${encodeURIComponent(name)}` : ''}`
  if (name && saved?.summary?.rows?.length) return savedResolutionsReply(name, saved, { year, fallbackUrl: url })
  const e = {
    color: GOLD,
    url,
    footer,
    title: name ? `${escapeMd(name)}'s ${year} OSRS resolutions` : `Your ${year} OSRS resolutions`,
    image: { url: `${SITE()}/api/og/resolutions.png?v=${year}` },
    description: `Pick your goals, say how many hours a week you play, and see if they fit in ${year}. Free, no sign-up.\n\n[Work out my resolutions](${url})`,
    fields: [
      { name: 'Pick from', value: 'Max cape · Quest cape · Combat maxed · Every skill to 90 or 80 · 2,000 or 2,200 total · 99 in any one skill', inline: false },
      { name: 'You get', value: 'The hours each one takes from your real stats, the month you would finish, and the hours a week you would need to finish by 31 December.', inline: false },
    ],
  }
  return { embeds: [e] }
}

/** The link's goals (and the player) as the picture's query, or '' when the link has no goals. */
function pictureQuery(query, name) {
  const p = new URLSearchParams(query || '')
  const goals = p.get('r')
  if (!goals) return ''
  return `u=${encodeURIComponent(p.get('u') || name)}&r=${goals.split(',').map(encodeURIComponent).join(',')}`
}

/** The resolutions someone saved on the site, as that page worded them when they were saved (the page itself always works the answer out fresh). */
function savedResolutionsReply(name, saved, { year, fallbackUrl }) {
  const url = saved.query ? `${SITE()}/resolutions?${saved.query}` : fallbackUrl
  const rows = saved.summary.rows
  const goalYear = saved.year || year
  // What the person wants to achieve, and nothing about dates or whether it fits (that is on the page, worked out fresh from their stats).
  const lines = rows.slice(0, 12).map((r) => `• **${escapeMd(r.title)}**`)
  const e = {
    color: GOLD,
    url,
    footer,
    title: `${escapeMd(name)}'s ${goalYear} OSRS resolutions`,
    // The picture people post: their goals with the skill icons, drawn from the same link.
    ...(pictureQuery(saved.query, name) ? { image: { url: `${SITE()}/api/og/resolutions-me.png?${pictureQuery(saved.query, name)}` } } : {}),
    description: `${rows.length} ${rows.length === 1 ? 'resolution' : 'resolutions'} for ${goalYear}\n\n${lines.join('\n')}\n\n[See the hours and dates on TickGains](${url})`.slice(0, 3800),
  }
  return { embeds: [e] }
}

/** /gains. `data` is cards.service getWeeklyCardData(). */
export function gainsReply(data, { cacheBust = Date.now() } = {}) {
  const name = escapeMd(data.displayName)
  const when = PERIOD_TEXT[data.period] || 'this week'
  const embed = { color: GOLD, url: profileUrl(data.username), footer }
  if (data.skill === 'Overall') {
    embed.title = `${data.displayName}: ${plus(data.xpGained)} XP ${when}`
    if (data.xpGained > 0 && data.topSkills?.length) {
      embed.description = data.topSkills
        .map((s) => `**${s.skill}** ${plus(s.xp)} XP${s.levelEnd > s.levelStart ? ` (level ${s.levelStart} → ${s.levelEnd})` : ''}`)
        .join('\n')
    } else {
      embed.description = `No XP gained ${when} yet, ${name}.`
    }
    embed.fields = [{ name: 'Overall', value: `Level ${data.overallLevel ?? '-'} · ${compact(data.overallXp)} XP`, inline: true }]
  } else {
    embed.title = `${data.displayName}: ${plus(data.xpGained)} ${data.skill} XP ${when}`
    const lines = [`Level ${data.level}${data.levelGained > 0 ? ` (up ${data.levelGained} from ${data.levelStart})` : ''} · ${compact(data.totalXp)} XP`]
    if (data.rankGained) lines.push(`Rank ${data.rankGained > 0 ? 'up' : 'down'} ${full(Math.abs(data.rankGained))} places`)
    if (data.level < 99) lines.push(`${compact(Math.max(0, xpAtLevel(data.level + 1) - data.totalXp))} XP to level ${data.level + 1}`)
    embed.description = lines.join('\n')
  }
  embed.image = { url: `${SITE()}/api/players/${encodeURIComponent(data.username)}/card/weekly/image.png?skill=${encodeURIComponent(data.skill)}&period=${data.period}&v=${cacheBust}` }
  return { embeds: [embed] }
}

const ABBREV = {
  Attack: 'Att', Defence: 'Def', Strength: 'Str', Hitpoints: 'HP', Ranged: 'Rng', Prayer: 'Pray', Magic: 'Mag', Cooking: 'Cook', Woodcutting: 'WC',
  Fletching: 'Fletch', Fishing: 'Fish', Firemaking: 'FM', Crafting: 'Craft', Smithing: 'Smith', Mining: 'Mine', Herblore: 'Herb', Agility: 'Agil',
  Thieving: 'Thief', Slayer: 'Slay', Farming: 'Farm', Runecraft: 'RC', Hunter: 'Hunt', Construction: 'Con', Sailing: 'Sail',
}

/** The skill levels as a block of text, four to a row. */
export function levelGrid(skills) {
  const cells = SKILLS.map((s) => `${(ABBREV[s] || s).padEnd(6)}${String(skills?.[s]?.level ?? '-').padStart(3)}`)
  const rows = []
  for (let i = 0; i < cells.length; i += 4) rows.push(cells.slice(i, i + 4).join('  '))
  return '```\n' + rows.join('\n') + '\n```'
}

/** /stats. */
export function statsReply(player, snap) {
  const rank = snap.overallRank > 0 ? ` · rank ${full(snap.overallRank)}` : ''
  return {
    embeds: [
      {
        color: GOLD,
        title: player.displayName,
        url: profileUrl(player.username),
        description: `**Overall ${snap.overallLevel}** · ${full(snap.overallXp)} XP${rank}\n${levelGrid(snap.skills)}`,
        fields: [{ name: 'Updated', value: stamp(snap.capturedAt, 'R'), inline: true }],
        footer,
      },
    ],
  }
}

const bar = (percent) => {
  const filled = Math.round(Math.min(Math.max(percent, 0), 100) / 10)
  return '▰'.repeat(filled) + '▱'.repeat(10 - filled)
}
const MAX_NEXT = 6
const planLine = (p) => `**${escapeMd(p.name)}**${p.count ? ` · ${p.percent}% · ${p.reached} of ${p.count} goals` : ''}`

/**
 * /plan. `data` is goals.service profileGoals(): { goals, plan, plans }, only what the owner shows on their profile. The headline is the plan the profile
 * features. The goal list is that of the profile's goal plan (which may be another plan: only it has its goals public one by one), not yet reached first.
 */
export function planReply(player, data) {
  const goals = data?.goals || []
  const plans = data?.plans || []
  const url = `${profileUrl(player.username)}?tab=goals`
  if (!goals.length && !plans.length) {
    return notice(`${escapeMd(player.displayName)} has no plan or goals shown on their profile. Build one in the [Account Planner](${SITE()}/planner) and turn on **Show this plan on my profile**.`)
  }
  const head = plans.find((p) => p.inHeader) || data?.plan || null
  const goalPlan = plans.find((p) => p.isGoal)
  const open = goals.filter((g) => !g.reached).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.percent - a.percent)
  const done = goals.filter((g) => g.reached).sort((a, b) => new Date(b.reachedAt || 0) - new Date(a.reachedAt || 0))
  const embed = { color: GOLD, url, footer: { text: 'Make your own at tickgains.com/planner' } }
  embed.title = `${player.displayName}: ${head?.name || 'Goals'}`
  embed.description = head ? `**${head.percent}%** done · ${head.reached} of ${head.count} goals reached` : `${done.length} of ${goals.length} goals reached`
  const fields = []
  const from = goalPlan && goalPlan.name !== head?.name ? ` in ${escapeMd(goalPlan.name)}` : ''
  if (open.length) {
    const lines = open.slice(0, MAX_NEXT).map((g) => `**${g.title}** ${bar(g.percent)} ${g.percent}%\n${compact(g.remainingXp)} XP to go${g.pinned ? ' · pinned' : ''}`)
    if (open.length > MAX_NEXT) lines.push(`and ${open.length - MAX_NEXT} more`)
    fields.push({ name: `Next up${from}`, value: lines.join('\n'), inline: false })
  }
  if (done.length) {
    const names = done.slice(0, 3).map((g) => `✓ ${g.title}`)
    if (done.length > 3) names.push(`and ${done.length - 3} more`)
    fields.push({ name: `Reached${open.length ? '' : from} (${done.length})`, value: names.join('\n'), inline: false })
  }
  if (plans.length > 1 || (plans.length === 1 && !head)) {
    fields.push({ name: 'Plans shown', value: plans.slice(0, 5).map(planLine).join('\n') + (plans.length > 5 ? `\nand ${plans.length - 5} more` : ''), inline: false })
  }
  embed.fields = fields
  return { embeds: [embed] }
}

/** /wrapped. `data` is wrapped.service getWrapped(): the year in numbers. */
export function wrappedReply(data, { cacheBust = Date.now() } = {}) {
  const e = { color: GOLD, url: `${profileUrl(data.username)}/wrapped?year=${data.year}`, footer }
  e.title = `${data.displayName}: ${data.year} Wrapped${data.complete ? '' : ' so far'}`
  e.description = data.persona ? `**${data.persona.title}**\n${data.persona.line}` : `Their ${data.year} in numbers.`
  const day = (d) => stamp(`${d}T12:00:00Z`, 'D')
  const fields = [
    { name: 'XP gained', value: `${compact(data.totalXp)} XP`, inline: true },
    { name: 'Levels gained', value: data.totalLevel ? `${data.levelsGained} (total ${data.totalLevel.start} → ${data.totalLevel.end})` : String(data.levelsGained ?? '-'), inline: true },
    { name: 'Active days', value: `${data.activeDays} of ${data.trackedDays} tracked`, inline: true },
  ]
  if (data.bestDay) fields.push({ name: 'Best day', value: `${compact(data.bestDay.xp)} XP${data.bestDay.skill ? ` in ${data.bestDay.skill}` : ''}\n${day(data.bestDay.day)}`, inline: true })
  if (data.streak?.days > 1) fields.push({ name: 'Longest streak', value: `${data.streak.days} days`, inline: true })
  if (data.busiestMonth?.xp > 0) fields.push({ name: 'Busiest month', value: `${data.busiestMonth.label} · ${compact(data.busiestMonth.xp)} XP`, inline: true })
  const top = (data.skills || []).slice(0, 3)
  if (top.length) {
    fields.push({
      name: 'Top skills',
      value: top.map((s) => `**${s.skill}** ${compact(s.xp)} XP (${Math.round(s.share * 100)}%)${s.levelEnd > s.levelStart ? ` · ${s.levelStart} → ${s.levelEnd}` : ''}`).join('\n'),
      inline: false,
    })
  }
  const nines = (data.ninetyNines || []).map((n) => `${n.skill} ${day(n.day)}`)
  if (data.maxed) fields.push({ name: 'Maxed', value: 'Every skill is 99.', inline: false })
  else if (nines.length) fields.push({ name: `99s this year (${nines.length})`, value: nines.slice(0, 5).join('\n') + (nines.length > 5 ? `\nand ${nines.length - 5} more` : ''), inline: false })
  e.fields = fields
  e.image = { url: `${SITE()}/api/players/${encodeURIComponent(data.username)}/wrapped/image.png?shape=wide&year=${data.year}&v=${cacheBust}` }
  return { embeds: [e] }
}

/** /price. `item` is one row of ge.service getItemIndex(). */
export function priceReply(item, updatedAt) {
  const fields = [
    { name: 'Buy', value: gp(item.high), inline: true },
    { name: 'Sell', value: gp(item.low), inline: true },
    { name: 'Margin after tax', value: item.margin == null ? '-' : gp(item.margin), inline: true },
    { name: 'Moved', value: `1 day ${percent(item.change1)}\n7 days ${percent(item.change7)}\n30 days ${percent(item.change30)}`, inline: true },
    { name: 'Traded a day', value: full(item.volume), inline: true },
    { name: 'Buy limit', value: item.limit ? `${full(item.limit)} per 4 hours` : '-', inline: true },
  ]
  return {
    embeds: [
      {
        color: GOLD,
        title: item.name,
        url: `${SITE()}/items/${item.slug}`,
        description: `${item.members ? 'Members item' : 'Free to play item'}${updatedAt ? ` · prices ${stamp(updatedAt, 'R')}` : ''}`,
        fields,
        footer,
      },
    ],
  }
}

/** /xp. `totalXp` and `pace` (from utils/xpPace.js skillPace) are optional: without a player it only says what the level takes. */
export function xpReply({ skill, level, player = null, totalXp = null, pace = null, now = Date.now() }) {
  const target = xpAtLevel(level)
  const link = `${SITE()}/calculators/${skill.toLowerCase()}`
  const embed = { color: GOLD, url: link, footer }
  if (totalXp == null) {
    embed.title = `${skill}: level ${level}`
    embed.description = `Level ${level} ${skill} is **${full(target)} XP** in total.\nLink your player with \`/me set\` and this shows how long it takes you.`
  } else {
    const left = target - totalXp
    embed.title = `${player.displayName}: ${skill} to level ${level}`
    if (left <= 0) {
      embed.description = `Already there: ${full(totalXp)} XP, level ${levelAtXp(totalXp, true)}.`
    } else {
      const lines = [`**${full(left)} XP** to go (${full(totalXp)} of ${full(target)}).`]
      if (pace?.perDay > 0 && pace.dateKey && pace.days < 730) {
        const when = pace.offset <= 0 ? 'today' : pace.offset === 1 ? 'tomorrow' : `in ${pace.offset} days`
        lines.push(`At the pace you have been training (about ${compact(pace.perDay)} XP a day this week) you reach it around **${gameDayText(pace.dateKey)}**, ${when}.`)
      } else if (pace?.notTrained) {
        lines.push(`You have not trained ${skill} in the last few days, so there is no pace to work it out from.`)
      } else if (pace?.perDay > 0) {
        lines.push('At your pace that is more than two years away.')
      } else if (pace) {
        lines.push('No XP in this skill in the last week, so there is no pace to work it out from.')
      } else {
        lines.push('I have not tracked them for long enough to work out a pace yet.')
      }
      embed.description = lines.join('\n')
    }
  }
  embed.fields = [{ name: 'Fastest ways to train', value: `[${skill} calculator](${link})`, inline: false }]
  return { embeds: [embed] }
}

/** /compare. Each side is { player, snap, week } with `week` the xp gained in the last 7 days (or null). */
export function compareReply(a, b) {
  let aAhead = 0
  let bAhead = 0
  for (const s of SKILLS) {
    const x = a.snap.skills?.[s]?.xp ?? 0
    const y = b.snap.skills?.[s]?.xp ?? 0
    if (x > y) aAhead++
    else if (y > x) bAhead++
  }
  const side = ({ player, snap, week }) =>
    [`Level **${snap.overallLevel}**`, `${compact(snap.overallXp)} XP`, snap.overallRank > 0 ? `Rank ${full(snap.overallRank)}` : null, week == null ? null : `${plus(week)} XP this week`].filter(Boolean).join('\n')
  const lead = aAhead === bAhead ? `Level on skills: ${aAhead} each.` : `${escapeMd(aAhead > bAhead ? a.player.displayName : b.player.displayName)} leads in ${Math.max(aAhead, bAhead)} of ${SKILLS.length} skills (${aAhead} to ${bAhead}).`
  return {
    embeds: [
      {
        color: GOLD,
        title: `${a.player.displayName} vs ${b.player.displayName}`,
        url: `${SITE()}/compare/${encodeURIComponent(a.player.username)}/${encodeURIComponent(b.player.username)}`,
        description: lead,
        fields: [
          { name: a.player.displayName, value: side(a), inline: true },
          { name: b.player.displayName, value: side(b), inline: true },
        ],
        footer,
      },
    ],
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// Looking for an item by what someone typed
// ---------------------------------------------------------------------------------------------------------------------------------------

/** Up to `limit` quests whose names match, best first: the exact name, names that start with the text, then names that contain it. */
export function matchQuests(pages, text, limit = 25) {
  const q = String(text || '').trim().toLowerCase()
  if (!q) return []
  const starts = []
  const has = []
  for (const p of pages) {
    const n = p.name.toLowerCase()
    if (n === q || p.slug === q) starts.unshift(p)
    else if (n.startsWith(q) || n.replace(/^(the|a) /, '').startsWith(q)) starts.push(p)
    else if (n.includes(q)) has.push(p)
  }
  return [...starts, ...has].slice(0, limit)
}

/** The quest someone meant: the exact name first, else the best match. */
export function findQuest(pages, text) {
  return matchQuests(pages, text, 1)[0] || null
}

const FIELD_MAX = 1000
const fit = (lines, max = FIELD_MAX) => {
  let out = ''
  for (let i = 0; i < lines.length; i++) {
    const next = out ? `${out}\n${lines[i]}` : lines[i]
    if (next.length > max) return `${out}\n+${lines.length - i} more`
    out = next
  }
  return out
}

/**
 * /quest. `page` is one entry of questPages(). With `levels` (the player's level in each skill, { Magic: 70 }) every skill level is marked as met or
 * not. Quest progress is not known, only levels, and the reply says so.
 */
export function questReply(page, { player, levels } = {}) {
  const has = (skill) => (levels ? Number(levels[skill]) || 0 : null)
  const row = (r) => {
    if (!levels) return `**${r.level}** ${r.skill}`
    const mine = has(r.skill)
    return mine >= r.level ? `✅ **${r.level}** ${r.skill}` : `❌ **${r.level}** ${r.skill} (you: ${mine || '-'})`
  }
  const facts = [page.difficulty, page.kind === 'miniquest' ? 'Miniquest' : null, page.members ? 'Members' : 'Free to play', page.length, page.timeText ? `about ${page.timeText}` : null].filter(Boolean)
  const fields = []
  fields.push({ name: 'Skill levels', value: page.own?.length ? fit(page.own.map(row)) : 'None', inline: false })
  if (page.before?.length) {
    const names = page.before.map((b) => b.name)
    const shown = names.slice(0, 12).join(', ')
    fields.push({ name: `Quests to finish first (${names.length})`, value: fit([names.length > 12 ? `${shown} and ${names.length - 12} more` : shown]), inline: false })
    const extra = (page.chain?.levels || []).filter((c) => (page.own || []).find((o) => o.skill === c.skill)?.level !== c.level)
    if (extra.length) fields.push({ name: 'Skill levels for the whole chain', value: fit([extra.map(row).join(' · ')]), inline: false })
  }
  const other = [...(page.qpReq ? [`${page.qpReq} quest points`] : []), ...(page.other || [])]
  if (other.length) fields.push({ name: 'Also needed', value: fit(other.map((t) => `• ${t}`)), inline: false })
  if (page.combat) fields.push({ name: 'Recommended combat', value: `${page.combat}${page.combatGuess ? ' (estimate)' : ''}`, inline: true })
  const rewards = [...(page.rewards || []).map((r) => r.text), ...(page.lamps || []).map((l) => `${l.text} lamp${l.skills ? ` (${l.skills})` : ''}`), ...(page.qp ? [`${page.qp} quest point${page.qp === 1 ? '' : 's'}`] : [])]
  if (rewards.length) fields.push({ name: 'Rewards', value: fit(rewards.map((t) => `• ${t}`)), inline: false })
  const lines = [facts.join(' · ')]
  if (page.start) lines.push(`**Start:** ${page.start}`)
  const text = levels && player ? `Skill levels checked against ${player.displayName}. Quest progress is not tracked, only levels. tickgains.com` : 'tickgains.com'
  return {
    embeds: [{ color: GOLD, title: page.name, url: `${SITE()}${page.path}`, description: lines.join('\n').slice(0, 1500), fields, footer: { text } }],
  }
}

/** Up to `limit` items whose names match, best first: names that start with the text, then names that contain it. Only items with a price. */
export function matchItems(items, text, limit = 25) {
  const q = String(text || '').trim().toLowerCase()
  if (!q) return []
  const starts = []
  const has = []
  for (const it of items) {
    if (it.price == null) continue
    const n = it.name.toLowerCase()
    if (n === q) starts.unshift(it)
    else if (n.startsWith(q)) starts.push(it)
    else if (n.includes(q)) has.push(it)
    if (starts.length >= limit) break
  }
  return [...starts, ...has].slice(0, limit)
}

/** The item someone meant: an exact name or address first, else the best match. */
export function findItem(items, text) {
  const q = String(text || '').trim().toLowerCase()
  return items.find((i) => i.price != null && (i.name.toLowerCase() === q || i.slug === q)) || matchItems(items, q, 1)[0] || null
}
