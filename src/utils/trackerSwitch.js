// The tab bar at the top of the quest and diary tracker: Next up, All quests and Diaries, each with its count. Pure, so what they say is tested without a page.

const pct = (done, total) => (total ? Math.floor((done / total) * 100) : 0)

/**
 * The cards, from the tracker's numbers. `questStats`: { done, total, by: { F: { done, total } } }, `diaryStats`: { done, total, elites, cape },
 * `qp`: { have, total }. A free-to-play account sees its free quests only, and its diaries card says they are for members.
 */
export function switchCards({ members, questStats, diaryStats, qp, ready = null }) {
  const quests = members
    ? { done: questStats.done, total: questStats.total, unit: 'quests', note: qp.have >= qp.total ? 'Quest cape ready' : `${qp.have} of ${qp.total} quest points${ready ? `, ${ready} ready to start` : ''}` }
    : { done: questStats.by.F.done, total: questStats.by.F.total, unit: 'free quests', note: 'Free-to-play shows the free quests' }
  const diaries = members
    ? { done: diaryStats.done, total: diaryStats.total, unit: 'tiers', note: diaryStats.cape ? 'Diary cape ready' : `${diaryStats.elites} of 12 Elite diaries done` }
    : { done: 0, total: 0, unit: 'tiers', note: 'Switch to Members to track them', locked: true }
  return [
    { key: 'next', label: 'Next up', badge: ready || null },
    { key: 'quests', label: 'All quests', ...quests, pct: pct(quests.done, quests.total) },
    { key: 'diaries', label: 'Diaries', ...diaries, pct: pct(diaries.done, diaries.total) },
  ]
}

/** The tab to move to for an arrow key from the current one, wrapping round; null for any other key. */
export function nextTab(current, key, keys = ['next', 'quests', 'diaries']) {
  const i = keys.indexOf(current)
  if (key === 'ArrowRight' || key === 'ArrowDown') return keys[(i + 1) % keys.length]
  if (key === 'ArrowLeft' || key === 'ArrowUp') return keys[(i - 1 + keys.length) % keys.length]
  if (key === 'Home') return keys[0]
  if (key === 'End') return keys[keys.length - 1]
  return null
}
