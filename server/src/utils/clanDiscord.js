import { formatXp } from './format.js'
import { gainUnit, metricLabel, nobodyText } from './competitions.js'

// What a clan posts into its Discord channel, and the rules around it. Pure: nothing here touches the database or the network
// (services/clanDiscord.service.js does), so it is all tested directly (tests/server/clanDiscord.spec.js).

const GOLD = 0xd9af52
const SITE = () => process.env.SITE_URL || 'https://tickgains.com'

// ---------------------------------------------------------------------------------------------------------------------------------------
// The webhook
// ---------------------------------------------------------------------------------------------------------------------------------------

const WEBHOOK_RE = /^https:\/\/(?:(?:www|ptb|canary)\.)?discord(?:app)?\.com\/api(?:\/v\d+)?\/webhooks\/(\d{5,25})\/([\w-]{20,200})\/?$/

/**
 * The id and token inside a pasted webhook URL, or null when it is not a Discord webhook address. Only these two parts are kept: every request
 * is built from them on a fixed Discord address, so a pasted address can never make the server call somewhere else.
 */
export function parseWebhookUrl(text) {
  const m = String(text ?? '').trim().match(WEBHOOK_RE)
  return m ? { id: m[1], token: m[2] } : null
}

/** How a stored webhook is kept: "id/token". */
export const packWebhook = ({ id, token }) => `${id}/${token}`
export function unpackWebhook(packed) {
  const m = String(packed ?? '').match(/^(\d{5,25})\/([\w-]{20,200})$/)
  return m ? { id: m[1], token: m[2] } : null
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// What to post
// ---------------------------------------------------------------------------------------------------------------------------------------

export const SETTING_KEYS = ['competitions', 'milestones', 'weekly', 'calendar']
export const DEFAULT_SETTINGS = { competitions: true, milestones: true, weekly: true, calendar: true }

/** The on/off choices, each kept as it was unless the body says true or false. */
export function cleanSettings(body, current = DEFAULT_SETTINGS) {
  const out = {}
  for (const k of SETTING_KEYS) out[k] = typeof body?.[k] === 'boolean' ? body[k] : current?.[k] !== false
  return out
}

/** Which setting an event kind belongs to. */
export const settingOf = (kind) => (kind.startsWith('competition') || kind.startsWith('bingo') ? 'competitions' : kind === 'milestone' ? 'milestones' : kind === 'weekly' ? 'weekly' : kind.startsWith('calendar') ? 'calendar' : null)

// ---------------------------------------------------------------------------------------------------------------------------------------
// Milestones
// ---------------------------------------------------------------------------------------------------------------------------------------

const MAX_XP = 200_000_000
const skillsOf = (snap) => Object.entries(snap?.skills || {}).filter(([name]) => name !== 'Overall')

/**
 * What a player achieved between two hiscores checks: reached 99 in a skill, reached 200m xp in one, or got every skill to 99 (maxed).
 * `prev` and `next` are { skills: { Mining: { xp, level } } }. Nothing without a previous check (a brand new player's 99s are old news).
 */
export function detectMilestones(prev, next) {
  if (!prev?.skills || !next?.skills) return []
  const out = []
  for (const [skill, now] of skillsOf(next)) {
    const before = prev.skills[skill]
    if (!before) continue
    if (Number(before.level) < 99 && Number(now.level) >= 99) out.push({ type: '99', skill })
    if (Number(before.xp) < MAX_XP && Number(now.xp) >= MAX_XP) out.push({ type: '200m', skill })
  }
  const all99 = (s) => {
    const list = skillsOf(s)
    return list.length > 0 && list.every(([, v]) => Number(v.level) >= 99)
  }
  if (!all99(prev) && all99(next)) out.push({ type: 'maxed', skill: null })
  return out
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// The messages
// ---------------------------------------------------------------------------------------------------------------------------------------

const clanUrl = (clan) => `${SITE()}/clans/${encodeURIComponent(clan.slug)}`
const embed = (clan, fields) => ({ embeds: [{ color: GOLD, url: clanUrl(clan), footer: { text: `${clan.name} on TickGains` }, ...fields }] })
const cut = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)
// A player's name cannot start a mention or break formatting.
const safe = (name) => String(name ?? '').replace(/[*_`~|>\\@#]/g, '')
const stamp = (d, style = 'f') => `<t:${Math.floor(new Date(d).getTime() / 1000)}:${style}>`
const gainText = (n) => `+${formatXp(n)}`
// A competition's gain: XP bare (as the weekly lines are), an activity with its unit ("+12 kills").
const raceGain = (c, n) => (c.metric === 'activity' ? `+${formatXp(n)} ${gainUnit(c, n)}` : gainText(n))
const winsLine = (c) => (c.metric === 'activity' ? `Most **${metricLabel(c)}** wins.` : `Most **${metricLabel(c)}** gained wins.`)

export function testMessage(clan) {
  return embed(clan, { title: 'TickGains is connected', description: `This channel will get updates for **${safe(clan.name)}**: competitions starting and finishing, 99s and 200m XP, and a weekly recap. You can change what is posted, or disconnect, on the clan page.` })
}

export function competitionStartedMessage(clan, c) {
  return embed(clan, {
    title: `${c.title} has started`,
    description: `${winsLine(c)} It ends ${stamp(c.endsAt)} (${stamp(c.endsAt, 'R')}).`,
    url: `${SITE()}/competitions/${c.id}`,
  })
}

export function competitionFinishedMessage(clan, c, results) {
  const rows = (results || []).filter((r) => !r.pending).slice(0, 5)
  const medals = ['🥇', '🥈', '🥉']
  const lines = rows.map((r, i) => `${medals[i] || `**${r.rank}.**`} **${safe(r.displayName)}** ${raceGain(c, r.gain)}`)
  const winners = rows.filter((r) => r.rank === 1 && r.gain > 0)
  return embed(clan, {
    title: `${c.title} is over`,
    description: winners.length ? lines.join('\n') : `${nobodyText(c)} this time.`,
    fields: [{ name: 'Measured', value: metricLabel(c), inline: true }, { name: 'Entrants', value: String(c.entrants ?? (results || []).length), inline: true }],
    url: `${SITE()}/competitions/${c.id}`,
  })
}

/** A calendar event about to start. `e` is { title, kind, startsAt, endsAt, location, description } (times as ISO text or milliseconds). Discord shows the times in each reader's own time zone. */
export function calendarReminderMessage(clan, e) {
  const where = e.location ? `\n**Where:** ${safe(e.location)}` : ''
  const note = e.description ? `\n\n${cut(safe(e.description), 600)}` : ''
  return embed(clan, {
    title: `${safe(e.title)} starts ${stamp(e.startsAt, 'R')}`,
    description: `${stamp(e.startsAt, 'F')}${e.endsAt ? ` to ${stamp(e.endsAt, 't')}` : ''}${where}${note}`,
    url: `${clanUrl(clan)}?tab=calendar`,
  })
}

// Bingo. These follow the "competitions" switch: someone who wants competition updates wants these too.
const bingoUrl = (clan, b) => `${clanUrl(clan)}/bingo/${b.id}`

export function bingoStartedMessage(clan, b) {
  return embed(clan, {
    title: `${b.title} has started`,
    description: `A ${b.size}×${b.size} board, ${b.mode === 'solo' ? 'everyone for themselves' : 'played in teams'}. Fill the whole board first, or have the most tiles when it ends ${stamp(b.endsAt)} (${stamp(b.endsAt, 'R')}).`,
    url: bingoUrl(clan, b),
  })
}

/** Tiles teams completed in one bingo (each { team, tile }), oldest first, as one message. */
export function bingoTilesMessage(clan, b, items) {
  const lines = items.slice(0, MAX_LINES).map((e) => `**${safe(e.team)}** completed ${safe(e.tile)}`)
  const more = items.length - lines.length
  return embed(clan, { title: b.title, description: cut(lines.join('\n') + (more > 0 ? `\nand ${more} more` : ''), 3800), url: bingoUrl(clan, b) })
}

export function bingoFinishedMessage(clan, b) {
  const medals = ['🥇', '🥈', '🥉']
  const rows = (b.results || []).slice(0, 5)
  const lines = rows.map((r, i) => `${medals[i] || `**${r.rank}.**`} **${safe(r.name)}** ${r.blackout ? 'filled the board' : `${r.tiles} ${r.tiles === 1 ? 'tile' : 'tiles'}`}`)
  return embed(clan, { title: `${b.title} is over`, description: b.winner ? lines.join('\n') : 'Nobody completed a tile this time.', url: bingoUrl(clan, b) })
}

const MILESTONE_LINE = {
  '99': (e) => `**${safe(e.name)}** reached 99 ${e.skill}`,
  '200m': (e) => `**${safe(e.name)}** reached 200m ${e.skill} XP`,
  maxed: (e) => `**${safe(e.name)}** maxed: every skill is 99 now`,
}
const MAX_LINES = 15

/** A group of milestones (each { name, type, skill }) as one message, the biggest first, with "and N more" past a screenful. */
export function milestonesMessage(clan, items) {
  const order = { maxed: 0, '200m': 1, '99': 2 }
  const sorted = [...items].sort((a, b) => order[a.type] - order[b.type])
  const lines = sorted.slice(0, MAX_LINES).map((e) => MILESTONE_LINE[e.type](e))
  const more = sorted.length - lines.length
  return embed(clan, { title: items.length === 1 ? 'A milestone' : 'Milestones', description: cut(lines.join('\n') + (more > 0 ? `\nand ${more} more` : ''), 3800) })
}

/** The week's recap: the most XP gained, and how many were active. `top` is [{ displayName, gain }], best first. */
export function weeklyRecapMessage(clan, { top, total, active, members }) {
  const lines = top.slice(0, 5).map((r, i) => `**${i + 1}.** ${safe(r.displayName)} ${gainText(r.gain)}`)
  return embed(clan, {
    title: 'The week in the clan',
    description: lines.length ? lines.join('\n') : 'Nobody gained XP this week.',
    fields: [
      { name: 'Total gained', value: formatXp(total), inline: true },
      { name: 'Active', value: `${active} of ${members}`, inline: true },
    ],
  })
}

/** Splits the waiting events into the messages to send: competitions each on their own, milestones together, a recap on its own. */
export function messagesFor(clan, events) {
  const out = []
  const milestones = []
  const bingoTiles = []
  for (const ev of events) {
    const p = ev.payload || {}
    if (ev.kind === 'competition_started') out.push({ ids: [ev.id], body: competitionStartedMessage(clan, p) })
    else if (ev.kind === 'competition_finished') out.push({ ids: [ev.id], body: competitionFinishedMessage(clan, p, p.results) })
    else if (ev.kind === 'weekly') out.push({ ids: [ev.id], body: weeklyRecapMessage(clan, p) })
    else if (ev.kind === 'calendar_reminder') out.push({ ids: [ev.id], body: calendarReminderMessage(clan, p) })
    else if (ev.kind === 'bingo_started') out.push({ ids: [ev.id], body: bingoStartedMessage(clan, p) })
    else if (ev.kind === 'bingo_finished') out.push({ ids: [ev.id], body: bingoFinishedMessage(clan, p) })
    else if (ev.kind === 'bingo_tile') bingoTiles.push(ev)
    else if (ev.kind === 'milestone') milestones.push(ev)
    else out.push({ ids: [ev.id], body: null }) // an unknown kind is dropped
  }
  // One message per bingo for the tiles that landed since the last post.
  const byBingo = new Map()
  for (const ev of bingoTiles) byBingo.set(ev.payload.id, [...(byBingo.get(ev.payload.id) || []), ev])
  for (const list of byBingo.values()) out.push({ ids: list.map((e) => e.id), body: bingoTilesMessage(clan, list[0].payload, list.map((e) => e.payload)) })
  if (milestones.length) out.push({ ids: milestones.map((e) => e.id), body: milestonesMessage(clan, milestones.map((e) => e.payload)) })
  return out
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// The /clan commands (services/discordBot.service.js looks things up; these only shape the reply)
// ---------------------------------------------------------------------------------------------------------------------------------------

/** /clan top: the week's biggest gainers. `members` come best first, each { displayName, username, weekGain }. */
export function clanTopReply(clan, members) {
  const medals = ['🥇', '🥈', '🥉']
  const gains = members.filter((m) => m.weekGain > 0).slice(0, 10)
  return embed(clan, {
    title: `${clan.name}: top gainers this week`,
    description: gains.length ? gains.map((m, i) => `${medals[i] || `**${i + 1}.**`} **${safe(m.displayName)}** ${gainText(m.weekGain)}`).join('\n') : 'Nobody has gained XP in the last 7 days.',
  })
}

/** /clan info. `info` is { members, owner, mods: [name], weekTotal, active, competition: { title, status } | null }. */
export function clanInfoReply(clan, info) {
  const fields = [
    { name: 'Members', value: String(info.members), inline: true },
    { name: 'XP this week', value: info.weekTotal > 0 ? gainText(info.weekTotal) : '-', inline: true },
    { name: 'Active', value: `${info.active} of ${info.members}`, inline: true },
  ]
  if (info.clanChat) fields.push({ name: 'Clan chat', value: safe(info.clanChat), inline: true })
  if (info.homeworld) fields.push({ name: 'Homeworld', value: `World ${info.homeworld}`, inline: true })
  if (info.owner) fields.push({ name: 'Owner', value: safe(info.owner), inline: true })
  if (info.mods?.length) fields.push({ name: info.mods.length === 1 ? 'Moderator' : 'Moderators', value: cut(info.mods.map(safe).join(', '), 300), inline: true })
  if (info.competition) fields.push({ name: info.competition.status === 'running' ? 'Competition on now' : 'Next competition', value: safe(info.competition.title), inline: false })
  return embed(clan, { title: clan.name, description: clan.description ? cut(safe(clan.description), 300) : undefined, fields })
}

/**
 * /clan bingo: how the teams stand. `b` is { id, title, status, startsAt, endsAt, size, mode, winner, teams: [{ name, rank, tiles, lines, blackout, xp, kills }] },
 * the teams best first.
 */
export function clanBingoReply(clan, b) {
  const link = `${SITE()}/clans/${clan.slug}/bingo/${b.id}`
  const total = b.size * b.size
  if (b.status === 'scheduled') return embed(clan, { title: `${b.title} starts soon`, description: `A ${b.size}×${b.size} bingo. It starts ${stamp(b.startsAt)} (${stamp(b.startsAt, 'R')}).`, url: link })
  const medals = ['🥇', '🥈', '🥉']
  const rows = b.teams.slice(0, 10).map((t) => {
    const bits = [`${t.tiles}/${total} tiles`]
    if (t.lines) bits.push(`${t.lines} ${t.lines === 1 ? 'line' : 'lines'}`)
    if (t.xp) bits.push(`${formatXp(t.xp)} XP`)
    if (t.kills) bits.push(`${t.kills.toLocaleString('en-US')} kills`)
    return `${medals[t.rank - 1] && t.tiles > 0 ? medals[t.rank - 1] : `**${t.rank}.**`} **${safe(t.name)}**${t.blackout ? ' (full board)' : ''}\n${bits.join(' · ')}`
  })
  const live = b.status === 'running'
  const more = b.teams.length > 10 ? `\nand ${b.teams.length - 10} more` : ''
  return embed(clan, {
    title: live ? `${b.title}: standings` : `${b.title}: final results`,
    description: cut(`${rows.length ? rows.join('\n') : 'No teams yet.'}${more}\n\n${live ? `Ends ${stamp(b.endsAt, 'R')}` : `Ended ${stamp(b.endsAt, 'R')}`}`, 3800),
    url: link,
  })
}

/** /clan competition. `c` is { id, title, metric, skill, status, startsAt, endsAt }; `table` the standings (best first). */
export function clanCompetitionReply(clan, c, table) {
  const link = `${SITE()}/competitions/${c.id}`
  if (c.status === 'scheduled') return embed(clan, { title: `${c.title} starts soon`, description: `${winsLine(c)} It starts ${stamp(c.startsAt)} (${stamp(c.startsAt, 'R')}).`, url: link })
  const rows = (table || []).filter((r) => !r.pending).slice(0, 10)
  const medals = ['🥇', '🥈', '🥉']
  const lines = rows.map((r, i) => `${medals[i] || `**${r.rank}.**`} **${safe(r.displayName)}** ${raceGain(c, r.gain)}`)
  const live = c.status === 'running'
  return embed(clan, {
    title: live ? `${c.title}: standings` : `${c.title}: final results`,
    description: `${lines.length ? lines.join('\n') : `${nobodyText(c)} yet.`}\n\n${live ? `Ends ${stamp(c.endsAt, 'R')}` : `Ended ${stamp(c.endsAt, 'R')}`}`,
    url: link,
  })
}
