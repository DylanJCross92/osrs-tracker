// A made-up year, only for the example slides on the Wrapped page. Nobody's real numbers, and the page says so on every slide.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const MONTH_XP = [420, 510, 640, 480, 560, 700, 1300, 890, 760, 640, 820, 780]

// Boss, clue and minigame scores have been saved since December 2026, so no year up to then can be told as that year's own: those slides give
// all-time totals and what was gained since saving began, and the examples must not promise more.
const SCORES_SAVED_FROM = 2026

function exampleActivities(whole) {
  const boss = (name, total, gain) => ({ name, label: name, value: whole ? `+${gain}` : total, change: whole ? null : `+${gain}` })
  const tier = (label, total, gain) => ({ label, value: whole ? `+${gain}` : total, change: whole ? null : `+${gain}` })
  return {
    bosses: {
      headline: whole ? 612 : 1940,
      unit: whole ? 'boss kills this year' : 'boss kills, all time',
      art: 'Vorkath.png',
      line: whole ? '7 bosses hunted' : 'across 7 bosses',
      note: whole ? '1,940 all time' : '+38 since Dec 1',
      rows: [boss('Vorkath', '714', whole ? 214 : 21), boss('Zulrah', '502', whole ? 167 : 12), boss('Barrows Chests', '388', whole ? 120 : 5), boss('Giant Mole', '147', whole ? 58 : 0)].map((r) => (r.change === '+0' ? { ...r, change: null } : r)),
    },
    extras: {
      kicker: 'Clues and more',
      headline: whole ? 86 : 240,
      unit: whole ? 'clue scrolls this year' : 'clue scrolls, all time',
      note: whole ? '240 all time' : '+6 since Dec 1',
      tiles: [tier('Easy', '96', whole ? 30 : 3), tier('Medium', '92', whole ? 34 : 2), tier('Hard', '52', whole ? 22 : 1)],
      rows: [
        { name: 'Collections Logged', label: 'Collections Logged', value: '212', change: whole ? '+48' : '+4' },
        { name: 'Rifts closed', label: 'Rifts closed', value: '95', change: whole ? '+40' : '+3' },
      ],
    },
  }
}

export function exampleWrapped(year) {
  const months = MONTHS.map((label, i) => ({ key: `${year}-${String(i + 1).padStart(2, '0')}`, label, xp: MONTH_XP[i] * 1000 }))
  const day = (m, d) => `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  return {
    year,
    displayName: 'Adventurer',
    totalXp: 8_500_000,
    daily: true,
    activeDays: 142,
    trackedDays: 300,
    xpPerActiveDay: 59_900,
    ninetyNineWorths: 0.7,
    from: day(1, 1),
    to: day(12, 31),
    months,
    busiestMonth: months[6],
    busiestWeekday: { weekday: 'Saturday' },
    skills: [
      { skill: 'Mining', xp: 5_300_000, share: 0.62, levelStart: 70, levelEnd: 84 },
      { skill: 'Smithing', xp: 1_200_000 },
      { skill: 'Strength', xp: 800_000 },
    ],
    bestDay: { day: day(7, 18), xp: 412_000, skill: 'Mining', skillXp: 380_000 },
    streak: { days: 34, start: day(6, 28), end: day(7, 31) },
    levelsGained: 96,
    totalLevel: { start: 1412, end: 1508 },
    ninetyNines: [{ skill: 'Agility', day: day(9, 2) }],
    maxed: false,
    milestones: [
      { kind: 'xp', label: '50M total XP', day: day(3, 14) },
      { kind: 'total', label: '1,500 total level', day: day(10, 9) },
      { kind: 'base', label: 'Base 60 in every skill', day: day(11, 21) },
    ],
    activities: exampleActivities(year > SCORES_SAVED_FROM),
    persona: { key: 'specialist', title: 'The Specialist', line: '62% of your XP went into Mining.' },
  }
}
