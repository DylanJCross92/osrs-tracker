// A made-up clan for the Clan Wrapped front door, drawn with the same pieces as a real clan's Wrapped. Nothing here is a real clan or player.
const YEAR = 2026
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// A believable year of days: busier at weekends, a slow summer, a big push in March, and a few quiet days. Always the same numbers.
function makeCalendar() {
  const days = []
  let seed = 7
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
  for (let m = 0; m < 12; m++) {
    const length = new Date(Date.UTC(YEAR, m + 1, 0)).getUTCDate()
    for (let d = 1; d <= length; d++) {
      const dow = (new Date(Date.UTC(YEAR, m, d)).getUTCDay() + 6) % 7 // Monday first
      const season = [1.05, 1, 1.5, 1.1, 0.95, 0.8, 0.7, 0.85, 1.1, 1.2, 1.25, 1.4][m]
      const weekend = dow >= 5 ? 1.35 : 1
      const quiet = rnd() < 0.07 ? 0.05 : 1
      const spike = m === 2 && d === 14 ? 4.2 : 1
      days.push(Math.round(7_000_000 * season * weekend * quiet * spike * (0.55 + rnd() * 0.9)))
    }
  }
  return days
}

const calendar = makeCalendar()
const months = []
const weekdays = Array(7).fill(0)
let at = 0
MONTHS.forEach((name, m) => {
  const length = new Date(Date.UTC(YEAR, m + 1, 0)).getUTCDate()
  let xp = 0
  for (let d = 1; d <= length; d++) {
    const n = calendar[at++]
    xp += n
    weekdays[(new Date(Date.UTC(YEAR, m, d)).getUTCDay() + 6) % 7] += n
  }
  months.push({ name, xp })
})

export const EXAMPLE_CLAN = {
  year: YEAR,
  name: 'Gielinor Legends',
  members: 412,
  active: 387,
  totalXp: calendar.reduce((a, b) => a + b, 0),
  facts: [
    { n: '387', of: '412', label: 'members gained XP' },
    { n: '4,213', label: 'levels gained' },
    { n: '58', label: 'level 99s' },
    { n: '33,915', label: 'boss kills' },
  ],
  identity: 'A clan of fighters.',
  podium: [
    { place: 1, name: 'Slayboy', xp: '+105.8M', skill: 'Slayer', hue: 42 },
    { place: 2, name: 'Minerva', xp: '+80.9M', skill: 'Mining', hue: 205 },
    { place: 3, name: 'Spectre', xp: '+75.0M', skill: 'Prayer', hue: 285 },
  ],
  awards: [
    { icon: 'flame', title: 'Iron will', blurb: 'The longest run of days in a row gaining XP.', who: 'Bronze Brenda', hue: 20, value: '193 days in a row' },
    { icon: 'bolt', title: 'The big day', blurb: 'The most XP in a single day.', who: 'Slayboy', hue: 42, value: '+14.2M on March 14' },
    { icon: 'sword', title: 'Boss hunter', blurb: 'Killed the most bosses.', who: 'Pker Pete', hue: 350, value: '2,841 kills' },
    { icon: 'trend', title: 'Rising star', blurb: 'Grew their total XP the most.', who: 'Fresh Fran', hue: 150, value: '+212% XP' },
    { icon: 'crown', title: '99 collector', blurb: 'Reached the most level 99s.', who: 'Spectre', hue: 285, value: '6 level 99s' },
    { icon: 'sun', title: 'Weekend warrior', blurb: 'Gained the biggest share of their XP on weekends.', who: 'Wintertodt Wes', hue: 95, value: '81% on weekends' },
  ],
  achievements: [
    { icon: 'chart', title: 'XP hoard', level: 4, tier: 'Platinum', line: '2.62B XP', next: 'Next: 3B XP (62%)' },
    { icon: 'sword', title: 'Boss squad', level: 3, tier: 'Gold', line: '33,915 kills', next: 'Next: 50,000 kills (47%)' },
    { icon: 'crown', title: '99 club', level: 3, tier: 'Gold', line: '58 level 99s', next: 'Next: 100 level 99s (38%)' },
    { icon: 'flame', title: 'Iron will', level: 5, tier: 'Legendary', line: '193 days', next: 'Every tier unlocked' },
    { icon: 'scroll', title: 'Clue chasers', level: 2, tier: 'Silver', line: '4,120 clues', next: 'Next: 10,000 clues (29%)' },
    { icon: 'flag', title: 'Race day', level: 0, tier: '', line: '2 finished', next: 'Next: 5 finished (40%)' },
  ],
  tiers: { won: 39, all: 55 },
  calendar,
  months,
  weekdays,
}
