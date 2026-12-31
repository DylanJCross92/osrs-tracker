// What the Discord bot does when someone uses a command: finds the player or item, works out the answer with the same code the site uses, and
// returns the reply to send. A person never sees an error page: every failure becomes a short sentence. (Message shapes: utils/discordBot.js.)

import { pool } from '../db.js'
import { addPlayer, getLatestSnapshot, getPlayerByUsername, getRecentTrackedSnapshots } from './players.service.js'
import { getWeeklyCardData } from './cards.service.js'
import { profileGoals } from './goals.service.js'
import { getWrapped, seasonYear, wantedYear } from './wrapped.service.js'
import { getItemIndex, GeUnavailableError } from './ge.service.js'
import { HiscoresUnavailableError, PlayerNotFoundError } from './osrsHiscores.service.js'
import { cleanPlayerName, compareReply, escapeMd, findItem, findQuest, gainsReply, matchItems, matchQuests, notice, planReply, priceReply, questReply, inviteReply, readInteraction, resolutionsReply, SKILLS, statsReply, wrappedReply, xpReply } from '../utils/discordBot.js'
import { loadMembers } from './clans.service.js'
import { recordPlayerLookup } from './discordUsage.service.js'
import { getBingo, listClanBingo } from './bingo.service.js'
import { savedResolutionsFor } from './savedResolutions.service.js'
import { getCompetition, listClanCompetitions } from './competitions.service.js'
import { clanBingoReply, clanCompetitionReply, clanInfoReply, clanTopReply } from '../utils/clanDiscord.js'
import { questPages } from '../utils/questBook.js'
import { skillPace } from '../utils/xpPace.js'
import { xpAtLevel } from '../utils/xp.js'

// A name nobody has looked up yet is tracked on the spot, like the site's Track Player box. That asks the game's hiscores, so it is capped
// for the whole bot: past this, a new name has to be added on the site.
const NEW_PLAYERS_PER_HOUR = 20
const added = []
function mayAddAnother(now = Date.now()) {
  while (added.length && added[0] < now - 3_600_000) added.shift()
  if (added.length >= NEW_PLAYERS_PER_HOUR) return false
  added.push(now)
  return true
}

/** Said to the person, as the reply, when what they asked for cannot be done. Anything else is a real fault and is logged. */
class Sorry extends Error {}

async function clanFor(typed, guildId) {
  const text = String(typed ?? '').trim().slice(0, 60)
  if (text) {
    const { rows } = await pool.query(`SELECT id, slug, name, description, clan_chat, homeworld FROM clans WHERE visibility = 'public' AND (lower(name) = lower($1) OR slug = lower($1)) ORDER BY id LIMIT 1`, [text])
    if (!rows[0]) throw new Sorry(`I could not find a clan called "${text}". Pick one from the list as you type.`)
    return rows[0]
  }
  if (guildId) {
    const { rows } = await pool.query('SELECT id, slug, name, description, clan_chat, homeworld FROM clans WHERE discord_guild_id = $1 ORDER BY id LIMIT 1', [guildId])
    if (rows[0]) return rows[0]
  }
  throw new Sorry("Say which clan with the clan option. A clan's owner can connect this server on the clan page (Discord), and then it is picked for you.")
}

/** The tracked player for what someone typed, tracking them first when they are new. Throws Sorry with the reason. */
async function playerNamed(raw) {
  const name = cleanPlayerName(raw)
  if (!name) throw new Sorry('That is not a player name. Names are up to 12 letters, numbers, spaces, hyphens or underscores.')
  const found = await getPlayerByUsername(name)
  if (found) return found
  if (!mayAddAnother()) throw new Sorry(`I am not tracking ${escapeMd(name)} yet, and too many new players were added in the last hour. Add them on tickgains.com, or try again later.`)
  try {
    await addPlayer(name)
  } catch (err) {
    if (err instanceof PlayerNotFoundError) throw new Sorry(`I could not find ${escapeMd(name)} on the hiscores. Check the spelling (the player needs to have been in game).`)
    if (err instanceof HiscoresUnavailableError) throw new Sorry('The game hiscores are not answering right now. Try again in a minute.')
    // Someone else added them in the meantime: that is fine, they are tracked now.
    if (err?.status !== 409) throw err
  }
  const now = await getPlayerByUsername(name)
  if (!now) throw new Sorry(`I could not start tracking ${escapeMd(name)}.`)
  return now
}

async function linkedPlayer(discordUserId) {
  const { rows } = await pool.query('SELECT p.username FROM discord_links l JOIN players p ON p.id = l.player_id WHERE l.discord_user_id = $1', [discordUserId])
  return rows[0] ? getPlayerByUsername(rows[0].username) : null
}

/** Counts that this player was asked about (for the owner's statistics, with nothing about who asked), and gives them back. */
function counted(player) {
  if (player) recordPlayerLookup(player.id)
  return player
}

/** The player a command is about: the one typed, else the one this person linked. */
async function playerFor(typed, discordUserId) {
  if (typed != null && String(typed).trim() !== '') return counted(await playerNamed(typed))
  const mine = await linkedPlayer(discordUserId)
  if (!mine) throw new Sorry('Say which player, or link yours once with `/me set` and I will use it from then on.')
  return counted(mine)
}

async function snapshotOf(player) {
  const snap = await getLatestSnapshot(player.id)
  if (!snap) throw new Sorry(`I have no numbers for ${escapeMd(player.displayName)} yet. Try again in a minute.`)
  return snap
}

const handlers = {
  async gains({ options }, userId) {
    const player = await playerFor(options.player, userId)
    const data = await getWeeklyCardData(player.id, options.skill || 'Overall', options.period || 'week')
    if (!data) throw new Sorry(`I have no numbers for ${escapeMd(player.displayName)} yet. Try again in a minute.`)
    return gainsReply(data)
  },

  async stats({ options }, userId) {
    const player = await playerFor(options.player, userId)
    return statsReply(player, await snapshotOf(player))
  },

  async plan({ options }, userId) {
    const player = await playerFor(options.player, userId)
    // Only what the owner shows on their profile, the same as a visitor sees there.
    return planReply(player, await profileGoals(player.id))
  },

  async wrapped({ options }, userId) {
    const player = await playerFor(options.player, userId)
    // The year just ended during January, else this one; or the year asked for.
    const year = options.year ? wantedYear(options.year) : seasonYear()
    const data = await getWrapped(player, year)
    if (data) return wrappedReply(data)
    if (player.womImportStatus === 'pending' || player.womImportStatus === 'running') {
      throw new Sorry(`I am still bringing in ${escapeMd(player.displayName)}'s history, which takes up to a minute. Try again shortly.`)
    }
    throw new Sorry(`Not enough of ${year} to look back on yet for ${escapeMd(player.displayName)}. A few tracked days are needed.`)
  },

  async resolutions({ options }, userId) {
    // Without a name or a link it still answers: the page, to type a name in there.
    const player = options.player ? await playerFor(options.player, userId) : counted(await linkedPlayer(userId))
    // Your own player (none typed): the goals you set up on the site, when you have claimed that player and left them on for Discord.
    const saved = player && !options.player ? await savedResolutionsFor(player.id).catch(() => null) : null
    return resolutionsReply(player, { saved })
  },

  async invite({ options }, userId) {
    const player = await playerFor(options.player, userId)
    // Only a claimed profile has an owner to follow back, so the link is only useful for one.
    const { rows } = await pool.query(`SELECT 1 FROM profile_claims c JOIN players p ON p.id = c.player_id WHERE c.status = 'verified' AND lower(p.username) = lower($1) LIMIT 1`, [player.username])
    if (!rows.length) {
      throw new Sorry(`${escapeMd(player.displayName)} has not been claimed on TickGains yet. Claim it at ${process.env.SITE_URL || 'https://tickgains.com'}/player/${encodeURIComponent(player.username)}, then \`/invite\` gives you a link that makes friends who join follow you back.`)
    }
    const week = await getWeeklyCardData(player.id, 'Overall', 'week').catch(() => null)
    return inviteReply(player, { weekXp: week?.xpGained > 0 ? week.xpGained : 0 })
  },

  async price({ options }) {
    const { items, updatedAt } = await getItemIndex().catch((err) => {
      if (err instanceof GeUnavailableError) throw new Sorry('Prices are not available right now. Try again in a few minutes.')
      throw err
    })
    const item = findItem(items, options.item)
    if (!item) throw new Sorry(`I could not find a priced item called "${String(options.item).slice(0, 60)}". Pick one from the list as you type.`)
    return priceReply(item, updatedAt)
  },

  async xp({ options }, userId) {
    const skill = SKILLS.find((s) => s === options.skill)
    if (!skill) throw new Sorry('Pick a skill from the list.')
    const level = Math.min(126, Math.max(2, Math.floor(Number(options.level) || 99)))
    // Without a name or a link it still answers: what the level takes in total.
    const player = options.player ? await playerFor(options.player, userId) : counted(await linkedPlayer(userId))
    if (!player) return xpReply({ skill, level })
    const snap = await snapshotOf(player)
    const totalXp = snap.skills?.[skill]?.xp ?? 0
    // The date comes from the same calculation as the dashboard's "What's next", so the two always agree.
    const pace = skillPace(await getRecentTrackedSnapshots(player.id), skill, xpAtLevel(level) - totalXp)
    return xpReply({ skill, level, player, totalXp, pace })
  },

  async quest({ options }, userId) {
    const pages = questPages()
    if (!pages.length) throw new Sorry('The quest list is not available right now. Try again in a minute.')
    const page = findQuest(pages, options.quest)
    if (!page) throw new Sorry(`I could not find a quest called "${String(options.quest).slice(0, 60)}". Pick one from the list as you type.`)
    // A named player is checked against; otherwise the linked one, if any. With neither it just lists what the quest needs.
    const player = options.player ? await playerFor(options.player, userId) : counted(await linkedPlayer(userId))
    if (!player) return questReply(page)
    const snap = await snapshotOf(player)
    const levels = Object.fromEntries(Object.entries(snap.skills || {}).map(([skill, s]) => [skill, s?.level ?? 0]))
    return questReply(page, { player, levels })
  },

  async compare({ options }, userId) {
    const [a, b] = [await playerFor(options.player, userId), counted(await playerNamed(options.versus))]
    if (a.id === b.id) throw new Sorry('That is the same player twice. Pick someone to compare with.')
    const side = async (player) => ({ player, snap: await snapshotOf(player), week: (await getWeeklyCardData(player.id, 'Overall', 'week'))?.xpGained ?? null })
    return compareReply(await side(a), await side(b))
  },

  // The clan is the one named, or the one whose Discord channel was connected from the server the command was used in. Only a clan's name, its
  // description and public numbers are ever shown: nothing about how it is connected to Discord.
  async clan({ sub, options }, _userId, guildId) {
    const clan = await clanFor(options.clan, guildId)
    if (sub === 'competition') {
      const list = await listClanCompetitions(clan.id, 10)
      const c = list.find((x) => x.status === 'running') || list.filter((x) => x.status === 'scheduled').sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))[0] || list.find((x) => x.status === 'finished')
      if (!c) return notice(`**${escapeMd(clan.name)}** has not run a competition yet.`)
      const found = c.status === 'scheduled' ? null : await getCompetition(c.id)
      return clanCompetitionReply(clan, c, found?.standings)
    }
    if (sub === 'bingo') {
      const list = await listClanBingo(clan.id, 10)
      const e = list.find((x) => x.status === 'running') || list.filter((x) => x.status === 'scheduled').sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))[0] || list.find((x) => x.status === 'finished')
      if (!e) return notice(`**${escapeMd(clan.name)}** has not run a bingo yet.`)
      const b = await getBingo(e.id)
      if (!b) return notice(`**${escapeMd(clan.name)}** has not run a bingo yet.`)
      const sum = (t, k) => t.members.reduce((n, m) => n + (m.stats?.[k] || 0), 0)
      return clanBingoReply(clan, { ...b.event, teams: b.teams.map((t) => ({ name: t.name, rank: t.rank, tiles: t.tiles, lines: t.lines, blackout: t.blackout, xp: sum(t, 'xp'), kills: sum(t, 'kills') })) })
    }
    const members = await loadMembers(clan)
    if (sub === 'top') return clanTopReply(clan, members)
    const gains = members.filter((m) => m.weekGain > 0)
    const list = await listClanCompetitions(clan.id, 10)
    const comp = list.find((x) => x.status === 'running') || list.filter((x) => x.status === 'scheduled').sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))[0] || null
    return clanInfoReply(clan, {
      members: members.length,
      owner: members.find((m) => m.isOwner)?.displayName || null,
      clanChat: clan.clan_chat || '',
      homeworld: clan.homeworld || null,
      mods: members.filter((m) => m.role === 'mod' && !m.isOwner).map((m) => m.displayName),
      weekTotal: gains.reduce((sum, m) => sum + m.weekGain, 0),
      active: gains.length,
      competition: comp ? { title: comp.title, status: comp.status } : null,
    })
  },

  async me({ sub, options }, userId) {
    if (sub === 'set') {
      const player = await playerNamed(options.player)
      await pool.query(
        `INSERT INTO discord_links (discord_user_id, player_id) VALUES ($1, $2)
         ON CONFLICT (discord_user_id) DO UPDATE SET player_id = EXCLUDED.player_id, created_at = now()`,
        [userId, player.id],
      )
      return notice(`Linked to **${escapeMd(player.displayName)}**. Now \`/gains\`, \`/stats\` and the rest work without typing a name.`)
    }
    if (sub === 'clear') {
      const { rowCount } = await pool.query('DELETE FROM discord_links WHERE discord_user_id = $1', [userId])
      return notice(rowCount ? 'Done. I have forgotten your player.' : 'You did not have a player linked.')
    }
    const mine = await linkedPlayer(userId)
    return notice(mine ? `You are linked to **${escapeMd(mine.displayName)}**. Change it with \`/me set\`, or remove it with \`/me clear\`.` : 'No player linked yet. Use `/me set` with your player name.')
  },
}

/** Commands whose answer is only for the person who asked (the others are shown to the whole channel). */
export const privateCommands = new Set(['me'])

/** The reply to a slash command. Never throws: a failure is a short message. `userId` is the Discord user who used it. */
export async function runCommand(data, userId, guildId = null, onOutcome = null) {
  // `onOutcome('ok' | 'sorry' | 'error')` says how it ended, for the owner's statistics. It can never get in the way of the answer.
  const done = (outcome) => {
    try {
      onOutcome?.(outcome)
    } catch {
      /* counting must not matter */
    }
  }
  const parsed = readInteraction(data)
  const handler = handlers[parsed.command]
  if (!handler) {
    done('sorry')
    return notice('I do not know that command.')
  }
  try {
    const body = await handler(parsed, userId, guildId)
    done('ok')
    return body
  } catch (err) {
    if (err instanceof Sorry) {
      done('sorry')
      return notice(err.message)
    }
    done('error')
    console.error(`[discord] /${parsed.command} failed:`, err)
    return notice('Something went wrong on my side. Try again in a moment.')
  }
}

/** The suggestions shown while someone types in an option that has them (the price command's item and the quest command's quest). */
export async function runAutocomplete(data) {
  const { command, focused } = readInteraction(data)
  if (command === 'clan' && focused?.name === 'clan') {
    const q = focused.value.trim().replace(/[\\%_]/g, '\\$&').slice(0, 60)
    const { rows } = await pool.query(`SELECT name FROM clans WHERE visibility = 'public' AND name ILIKE $1 ORDER BY name LIMIT 25`, [`%${q}%`]).catch(() => ({ rows: [] }))
    return rows.map((r) => ({ name: r.name.slice(0, 100), value: r.name.slice(0, 100) }))
  }
  if (command === 'quest' && focused?.name === 'quest') {
    return matchQuests(questPages(), focused.value, 25).map((p) => ({ name: p.name.slice(0, 100), value: p.name.slice(0, 100) }))
  }
  if (command !== 'price' || focused?.name !== 'item') return []
  try {
    const { items } = await getItemIndex()
    // Discord shows at most 25 and each name or value at most 100 characters.
    return matchItems(items, focused.value, 25).map((i) => ({ name: i.name.slice(0, 100), value: i.name.slice(0, 100) }))
  } catch {
    return []
  }
}
