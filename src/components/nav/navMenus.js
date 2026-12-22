// The site's navigation: Home, then four tabs that each have a dropdown of their pages. Clicking a tab itself goes to its `to`;
// a new page is one more line in a dropdown here. `routes` are the route names that light a tab up. Icons are single stroke paths on a 24 by 24 grid.

export const ICONS = {
  home: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6',
  dial: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z',
  calc: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  scroll: 'M7 4h11v13a3 3 0 01-3 3H6a2 2 0 01-2-2v-1h9M7 4v10M10 8h5M10 11h5',
  book: 'M12 6C9 4 6 4 4 5v14c2-1 5-1 8 1 3-2 6-2 8-1V5c-2-1-5-1-8 1zM12 6v14',
  table: 'M4 5h16v14H4zM4 10h16M10 5v14',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
  cup: 'M8 4h8v6a4 4 0 01-8 0zM8 6H4c0 3 2 5 4 5M16 6h4c0 3-2 5-4 5M12 14v4M8 20h8',
  scales: 'M12 4v16M7 20h10M5 7h14M5 7l-3 6h6zM19 7l-3 6h6z',
  fire: 'M12 3c1 4 6 5 6 11a6 6 0 01-12 0c0-2 1-4 2-5 0 2 1 3 2 3 0-3 0-6 2-9z',
  banner: 'M6 21V4h12l-3 4 3 4H6',
  timer: 'M12 7a7 7 0 100 14 7 7 0 000-14zM12 10.5V14l2.5 1.5M9.5 3h5M12 3v4',
  star: 'M12 4l2.4 5 5.6.7-4 3.9 1 5.4-5-2.7-5 2.7 1-5.4-4-3.9 5.6-.7z',
  plus: 'M12 5v14M5 12h14',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 3 10 3c1 0 2 2 2 4 0-2 1-4 2-4 3 0 1 4-2 4',
  twins: 'M9 6a6 6 0 100 12 6 6 0 000-12zM15 6a6 6 0 100 12 6 6 0 000-12z',
  coin: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v10M15 9c-1-1.5-6-1.5-6 1s6 1.5 6 4-5 2.5-6 1',
}

export const HOME = { id: 'home', name: 'Home', icon: ICONS.home, to: { name: 'players' }, routes: ['players', 'playerDetail', 'weeklyShareCard'] }

export const MENUS = [
  {
    id: 'discover',
    name: 'Discover',
    to: { name: 'discover' },
    icon: ICONS.eye,
    blurb: 'See what everyone is doing and where you stand among them.',
    routes: ['discover', 'campfires', 'leaderboard', 'compare', 'wrappedLanding', 'wrapped', 'twin'],
    pages: [
      { name: 'Live activity', note: 'Level-ups and big days as they land', icon: ICONS.eye, to: { name: 'discover' } },
      { name: 'Leaderboards', note: 'Every account type, build and boss', icon: ICONS.cup, to: { name: 'leaderboard' } },
      { name: 'Campfires', note: 'Who is training what today', icon: ICONS.fire, to: { name: 'campfires' } },
      { name: 'Compare players', note: 'Two names, side by side', icon: ICONS.scales, to: { name: 'compare' } },
      { name: 'Wrapped', note: 'Your year in one story', icon: ICONS.gift, to: { name: 'wrappedLanding' } },
      { name: 'Account twin', note: 'Who grew just like you', icon: ICONS.twins, to: { name: 'twin' } },
    ],
  },
  {
    id: 'plan',
    name: 'Planner',
    to: { name: 'planner' },
    icon: ICONS.dial,
    blurb: 'Work out the road to your next level, quest or cape.',
    routes: ['sharedPlan', 'calculators', 'skillCalculator', 'skillGoalCalculator', 'quests', 'planGuides', 'planGuide', 'ranking', 'comparison', 'guides', 'questAll', 'questXp', 'questPage', 'xpTable', 'afk', 'moneyMaking'],
    routePrefix: 'planner',
    pages: [
      { name: 'Account Planner', note: 'Goals, routes and hours', icon: ICONS.dial, to: { name: 'planner' } },
      { name: 'Skill calculators', note: 'Every method, priced', icon: ICONS.calc, to: { name: 'calculators' } },
      { name: 'Item goals', note: 'Odds for the items you chase', icon: ICONS.eye, to: { name: 'plannerNew', query: { type: 'items' } } },
      { name: 'Quests and diaries', note: 'What you can do next', icon: ICONS.scroll, to: { name: 'quests' } },
      { name: 'Quest guides', note: 'Requirements, time and XP', icon: ICONS.scroll, to: { name: 'questAll' } },
      { name: 'Plan guides', note: 'Ready-made routes', icon: ICONS.book, to: { name: 'planGuides' } },
      { name: 'Method comparisons', note: 'Two methods, side by side', icon: ICONS.table, to: { name: 'comparison' } },
      { name: 'Skill guide maps', note: 'Where to train, on a map', icon: ICONS.eye, to: { name: 'guides' } },
      { name: 'AFK training', note: 'Leave it running', icon: ICONS.dial, to: { name: 'afk' } },
      { name: 'Money making', note: 'Skills that pay', icon: ICONS.table, to: { name: 'moneyMaking' } },
      { name: 'XP table', note: 'Every level and the XP it takes', icon: ICONS.table, to: { name: 'xpTable' } },
    ],
  },
  {
    id: 'clans',
    name: 'Clans',
    to: { name: 'clans' },
    icon: ICONS.banner,
    blurb: 'Train with others, race them and settle it on the board.',
    routes: ['clans', 'clan', 'myClans', 'clanNew', 'clanJoin', 'competition'],
    pages: [
      { name: 'All clans', note: 'Browse them and ask to join', icon: ICONS.banner, to: { name: 'clans' } },
      { name: 'Weekly race', note: 'Open to anyone, new each Monday', icon: ICONS.timer, to: { name: 'clan', params: { slug: 'tickgains-weekly' } } },
      { name: 'My clans', note: 'Members, requests and boards', icon: ICONS.star, to: { name: 'myClans' } },
      { name: 'Start a clan', note: 'Invite your friends', icon: ICONS.plus, to: { name: 'clans', query: { new: '1' } } },
    ],
  },
  {
    id: 'market',
    name: 'GE Prices',
    to: { name: 'items' },
    icon: ICONS.coin,
    blurb: 'Grand Exchange prices, what is moving and the items you watch.',
    routes: ['items', 'item'],
    pages: [
      { name: 'Grand Exchange', note: 'Search, movers and your watch list', icon: ICONS.coin, to: { name: 'items' } },
      { name: 'All items', note: 'Every item, ready to sort', icon: ICONS.table, to: { name: 'items', query: { browse: '1' } } },
    ],
  },
]

/** The id of the tab (or 'home') a route belongs to, or '' when none does. */
export function sectionOf(routeName) {
  const name = String(routeName || '')
  if (HOME.routes.includes(name)) return HOME.id
  return MENUS.find((c) => c.routes.includes(name) || (c.routePrefix && name.startsWith(c.routePrefix)))?.id || ''
}
