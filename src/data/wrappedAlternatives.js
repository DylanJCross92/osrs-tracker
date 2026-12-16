// The "OSRS Wrapped alternatives" page (/osrs-wrapped-alternatives): the ways to look back on a year of OSRS, compared. The page and the
// crawler-readable copy the server sends are both drawn from this (the build writes it out as wrapped-alternatives.json). `{year}` is the
// Wrapped season's year, filled in where it is shown. Only say what has been checked about other people's tools, and update `checked` then.
export const WRAPPED_ALTERNATIVES = {
  path: '/osrs-wrapped-alternatives',
  title: 'OSRS Wrapped Alternatives & Year in Review {year} | TickGains',
  description: 'The best ways to see your OSRS Year in Review {year}, compared: TickGains Wrapped, Wise Old Man, TempleOSRS and doing it yourself. What each is good for.',
  h1: 'OSRS Wrapped alternatives: 4 ways to see your year in review',
  lead: 'There is more than one way to look back on {year} in Old School RuneScape. One gives you a story to share, two give you the numbers, and one needs nothing but a screenshot. We make the first one, so here is what each of them is actually best at.',
  checked: 'Checked 16 December 2026',
  picks: [
    { want: 'Something to watch and post', use: 'TickGains Wrapped', id: 'tickgains' },
    { want: 'XP gained in each skill', use: 'Wise Old Man', id: 'wise-old-man' },
    { want: 'Records and your collection log', use: 'TempleOSRS', id: 'templeosrs' },
    { want: 'No websites at all', use: 'A screenshot of your stats', id: 'screenshot' },
  ],
  options: [
    {
      id: 'tickgains',
      name: 'TickGains Wrapped',
      ours: true,
      best: 'Best for a recap you can share',
      summary: 'Type your name and your year plays back as a short story: XP gained, your skill of the year, your biggest day, your longest streak, every 99, boss kills, clue scrolls, and what kind of player you are.',
      good: ['Takes about a minute, free, no account', 'Every slide is a picture you can post or save', 'Brings in your Wise Old Man history if you were tracked there regularly'],
      mind: ['It can only count days there are saved stats for. If nobody was tracking you this year, it starts from the day you first look yourself up, and says so.'],
      link: { to: '/wrapped', label: 'See your Wrapped' },
    },
    {
      id: 'wise-old-man',
      name: 'Wise Old Man',
      best: 'Best for the raw numbers',
      summary: 'A long-running community XP tracker. Look up your name and it shows how much you gained in each skill over a period, including the past year.',
      good: ['XP, levels and ranks gained, skill by skill', 'A year option as well as shorter periods', 'If it has tracked you for a while, it may know more of your history than anywhere else'],
      mind: ['Its year is the last 12 months, so in December it still includes some of last December.', 'Gains are measured between the times your stats were updated there. A year with long gaps will look smaller than it was.'],
      link: { href: 'https://wiseoldman.net', label: 'Open Wise Old Man' },
    },
    {
      id: 'templeosrs',
      name: 'TempleOSRS',
      best: 'Best for records and collection logs',
      summary: 'Another established tracker, with records, competitions, groups and collection logs. If the thing you are proudest of this year is a drop or a finished log page, start here.',
      good: ['Records and leaderboards', 'Collection logs, synced with its RuneLite plugin', 'Competitions and groups, including Group Ironman'],
      mind: ['It is a site for digging through stats. If you want one thing to post at the end, expect to put it together from a few pages.'],
      link: { href: 'https://templeosrs.com', label: 'Open TempleOSRS' },
    },
    {
      id: 'screenshot',
      name: 'Do it yourself',
      best: 'Best for next year',
      summary: 'Screenshot your stats tab or your hiscores page on 1 January, do it again on 31 December, and compare the two. Plenty of the best year-in-review posts on Reddit are exactly this.',
      good: ['Nothing to sign up for or trust', 'You choose what counts'],
      mind: ['It only works if you took the first screenshot. The official hiscores show your totals today and keep no history.', 'RuneLite’s XP Tracker panel counts your current session, so it will not give you a year.'],
      link: { href: 'https://secure.runescape.com/m=hiscore_oldschool/overall', label: 'Open the official hiscores' },
    },
  ],
  faq: [
    { q: 'Is there an official OSRS Wrapped?', a: 'TickGains Wrapped and the other trackers on this page are made by fans, not by Jagex. For anything official, check the news on the Old School RuneScape website.' },
    { q: 'How do I see my OSRS Year in Review {year}?', a: 'The quickest way is to type your name into TickGains Wrapped at tickgains.com/wrapped. For gains in each skill without the story, look yourself up on Wise Old Man and pick the year period.' },
    { q: 'What if I was never tracked anywhere this year?', a: 'The hiscores keep no history, so nobody can rebuild a year that was not recorded. Look yourself up on a tracker now and next year’s recap will be complete.' },
    { q: 'Can I use more than one?', a: 'Yes, and it works well. TickGains Wrapped for the post, Wise Old Man for the skill by skill numbers and TempleOSRS for your collection log covers most of it.' },
  ],
}
