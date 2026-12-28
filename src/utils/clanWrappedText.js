// The words and pictures of the Clan Wrapped page: what each award and achievement is called, what it says, and how a number reads in it.
// The numbers come from the server (server/src/utils/clanWrapped.js); this is only how they are told.
import { formatXp } from '@/utils/osrsSkills'

const num = (n) => Number(n).toLocaleString('en-US')

// Small line pictures (24 by 24, drawn with a stroke) the awards and achievements share.
export const ICONS = {
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  flame: 'M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 2 2 2 0-3-1-4 0-7z',
  calendar: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  bolt: 'M13 2L5 14h6l-1 8 8-12h-6z',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  up: 'M12 20V6M6 12l6-6 6 6',
  star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  sword: 'M5 19L19 5M14 5h5v5M7 14l3 3M4 20l3-3',
  scroll: 'M7 4h11v13a3 3 0 0 1-3 3H6a3 3 0 0 0 3-3V4zM7 4a2 2 0 0 0-2 2v2h4M12 9h4M12 13h4',
  crown: 'M4 18h16l1-10-5 4-4-7-4 7-5-4z',
  flag: 'M5 21V4M5 4h12l-2 4 2 4H5',
  sparkle: 'M12 3v5M12 16v5M3 12h5M16 12h5M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 1 0 0-5M17 14c2.5 0 4 1.6 4 4',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
}

const dayText = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' })

// In the order the server hands them out. text() reads the value (and the extra the server sent with it).
export const AWARDS = {
  mvp: { title: 'Clan MVP', blurb: 'Gained the most XP of anyone.', icon: 'trophy', text: (a) => `+${formatXp(a.value)} XP` },
  racer: { title: 'Race champion', blurb: 'Won the most races.', icon: 'flag', text: (a) => `${num(a.value)} ${a.value === 1 ? 'win' : 'wins'}` },
  ninetynine: { title: '99 collector', blurb: 'Reached the most level 99s.', icon: 'crown', text: (a) => `${num(a.value)} level ${a.value === 1 ? '99' : '99s'}` },
  hunter: { title: 'Boss hunter', blurb: 'Killed the most bosses.', icon: 'sword', text: (a) => `${num(a.value)} kills` },
  clues: { title: 'Clue hunter', blurb: 'Solved the most clue scrolls.', icon: 'scroll', text: (a) => `${num(a.value)} clues` },
  streak: { title: 'Iron will', blurb: 'The longest run of days in a row gaining XP.', icon: 'flame', text: (a) => `${num(a.value)} days in a row` },
  steady: { title: 'Never missed a beat', blurb: 'Gained XP on the most days.', icon: 'calendar', text: (a) => `${num(a.value)} days` },
  bigday: { title: 'The big day', blurb: 'The most XP in a single day.', icon: 'bolt', text: (a) => `+${formatXp(a.value)} on ${dayText(a.extra)}` },
  rising: { title: 'Rising star', blurb: 'Grew their total XP the most.', icon: 'trend', text: (a) => `+${num(a.value)}% XP` },
  levels: { title: 'Level machine', blurb: 'Gained the most levels.', icon: 'up', text: (a) => `${num(a.value)} levels` },
  allrounder: { title: 'Jack of all trades', blurb: 'Trained the most different skills.', icon: 'star', text: (a) => `${num(a.value)} skills` },
  specialist: { title: 'The specialist', blurb: 'Put the most of their XP into one skill.', icon: 'target', text: (a) => `${num(a.value)}% in ${a.extra}` },
  weekend: { title: 'Weekend warrior', blurb: 'Gained the biggest share of their XP on weekends.', icon: 'sun', text: (a) => `${num(a.value)}% on weekends` },
  rookie: { title: 'Rookie of the year', blurb: 'The newest member who gained the most.', icon: 'sparkle', text: (a) => `+${formatXp(a.value)} XP` },
}

export const TIER_NAMES = ['Locked', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Legendary']

const fmt = { xp: formatXp, num }
export const ACHIEVEMENT_COPY = {
  xp: { title: 'XP hoard', blurb: 'XP gained together.', icon: 'chart', unit: 'XP' },
  members: { title: 'Full house', blurb: 'People in the clan.', icon: 'people', unit: 'members' },
  active: { title: 'All hands', blurb: 'Members who gained XP.', icon: 'bolt', unit: 'active' },
  ninetynines: { title: '99 club', blurb: 'Level 99s reached.', icon: 'crown', unit: 'level 99s' },
  kills: { title: 'Boss squad', blurb: 'Boss kills together.', icon: 'sword', unit: 'kills' },
  clues: { title: 'Clue chasers', blurb: 'Clue scrolls solved.', icon: 'scroll', unit: 'clues' },
  levels: { title: 'Level up', blurb: 'Levels gained together.', icon: 'up', unit: 'levels' },
  events: { title: 'Race day', blurb: 'Races and bingos finished.', icon: 'flag', unit: 'finished' },
  bigday: { title: 'Big day', blurb: 'The clan\'s best single day.', icon: 'bolt', unit: 'XP' },
  streak: { title: 'Iron will', blurb: 'The longest streak of days in a row.', icon: 'flame', unit: 'days' },
  newcomers: { title: 'Fresh blood', blurb: 'People who joined this year.', icon: 'sparkle', unit: 'new' },
}
export const achievementValue = (a, n) => (fmt[a.fmt] || num)(n)

/** How far through the next tier an achievement is, 0 to 100 (100 once every tier is unlocked). */
export function achievementProgress(a) {
  if (a.next == null) return 100
  const from = a.level ? a.tiers[a.level - 1] : 0
  return Math.max(0, Math.min(100, Math.round(((a.value - from) / (a.next - from)) * 100)))
}

const MAXED_XP = 4_600_000_000
/** What the clan's XP comes to in accounts: "0.57 maxed accounts' worth of XP". */
export function maxedLine(totalXp) {
  const n = totalXp / MAXED_XP
  if (n >= 1) return `That is ${n >= 10 ? Math.round(n) : n.toFixed(1)} maxed accounts' worth of XP.`
  return `That is ${Math.max(Math.round(n * 100), 1)}% of a maxed account's XP.`
}

const IDENTITY = {
  combat: { label: 'A clan of fighters', line: (s) => `${s}% of the XP went into combat skills.` },
  gathering: { label: 'A clan of gatherers', line: (s) => `${s}% of the XP went into mining, fishing, woodcutting and the like.` },
  artisan: { label: 'A clan of crafters', line: (s) => `${s}% of the XP went into making things.` },
  support: { label: 'A clan of explorers', line: (s) => `${s}% of the XP went into agility, thieving and sailing.` },
  mixed: { label: 'A well rounded clan', line: () => 'The XP was spread across every kind of skill.' },
}
export const identityOf = (id) => {
  const text = IDENTITY[id?.key] || IDENTITY.mixed
  return { label: text.label, line: text.line(id?.share || 0) }
}

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
