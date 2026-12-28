// The "Clan Wrapped" front door (/clan-wrapped): what a clan's year in review shows, and how a clan gets one. The page and the crawler-readable copy the
// server sends are both drawn from this (the build writes it out as clan-wrapped-page.json). Only say what the clan Wrapped page does today.
export const CLAN_WRAPPED_PAGE = {
  path: '/clan-wrapped',
  title: 'OSRS Clan Wrapped: Your Clan\'s Year | TickGains',
  description: 'Paste your Wise Old Man group and see your OSRS clan\'s year: top gainers, awards, achievements, a calendar of every day and a picture to share. Free.',
  h1: 'See your clan\'s year in review',
  lead: 'Paste your Wise Old Man group and get your clan\'s Wrapped: who gained the most, the awards, the achievements you unlocked together and every day of the year on one calendar.',
  steps: [
    { title: 'Paste your group', text: 'Copy the link of your group on Wise Old Man (wiseoldman.net/groups/…), or just its number, into the box above.' },
    { title: 'Log in and import', text: 'Your clan is kept on your TickGains account, so you log in or sign up, check what will come over and press import. Only a leader, administrator or moderator of the group on Wise Old Man can import it, using a RuneScape name you have claimed on TickGains. You become its owner.' },
    { title: 'See your year', text: 'Your clan\'s Wrapped opens straight away. Members\' past XP arrives in the background, and the page fills in by itself as it does.' },
  ],
  shows: {
    heading: 'What is in your clan\'s Wrapped',
    lead: 'It is made for a clan of any size, from a handful of friends to hundreds of members.',
    items: [
      { name: 'The podium', text: 'The top three gainers of the year, then the top ten, with the skill each trained most.' },
      { name: 'Awards', text: 'Things like the longest streak, the biggest single day, the rising star and the weekend warrior. Each goes to a different member where it can.' },
      { name: 'Clan achievements', text: 'XP, level 99s, boss kills, clue scrolls, races and more, each in five tiers that the whole clan unlocks together.' },
      { name: 'The year at a glance', text: 'A calendar of every day shaded by the XP the clan gained, and which day of the week the clan was busiest.' },
      { name: 'Skills and bosses', text: 'What the clan trained most, who led each skill, and the bosses and clues it killed and solved.' },
      { name: 'Find yourself', text: 'A list of everyone who gained XP, with a box to find a member and see where they ranked.' },
    ],
  },
  faq: [
    { q: 'How do I get my clan\'s Wrapped?', a: 'Paste your Wise Old Man group\'s link or number on this page, log in or sign up, and import it. Your clan\'s Wrapped opens as soon as the clan is made.' },
    { q: 'Who can import a clan?', a: 'Only someone who is a leader, administrator or moderator of the group on Wise Old Man, and who has claimed that RuneScape name on TickGains. Nothing is imported until that checks out, so nobody can set up a clan that is not theirs.' },
    { q: 'Is it free?', a: 'Yes. Importing a clan and its year in review are free.' },
    { q: 'Do I need a Wise Old Man group?', a: 'No. You can start a clan from scratch on TickGains and invite people, but its year only counts from when TickGains started tracking its members. Importing a group brings each member\'s past XP from Wise Old Man, so the year is full.' },
    { q: 'How long does it take?', a: 'The clan is made straight away. Each member is added and their past progress is fetched in the background, a few a minute, so a big clan can take a while. The Wrapped page says so while it is filling in and updates by itself.' },
    { q: 'Will my Wise Old Man group change?', a: 'No. TickGains only reads the group when you import it.' },
    { q: 'Who can see our Wrapped?', a: 'Anyone with the link. Clan pages are public, so it can be shared in your Discord or posted on X, and there is a picture of it to download.' },
    { q: 'Which year does it show?', a: 'The year that is just ending, or the one that just ended during January. Earlier years show too when the clan has data for them.' },
    { q: 'Does everyone in the clan need an account?', a: 'No. Members are tracked from their hiscores. An account is only needed to own the clan.' },
  ],
  cta: { label: 'See my clan\'s year' },
}
