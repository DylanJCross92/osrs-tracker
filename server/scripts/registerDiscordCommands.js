// Tells Discord which slash commands the bot has (run it again whenever utils/discordBot.js COMMANDS changes).
//   DISCORD_APP_ID=... DISCORD_BOT_TOKEN=... node server/scripts/registerDiscordCommands.js
// Add DISCORD_GUILD_ID=<a server id> to register for that one server only: it shows up at once, where global commands can take up to an hour.
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { COMMANDS } from '../src/utils/discordBot.js'

// Reads server/.env wherever the command is run from (the project folder or server/).
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) })

const { DISCORD_APP_ID: appId, DISCORD_BOT_TOKEN: token, DISCORD_GUILD_ID: guildId } = process.env
if (!appId || !token) {
  console.error('Set DISCORD_APP_ID and DISCORD_BOT_TOKEN first (see server/.env.example).')
  process.exit(1)
}

const url = `https://discord.com/api/v10/applications/${appId}/${guildId ? `guilds/${guildId}/` : ''}commands`
const res = await fetch(url, { method: 'PUT', headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(COMMANDS) })
if (!res.ok) {
  console.error(`Discord refused: ${res.status} ${await res.text()}`)
  process.exit(1)
}
const done = await res.json()
console.log(`Registered ${done.length} commands${guildId ? ` for server ${guildId}` : ' everywhere'}: ${done.map((c) => '/' + c.name).join(', ')}`)
// What Discord stored for each: installed to a server (0) and/or a person (1); usable in servers (0), the bot's DMs (1), other DMs and group chats (2).
for (const c of done) console.log(`  /${c.name}  installs ${JSON.stringify(c.integration_types ?? 'not set')}  used in ${JSON.stringify(c.contexts ?? 'not set')}`)
