// The questions on the Wrapped landing page. The build also writes them out for the server (wrapped-faq.json), so search engines read the same
// answers a visitor does. `{year}` is the Wrapped season's year, filled in where the questions are shown (see fillYear).
export const fillYear = (value, year) => JSON.parse(JSON.stringify(value).replaceAll('{year}', String(year)))

export const WRAPPED_FAQ = [
  { q: 'What is OSRS Wrapped?', a: 'A year in review for Old School RuneScape. TickGains Wrapped shows your XP gained, skill of the year, biggest day, longest streak, every 99, your boss kills and clue scrolls, and what kind of player you are, as a short story you can share.' },
  { q: 'How do I see my OSRS Year in Review {year}?', a: 'Type your OSRS name at the top of this page. TickGains builds your OSRS Year in Review {year} from your saved hiscores history, plus Wise Old Man history if you were tracked there, and plays it as a story in about a minute.' },
  { q: 'Is this the same as RuneScape Wrapped or an OSRS recap?', a: 'Yes, it is the same idea under every name: your OSRS Wrapped, your RuneScape year in review, your year recap. Type your name and TickGains plays your {year} as a story, with your XP, 99s, biggest day and what kind of player you are.' },
  { q: 'Is this the official Jagex Year in Review?', a: 'No. TickGains Wrapped is made by fans. It is not run by or affiliated with Jagex, and it is built from your public hiscores.' },
  { q: 'Is it free? Do I need an account?', a: 'It is free and needs no sign-up. Type your name and go.' },
  { q: 'I have never used TickGains. Will it still work?', a: 'Yes. When you type your name we start tracking you and, if Wise Old Man has been tracking you regularly, pull that history in so your year is not empty. If there is no history, Wrapped counts from today and says so.' },
  { q: 'Why does it say "so far" or give a start date?', a: 'Wrapped only counts days we have real stats for. If we start tracking you in November, your Wrapped runs from November, and it grows as you keep playing.' },
  { q: 'Can I look at a friend\'s Wrapped?', a: 'Yes, any player works. Type their name and share the link, it opens the same story.' },
  { q: 'How do I share it?', a: 'Every slide has a picture. Use the Share button in the story to copy a link, post to X or Reddit, or save an image. The link shows your summary card in Discord, X and Reddit.' },
  { q: 'Where do the numbers come from?', a: 'The public OSRS hiscores, saved as daily snapshots, plus Wise Old Man history for earlier days. TickGains is a fan project and is not affiliated with Jagex.' },
]
