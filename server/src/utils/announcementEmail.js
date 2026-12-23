// One-off announcement emails the owner writes to the news list. Pure: it only builds the message, so it is easy to preview and test. To
// announce something else, add an entry to ANNOUNCEMENTS and a builder for it.
import { renderEmail } from './emailTemplate.js'

const SITE = () => process.env.SITE_URL || 'https://tickgains.com'

export const THEMES_KEY = 'themes-2026-12'
export const THEMES_SUBJECT = 'New on TickGains: wear your skill cape on your profile'

/** { subject, html, text } for one person. The email never includes their address or name. */
export function themesEmail({ unsubscribeUrl = '' } = {}) {
  return {
    subject: THEMES_SUBJECT,
    ...renderEmail({
      preheader: 'A cape for every 99, flames for campfire winners. Try any of them on first.',
      title: 'Wear your skill cape on your profile',
      paragraphs: ['Player profiles on TickGains now have themes. Reach 99 in a skill and your profile can wear its cape, with new colors and a little scene of that skill being trained.'],
      features: [
        { title: 'A cape for every 99', text: 'And a rarer one for 200M XP in a skill.' },
        { title: 'Campfire flames', text: 'Be the Firekeeper of a campfire to unlock Firekeeper. Win ten for Eternal flame.' },
        { title: 'Milestones', text: '2,000 total level, 1B total XP, combat 126 and the max cape each have their own.' },
        { title: 'Try before you keep', text: 'Open any unclaimed player and press Theme to see every theme on those stats.' },
      ],
      afterFeatures: ['To keep a theme, claim your player. It is free, and takes a short code sent from your account in game. Claimed profiles also get three color themes straight away.'],
      button: { label: 'Try a theme', url: `${SITE()}/` },
      note: 'You are getting this because you have a TickGains account or asked to hear about new features, and this is a one-off announcement.',
      unsubscribeUrl,
      unsubscribeLabel: 'Unsubscribe from news emails',
    }),
  }
}

export const DISCORD_BOT_KEY = 'discord-bot-2026-12'
export const DISCORD_BOT_SUBJECT = 'New: the TickGains Discord bot'
export const DISCORD_BOT_URL = 'https://discord.com/oauth2/authorize?client_id=1585129808944431258'

/** { subject, html, text } for one person. The email never includes their address or name. */
export function discordBotEmail({ unsubscribeUrl = '' } = {}) {
  return {
    subject: DISCORD_BOT_SUBJECT,
    ...renderEmail({
      preheader: 'Check gains, plans, Wrapped and Grand Exchange prices with a slash command, in any server or DM.',
      title: 'TickGains is now a Discord bot',
      paragraphs: ['Look up any player\'s XP gains, levels, planner goals and year in review without leaving Discord. Add the bot to your server, or to your own account to use it in any chat or DM, even in servers where it was never added.'],
      features: [
        { title: '/gains', text: 'XP gained today, this week or in 30 days, with the top skills and the picture to share.' },
        { title: '/stats and /compare', text: 'Levels, total XP and rank for any player, or two players side by side.' },
        { title: '/plan', text: 'The plans and goals a player shows from the Account Planner, with progress bars and the XP left.' },
        { title: '/wrapped', text: 'Your year in review: your playstyle, best day, longest streak and the 99s you earned.' },
        { title: '/quest', text: 'What any quest needs: skill levels checked against your own, the quests to finish first, and the rewards.' },
        { title: '/price', text: 'Live Grand Exchange prices, how they have moved and the margin after tax. Item names suggest as you type.' },
        { title: '/xp', text: 'The XP to any level and how long it takes at your own recent pace.' },
      ],
      afterFeatures: ['Type /me set once with your player name and every command works without typing it again. The bot is free, it only answers commands, and it cannot read any messages.'],
      button: { label: 'Add to Discord', url: DISCORD_BOT_URL },
      note: 'You are getting this because you have a TickGains account or asked to hear about new features, and this is a one-off announcement.',
      unsubscribeUrl,
      unsubscribeLabel: 'Unsubscribe from news emails',
    }),
  }
}

/** The announcements the owner can preview, by key. */
export const ANNOUNCEMENTS = {
  [THEMES_KEY]: { build: themesEmail },
  [DISCORD_BOT_KEY]: { build: discordBotEmail },
}
