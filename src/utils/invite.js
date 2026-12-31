const enc = encodeURIComponent

// An invite is a link, like a challenge: /invite/<name> opens Compare with the inviter filled in. The browser also remembers who it came from for
// 30 days (the first link wins), and sends that along when the visitor signs up, so the inviter and the new account can be connected once the new
// account claims its profile (see server friends.service.js). Nothing here is stored on the account.
const KEY = 'tickgains:invite'
const DAYS = 30
const NAME_RE = /^[A-Za-z0-9 _-]{1,12}$/
const SOURCES = ['invite', 'challenge']

export const inviteUrl = (username, mode) => `${window.location.origin}/invite/${enc(username)}${mode === 'hardcore' ? '?world=hardcore' : ''}`

/** The line that goes with the link. */
export const inviteText = () => 'I track my OSRS gains on TickGains. Add me there and see how we stack up.'

/** Remembers who this browser's visitor came from, unless it already remembers someone recent. Returns true when it saved it. */
export function rememberInvite(from, source = 'invite', now = Date.now()) {
  const name = String(from || '').trim()
  if (!NAME_RE.test(name) || readInvite(now)) return false
  try {
    localStorage.setItem(KEY, JSON.stringify({ from: name, source: SOURCES.includes(source) ? source : 'invite', at: now }))
    return true
  } catch {
    return false
  }
}

/** { from, source } for the link this browser came through in the last 30 days, or null. */
export function readInvite(now = Date.now()) {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (!v || typeof v.from !== 'string' || !NAME_RE.test(v.from) || !Number.isFinite(v.at) || now - v.at > DAYS * 86_400_000) return null
    return { from: v.from, source: SOURCES.includes(v.source) ? v.source : 'invite' }
  } catch {
    return null
  }
}

export function forgetInvite() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nothing kept */
  }
}
