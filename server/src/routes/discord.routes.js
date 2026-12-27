import express, { Router } from 'express'
import { verifyDiscordRequest } from '../utils/discordBot.js'
import { privateCommands, runAutocomplete, runCommand } from '../services/discordBot.service.js'
import { recordDiscordOutcome, recordDiscordUse } from '../services/discordUsage.service.js'
import { statsDay } from '../utils/statsDay.js'

// The Discord bot. Discord calls this address for every slash command (set it as the application's "Interactions Endpoint URL" in the developer
// portal), so the bot needs no process of its own: it is part of this server. Every request is signed by Discord and is checked before anything
// else happens. Off (503) until DISCORD_APP_PUBLIC_KEY is set.
export const discordRouter = Router()

const PING = 1
const COMMAND = 2
const AUTOCOMPLETE = 4
const PONG = 1
const MESSAGE = 4
const DEFERRED_MESSAGE = 5
const AUTOCOMPLETE_RESULT = 8
const EPHEMERAL = 64 // shown only to the person who used the command

// One person cannot keep the bot busy: this many commands in this long.
const PER_USER = { max: 8, windowMs: 30_000 }
const recent = new Map()
setInterval(() => {
  const cutoff = Date.now() - PER_USER.windowMs
  for (const [id, times] of recent) {
    const left = times.filter((t) => t > cutoff)
    if (left.length) recent.set(id, left)
    else recent.delete(id)
  }
}, PER_USER.windowMs).unref()
function tooFast(userId, now = Date.now()) {
  const times = (recent.get(userId) || []).filter((t) => t > now - PER_USER.windowMs)
  if (times.length >= PER_USER.max) return true
  times.push(now)
  recent.set(userId, times)
  return false
}

// Fills in the "thinking..." message Discord is showing, using the interaction's own short-lived token (no bot token needed).
async function finish(interaction, body) {
  const appId = String(interaction.application_id || '')
  const token = String(interaction.token || '')
  if (!/^\d{5,25}$/.test(appId) || !/^[\w-]{20,500}$/.test(token)) return
  try {
    const res = await fetch(`https://discord.com/api/v10/webhooks/${appId}/${token}/messages/@original`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      // Nothing a player's name or an item contains can mention anyone.
      body: JSON.stringify({ ...body, allowed_mentions: { parse: [] } }),
    })
    if (!res.ok) console.error(`[discord] could not send the reply: ${res.status}`)
  } catch (err) {
    console.error('[discord] could not send the reply:', err.message)
  }
}

discordRouter.post('/interactions', express.raw({ type: '*/*', limit: '100kb' }), (req, res) => {
  const publicKey = process.env.DISCORD_APP_PUBLIC_KEY
  if (!publicKey) return res.status(503).json({ error: 'The Discord bot is not set up.' })
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
  if (!verifyDiscordRequest({ publicKey, signature: req.get('x-signature-ed25519'), timestamp: req.get('x-signature-timestamp'), rawBody })) {
    return res.status(401).send('invalid request signature')
  }

  let interaction
  try {
    interaction = JSON.parse(rawBody.toString('utf8'))
  } catch {
    return res.status(400).json({ error: 'Bad request.' })
  }

  if (interaction.type === PING) return res.json({ type: PONG })

  if (interaction.type === AUTOCOMPLETE) {
    return runAutocomplete(interaction.data)
      .then((choices) => res.json({ type: AUTOCOMPLETE_RESULT, data: { choices } }))
      .catch(() => res.json({ type: AUTOCOMPLETE_RESULT, data: { choices: [] } }))
  }

  if (interaction.type === COMMAND) {
    const userId = String(interaction.member?.user?.id || interaction.user?.id || '')
    if (!/^\d{5,25}$/.test(userId)) return res.status(400).json({ error: 'Bad request.' })
    if (tooFast(userId)) return res.json({ type: MESSAGE, data: { content: 'Slow down a little, then try again.', flags: EPHEMERAL } })
    // Answer within Discord's 3 seconds with "thinking...", then fill the message in when the answer is ready.
    const priv = privateCommands.has(interaction.data?.name)
    res.json({ type: DEFERRED_MESSAGE, data: priv ? { flags: EPHEMERAL } : {} })
    // The server it was used in (none in a DM), so a clan connected from that server is found without naming it.
    const guildId = /^\d{5,25}$/.test(String(interaction.guild_id || '')) ? String(interaction.guild_id) : null
    recordDiscordUse(interaction.data, userId, guildId)
    // How it ended and how long it took are counted too, on the day it started.
    const started = Date.now()
    const day = statsDay()
    runCommand(interaction.data, userId, guildId, (outcome) => recordDiscordOutcome(interaction.data, guildId, outcome, Date.now() - started, day)).then((body) => finish(interaction, body))
    return
  }

  res.status(400).json({ error: 'Not something I handle.' })
})
