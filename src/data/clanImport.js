// The "Import your clan from Wise Old Man" page (/wise-old-man-clan-import): what bringing a group over does, what comes with it and what a clan gets once it is
// here, written for a clan leader looking to move or to add more than a group page. The page and the crawler-readable copy the server sends are both drawn
// from this (the build writes it out as clan-import.json). Only say what the import and the clan features do today.
export const CLAN_IMPORT = {
  path: '/wise-old-man-clan-import',
  title: 'Import Your OSRS Clan from Wise Old Man | TickGains',
  description: 'Bring your whole OSRS clan over from Wise Old Man in about a minute: members, ranks, join dates and links. Then run competitions and bingo. Free.',
  h1: 'Bring your OSRS clan over from Wise Old Man',
  lead: 'Import your group in a minute, then run competitions, bingo and Discord posts for your whole clan.',
  steps: [
    { title: 'Paste your group link', text: 'Copy the address of your group on Wise Old Man (wiseoldman.net/groups/…), or just its number, into Import a clan.' },
    { title: 'Check what you will get', text: 'TickGains shows the clan\'s name, how many members it will add and how many will be moderators, before anything is created.' },
    { title: 'Press import', text: 'Your clan is made straight away and you are its owner. Your leaders and moderators become moderators.' },
    { title: 'Members arrive in the background', text: 'Everyone is added a few a minute, so a big clan takes a while. You can start a competition or a bingo while it finishes, and a bar on the clan page shows how far it has got.' },
  ],
  brings: {
    heading: 'What comes over',
    lead: 'The group is read once, when you press import, and what is on it is kept on your clan.',
    items: [
      { name: 'Every member', text: 'Each player is added to the clan, with the history Wise Old Man already holds for them, so their gains are not empty for the first week.' },
      { name: 'Ranks', text: 'Each member keeps the rank title they have on Wise Old Man. Owners and moderators of the clan are shown on the clan page.' },
      { name: 'Join dates', text: 'The day each member joined, so the clan page shows how long people have been in.' },
      { name: 'Account type and build', text: 'Ironman, hardcore, ultimate and so on, with each member\'s build.' },
      { name: 'EHP and EHB', text: 'Efficient hours played and efficient hours bossed, as Wise Old Man works them out.' },
      { name: 'Clan details', text: 'The name, description, clan chat, homeworld, the date the group was founded and your website, Discord, YouTube, Twitch or X links.' },
    ],
  },
  stays: {
    heading: 'What does not come over',
    points: [
      'Competitions you have run on Wise Old Man stay there. Start new ones on TickGains and they count from fresh hiscores.',
      'Names the game does not allow, or that TickGains cannot use, are left out and the preview tells you how many.',
      'Your Wise Old Man group is only read. Nothing on it is changed, and you can keep using both.',
    ],
  },
  gets: {
    heading: 'What your clan gets',
    lead: 'Leaders and moderators run it all. Everyone in the clan can follow along.',
    items: [
      { name: 'Run competitions', text: 'XP races in any skill, and boss kills, clues and other hiscores activities, with start values taken from fresh hiscores so it stays fair.' },
      { name: 'Run a bingo', text: 'Teams or solo, on a board from 3x3 to 7x7, with tiles that tick themselves from the hiscores.' },
      { name: 'Post to Discord', text: 'Connect a server and the clan gets posts for competitions, bingo and milestones, and members can use /clan commands there.' },
      { name: 'Follow the activity', text: 'An Activity tab with what the clan has been doing, and records for the clan\'s best.' },
      { name: 'Take part in the weekly race', text: 'A site-run weekly XP race, Monday to Monday, open to every player.' },
      { name: 'Be found', text: 'Clan pages are public, so people can find the clan and ask to join, without needing an account.' },
    ],
  },
  faq: [
    { q: 'How do I import my clan from Wise Old Man?', a: 'Sign in to TickGains, open Clans and choose Start a clan, then Import from Wise Old Man. Paste your group\'s link or number, check the preview and press import. Your clan is made at once and the members are added in the background.' },
    { q: 'Is it free?', a: 'Yes. Importing a clan and running competitions and bingo on TickGains is free.' },
    { q: 'Will my Wise Old Man group change?', a: 'No. TickGains only reads the group when you import. You can keep using Wise Old Man alongside it.' },
    { q: 'Who owns the clan?', a: 'The person who imports it. Leaders and moderators from the Wise Old Man group become moderators, and moderators can be changed from the clan page afterwards.' },
    { q: 'How long does it take?', a: 'The clan appears straight away. Members are added a few a minute, because each new name needs a hiscores check, so a large clan can take a while. You can use the clan meanwhile.' },
    { q: 'Do I need a Wise Old Man group to start a clan?', a: 'No. You can start a clan from scratch and send an invite link. Players can ask to join without an account.' },
    { q: 'How many members can a clan have?', a: 'Up to 500. An account can own up to 3 clans.' },
    { q: 'Can I import a group more than once?', a: 'You can import one group an hour. Each import makes a new clan, so to add people to a clan you already have, add them from the clan page or share its invite link.' },
    { q: 'Do my old Wise Old Man competitions come across?', a: 'No. Start new competitions on TickGains. They take fresh hiscores at the start, so what players did before does not count.' },
    { q: 'Do my members need an account?', a: 'No. Members are tracked from their hiscores. An account is only needed to own or run the clan, and to claim a profile.' },
  ],
  cta: { label: 'Import your clan', to: '/clans?import=1' },
  more: { label: 'See how clans work', to: '/clans' },
}
