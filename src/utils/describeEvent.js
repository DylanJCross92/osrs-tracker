// How one recorded event reads in a visitor's journey: "Viewed a page /player/zezima", "Shared a weekly card (link)".
// Detail keys that only repeat the page or add noise are left out.
import { landingOrigin } from './visitOrigin.js'

const SKIP = new Set(['page_title', 'route_name', 'page_path', 'shared_kind'])

// A shared planner link: where the click came from, and (added by the server) whose saved plan it matches. The plan code is not for reading.
function describeShareLinkOpened(props) {
  const parts = []
  if (props.goals != null) parts.push(`goals: ${props.goals}`)
  if (props.source) parts.push(props.source === 'direct' ? 'from: no referrer (a chat app or typed in)' : `from: ${props.source}`)
  if (props.same_plan_as) parts.push(`same plan as: ${props.same_plan_as}`)
  return parts.join(' · ')
}

// Things the site did by itself (a page loading, a nudge appearing, a lookup finishing), not something a person chose to do. Any name ending in
// _view, _viewed or _shown is one too. The journey shows these only when asked, so what the person did is easy to follow.
const BACKGROUND = new Set([
  'page_interacted', 'session_resumed', 'session_link_restore', 'quick_tools_announce', 'campfires_open', 'guide_open', 'clan_invite_open', 'level_99_celebration',
  'planner_template_personalized', 'planner_recommended_personalized', 'smart_planner_personalized', 'planner_player_loaded', 'player_search_result', 'claim_pinged',
  'nav_open', 'sign_up_started', 'tracker_player_loaded', 'planner_tray_build',
])
// A search that carries `matches` is the suggestion list answering as someone types; the search they chose to make has none.
export const isBackground = (name, props = {}) =>
  BACKGROUND.has(name) || (name !== 'spa_page_view' && /_(view|viewed|shown)$/.test(String(name))) || (name === 'player_search' && props.matches != null)

// The common things people do, in plain words. Each takes the event's details and gives the sentence, and the detail keys it already used.
const quote = (v) => (v ? `“${v}”` : '')
const SAID = {
  nav_pick: (p) => ({ text: p.label ? `Chose ${quote(p.label)}${p.menu ? ` in the ${p.menu} menu` : ' from the menu'}` : 'Chose something from the menu', used: ['label', 'menu'] }),
  player_search: (p) => ({ text: p.player ? `Searched for ${p.player}` : 'Searched for a player', used: ['player'] }),
  player_added: (p) => ({ text: p.player ? `Added ${p.player} to track` : 'Added a new player to track', used: ['player'] }),
  planner_plan_saved: (p) => ({ text: 'Saved a plan', detail: p.goals != null ? `${p.goals} goals` : '', used: ['goals'] }),
  search_started: () => ({ text: 'Started typing a player name', used: [] }),
  planner_tray_started: (p) => ({ text: 'Made a plan from their picks', detail: [p.goals != null && `${p.goals} goals`, p.skills != null && `${p.skills} skills`, p.quests ? `${p.quests} quests` : ''].filter(Boolean).join(' \u00b7 '), used: ['goals', 'skills', 'quests', 'hasPlayer'] }),
  tracker_link_click: (p) => ({ text: 'Clicked through to the quest tracker', detail: p.place ? `from: ${p.place}` : '', used: ['place'] }),
  planner_new_plan: () => ({ text: 'Started a new plan', used: [] }),
  planner_ironman: () => ({ text: 'Chose Ironman in the planner', used: ['iron'] }),
  quest_goal_added: () => ({ text: 'Added a quest goal', used: [] }),
  outbound_click: (p) => ({ text: p.host ? `Clicked out to ${p.host}` : 'Clicked a link out of the site', used: ['host'] }),
  sign_up_click: (p) => ({ text: 'Clicked Sign up', detail: p.where ? `where: ${p.where}` : '', used: ['where'] }),
  sign_up: (p) => ({ text: 'Signed up', detail: p.method ? String(p.method).replace(/_/g, ' ') : '', used: ['method'] }),
  feedback_open: () => ({ text: 'Opened the feedback form', used: [] }),
  feedback_sent: () => ({ text: 'Sent feedback', used: [] }),
  claim_started: () => ({ text: 'Started claiming a profile', used: ['ping'] }),
  player_link_click: (p) => ({ text: 'Clicked a player link', detail: p.page ? `on: ${p.page}` : '', used: ['page', 'section'] }),
}

const humanize = (name) => {
  const text = String(name).replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** { text, detail, kind, background } for an event name and its details. kind is 'page' for a page view and 'action' for everything else; background is true for what the site did by itself. */
export function describeEvent(name, props = {}) {
  // The first page of a visit also says where the visit came from.
  if (name === 'spa_page_view') {
    const origin = landingOrigin(props)
    return { kind: 'page', text: 'Viewed', detail: String(props.page_path || '/'), ...(origin && { origin }) }
  }
  if (name === 'login') return { kind: 'action', text: 'Signed in', detail: props.method ? String(props.method).replace(/_/g, ' ') : '' }
  if (name === 'session_resumed') return { kind: 'action', text: 'Came back (still signed in)', detail: '', background: true }
  if (name === 'planner_share_link_opened') return { kind: 'action', text: humanize(name), detail: describeShareLinkOpened(props) }
  // A search shows who was searched for, so the name's length (kept for older records) adds nothing.
  const background = isBackground(name, props)
  const said = SAID[name]?.(props)
  const named = typeof props.player === 'string' && props.player !== ''
  const left = Object.entries(props).filter(([k]) => !said?.used.includes(k))
  const detail = left
    .filter(([k, v]) => !SKIP.has(k) && !(named && k === 'username_length') && v !== '' && v != null)
    .map(([k, v]) => (typeof v === 'boolean' ? (v ? k.replace(/_/g, ' ') : '') : `${k.replace(/_/g, ' ')}: ${v}`))
    .filter(Boolean)
    .join(' · ')
  if (said) return { kind: 'action', text: said.text, detail: [said.detail, detail].filter(Boolean).join(' · '), background }
  return { kind: 'action', text: humanize(name), detail, background }
}
