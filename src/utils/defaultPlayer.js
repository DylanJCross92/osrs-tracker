// Which player a name box starts with: the profile selected in the account menu, unless the visitor typed or picked another name in that box
// since they last switched profile. A switch (or signing in) is a fresh start, so it replaces what was typed before.
const SWITCHED = 'tickgains-profile-switched-at'
const KEY = (box) => `tickgains-manual-player:${box}`

const read = (key) => {
  try {
    return localStorage.getItem(key) || ''
  } catch {
    return ''
  }
}
const write = (key, value) => {
  try {
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  } catch {
    /* storage unavailable */
  }
}

/** A profile was just selected (or the account was signed in to): names typed before this no longer count. */
export function markProfileSwitch() {
  write(SWITCHED, String(Date.now()))
}

/** The visitor typed or picked this name in the box called `box`. */
export function rememberManualPlayer(box, name) {
  const n = String(name || '').trim()
  if (!n) return
  write(KEY(box), JSON.stringify({ name: n, at: Date.now() }))
}

/** The name typed or picked in that box since the last switch, or '' when there is none. */
export function manualPlayer(box) {
  try {
    const saved = JSON.parse(read(KEY(box)) || 'null')
    if (!saved?.name || !(saved.at > Number(read(SWITCHED) || 0))) return ''
    return String(saved.name)
  } catch {
    return ''
  }
}

export function forgetManualPlayer(box) {
  write(KEY(box), '')
}
