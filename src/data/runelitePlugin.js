// The TickGains RuneLite plugin, as the site markets it while it waits to be approved for the Plugin Hub. The page (/runelite), the crawler-readable
// copy the server sends (the build writes this out as runelite-plugin.json) and every small mention around the site are drawn from here, so there
// is one place to say what the plugin does and one place to change when RuneLite approves it.
//
// Only say what the plugin does. It is written as "will" until it is on the Plugin Hub; when it is approved, set `live` to true and change the
// words marked below (see the "Once RuneLite merges it" notes in the project memory for the other switches).
export const RUNELITE_PLUGIN = {
  path: '/runelite',
  // Flip when RuneLite lists it. The small mentions read "Coming soon" until then.
  live: false,
  badge: 'Coming soon',
  title: 'RuneLite Plugin Coming Soon: Quests and Timers | TickGains',
  description: 'TickGains for RuneLite ticks off quests and diaries, claims your profile in the game, follows your name changes and starts farm timers. Coming soon.',
  h1: 'TickGains for RuneLite',
  lead: 'A free plugin that connects your RuneLite character to TickGains. Quests tick themselves off, you claim your profile from inside the game, and it follows you when you change your name.',
  // Where it stands, shown small under the buttons. Change with `live`.
  status: 'With RuneLite for review. Not on the Plugin Hub yet.',
  // The one line under the heading of the page, then the heading of the part below it.
  hook: 'A free plugin that connects your RuneLite character to TickGains, so your profile keeps up with you while you play.',
  featuresLead: 'Your account keeps itself up to date while you play.',
  // Where the plugin is up to, as a path on the page. `stage` is the step it is on now (counting from 0); move it on when the status changes.
  // Once `live` is true every step shows as done.
  stage: 2,
  stages: [
    { title: 'Built', text: 'Quests, timers, stats, claiming and renames' },
    { title: 'Sent to RuneLite', text: 'Submitted to the Plugin Hub' },
    { title: 'In review', text: 'The RuneLite team looks it over' },
    { title: 'On the Plugin Hub', text: 'One click to install' },
  ],
  // The bold line under the small label of each other part of the page.
  intros: {
    how: 'Set it up once, then it runs by itself.',
    private: 'You decide what it sends.',
    faq: 'Everything else you might wonder.',
    end: 'It is nearly here.',
  },
  // Short reassurances under the heading of the page.
  ticks: ['Free', 'Does nothing until you set it up', 'Never sees your login'],
  // One line for the small mentions (home page, footer, quest tracker, dashboard).
  pitch: 'A RuneLite plugin is coming: quests and diaries that tick themselves, profile claiming from inside the game, a profile that follows your name changes, and farm timers that start on their own.',
  // The line on the quest tracker, where the plugin would save the most clicking.
  trackerLine: 'Quests and diaries will tick themselves off from the game with the RuneLite plugin, so you will not have to tick them by hand.',
  // What it will do. `soon` is the short line used where a visitor is already using the thing it improves (the quest tracker, for one).
  features: [
    {
      key: 'quests',
      title: 'Quests and diaries tick themselves off',
      text: 'Finish a quest or an achievement diary tier in the game and it is ticked in your tracker within about a minute. The planner then skips that XP and knows what you can do next, with nothing to click.',
      soon: 'Quests and diaries will tick themselves off from the game.',
    },
    {
      key: 'claim',
      title: 'Claim your profile from inside the game',
      text: 'Type ::tickgains claim in the game chat to prove a profile is yours. Only you know your XP before you log out, so no password and no one-time code is needed.',
      soon: 'You will be able to claim your profile from inside the game.',
    },
    {
      key: 'rename',
      title: 'Your profile follows your name changes',
      text: 'Change your name in the game and your TickGains profile moves to the new name by itself, with its history, goals and followers. No lost graphs, and no starting again under a new name.',
      soon: 'Your profile will follow you when you change your name in the game.',
    },
    {
      key: 'timers',
      title: 'Farm and bird house timers start by themselves',
      text: 'Plant a crop or fill a bird house and the timer starts on TickGains, on every device you are signed in on. No timer to set, and nothing to remember to come back for.',
      soon: 'Farm and bird house timers will start by themselves.',
    },
    {
      key: 'stats',
      title: 'Your stats update when you log out',
      text: 'The hiscores only change when you log out, so TickGains is told the moment you do and fetches your new numbers straight away, instead of waiting for the next check.',
      soon: 'Your stats will update the moment you log out.',
    },
  ],
  steps: [
    { title: 'Install it from the Plugin Hub', text: 'In RuneLite, open the Plugin Hub (the plug icon), search for TickGains and press Install.' },
    { title: 'Paste in your sync key', text: 'Make a free TickGains account, create a sync key under My account, and paste it into the plugin\'s settings. Then turn on Sync to TickGains.' },
    { title: 'Log in to the game', text: 'Your character appears on TickGains about ten seconds later. An alt or an ironman works the same way, with the same key.' },
  ],
  private: {
    heading: 'Private by design',
    lead: 'It sends nothing until you turn syncing on and paste in a key from your own account, and you can delete what it synced, or disconnect it, at any time.',
    sends: [
      'Which quests and diary tiers you have finished, and your quest points',
      'Your character\'s name, account type and an ID that survives a name change',
      'That you logged out, so we can fetch your stats',
      'The seed you planted, or that you filled a bird house, so we can start your timer',
      'Your XP, only if you type ::tickgains claim in the game chat',
    ],
    never: ['Your password or Jagex login', 'Your bank, gear or GP', 'Your chat or friends list', 'Where you are in the game'],
  },
  faq: [
    { q: 'When will the TickGains RuneLite plugin be out?', a: 'It has been sent to RuneLite for review, and the RuneLite team decides when it is listed on the Plugin Hub, so there is no date yet. This page changes the day it is approved.' },
    { q: 'What will the TickGains RuneLite plugin do?', a: 'It ticks off your quests and achievement diaries as you finish them, lets you claim your TickGains profile from inside the game, moves your profile to your new name when you change it, starts farm and bird house timers when you plant a crop or fill a bird house, and tells TickGains when you log out so your stats are fetched straight away.' },
    { q: 'What happens if I change my name in the game?', a: 'With the plugin on, TickGains notices the new name and moves the profile you own to it, keeping its history, goals and followers. It works because the plugin sends RuneLite\'s ID for the character, which does not change when the name does.' },
    { q: 'Will it cost anything?', a: 'No. The plugin and TickGains are free.' },
    { q: 'Do I need a TickGains account?', a: 'Yes, a free one. The plugin saves to your account with a sync key you create there, so your quests, timers and stats are kept with you on every device.' },
    { q: 'Is it safe to use?', a: 'It only sends what is listed on this page, only while syncing is turned on, and never your login details, bank, gear, chat or location. It does nothing in the game itself: no menu changes and no automated input. Nothing is sent from seasonal, Deadman or other temporary worlds.' },
    { q: 'Will it work on ironmen and alts?', a: 'Yes. Log in on any character with the plugin on and it appears in your account. The same key works for all of them.' },
    { q: 'How will I find out when it is ready?', a: 'Leave your email below and we will let you know, or follow the release notes. The RuneLite tab in My account opens up for everyone the day it is approved.' },
  ],
}
