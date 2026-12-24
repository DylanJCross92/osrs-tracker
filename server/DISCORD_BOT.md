# The Discord bot

Slash commands for TickGains: `/gains`, `/stats`, `/plan`, `/wrapped`, `/quest`, `/price`, `/xp`, `/compare`, `/clan` and `/me`. There is no bot process to run: Discord calls
`POST /api/discord/interactions` on this server for every command (code: `routes/discord.routes.js`, `services/discordBot.service.js`,
`utils/discordBot.js`). Each request is signed by Discord and checked first.

## Setting it up (once)

1. <https://discord.com/developers/applications> > New Application. Copy the **Application ID** and **Public Key** (General Information).
2. Bot > Reset Token and copy it. It is only used by the command script below; never put it on Render.
3. On Render set `DISCORD_APP_PUBLIC_KEY` (the Public Key only; the Application ID and bot token are never put on Render) and deploy. Until the key is set the address answers 503.
4. General Information > **Interactions Endpoint URL** = `https://tickgains.com/api/discord/interactions`. Discord sends a test ping and only saves it if
   the server answers it correctly, so step 3 has to be live first.
5. Register the commands from your own computer:
   `DISCORD_APP_ID=... DISCORD_BOT_TOKEN=... node server/scripts/registerDiscordCommands.js`
   Add `DISCORD_GUILD_ID=<server id>` to try them in one server first (instant); without it they are global (up to an hour to appear).
6. Installation > Install Link (scopes: `applications.commands`; the bot scope is not needed). Use that link to add the bot to a server.

Run step 5 again whenever `COMMANDS` in `utils/discordBot.js` changes.

## Notes

- A command is answered at once with "thinking..." and filled in when ready, so lookups can take longer than Discord's 3 seconds.
- A player name nobody has looked up is tracked on the spot (like the site's Track Player box), at most 20 new names an hour for the whole bot.
- One person can use at most 8 commands in 30 seconds.
- `/me set` stores the Discord user id and the linked player in `discord_links`. Nothing else about a Discord user is kept.

## Clan commands and clan posts

`/clan top`, `/clan competition` and `/clan info` answer for a clan: the one named in the `clan` option (public clans, with autocomplete), or, with no
option, the clan whose owner connected a channel from the server the command was used in. Run `registerDiscordCommands.js` again after deploying
so Discord learns `/clan` (that step needs the bot token, so it is done on your own machine).

Separate from the bot: a clan owner can paste a **channel webhook** on the clan page (Discord section) and the site posts the clan's competitions
starting and finishing, 99s and 200m XP, and a Monday recap into that channel. The webhook address is a secret: only its id and token are stored (never
returned to the browser or logged), every request is made to Discord's own address built from them, and posts cannot mention anyone. The bot token is
not involved and is never needed on the server. For tests, `DISCORD_API_BASE` replaces `https://discord.com/api/v10`.

