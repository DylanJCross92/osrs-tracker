// The email for the owner of a claimed profile whose name can no longer be found on the hiscores, which most likely means they changed their name in game.
// It says so, and walks through renaming the profile (Account, Profiles, the edit button), which keeps its history, goals and followers. Pure (no
// database, no sending): it only builds the message, so it is easy to preview and test.
import { renderEmail } from './emailTemplate.js'
import { OFF_HISCORES_DAYS } from './hiscoresMiss.js'

const SITE = () => process.env.SITE_URL || 'https://tickgains.com'

/** The line shown in the notification bell. */
export const nameChangeNoticeText = (displayName) => `We can't find ${displayName} on the hiscores. If you changed your name in game, rename your profile.`

/** { subject, html, text } for the owner of `displayName`. The email never includes their address. */
export function nameChangeEmail({ displayName, days = OFF_HISCORES_DAYS }) {
  const site = SITE()
  const name = String(displayName || '').trim().slice(0, 12)
  return {
    subject: `We can't find ${name} on the hiscores`.slice(0, 120),
    ...renderEmail({
      preheader: `Did you change your name in game? Rename your profile and keep your history.`,
      title: 'Did you change your name?',
      paragraphs: [
        { text: `We have not been able to find ${name} on the OSRS hiscores for ${days} days in a row. Most likely you changed your name in game.`, strong: name },
        'If you did, rename your TickGains profile to your new name. Its history, goals, followers and settings all stay with it, and links to the old name keep working.',
      ],
      features: [
        { title: 'Open your account', text: 'Log in to TickGains and open Account, then the Profiles tab.' },
        { title: 'Press the edit button', text: `Find ${name} in the list and press the pencil beside it (Rename this profile).` },
        { title: 'Type your new name', text: 'Use your new in-game name. It has to be on the hiscores already, with at least the experience this profile has, so we know it is the same character. After a name change it can take a little while to show up there.' },
      ],
      afterFeatures: ['If you did not change your name you do not need to do anything. It can also mean the account was banned or removed from the hiscores, and the profile and its history stay here either way. If it shows up on the hiscores again, the notice clears by itself.'],
      button: { label: 'Rename my profile', url: `${site}/account?tab=profiles` },
      note: 'You get this because you own this profile on TickGains. We send it once, the first time the name goes missing.',
    }),
  }
}
