// Tab-to-fill for player name boxes: v-tab-complete="suggestions" on the input. The rest of the first suggestion that starts with what is typed shows
// in grey, and Tab (or the right arrow at the end of the text) fills it in. With nothing to fill, Tab moves on as usual.
// suggestions: [{ displayName?, username }]. After filling, the input gets its normal `input` event, then `tabcomplete` with the player in `detail`.

// Case, spaces, hyphens and underscores do not matter in a RuneScape name. One character in, one out, so lengths still line up.
const plain = (v) => String(v ?? '').toLowerCase().replace(/[ _\- ]/g, ' ')

/** The suggestion that would complete `typed`: { name, player }, or null. A name already typed in full is left alone. */
export function completionFor(typed, suggestions) {
  const term = plain(typed)
  if (!term.trim()) return null
  let found = null
  for (const player of suggestions || []) {
    const name = String(player?.displayName || player?.username || '')
    const p = plain(name)
    if (p === term) return null
    if (!found && p.startsWith(term)) found = { name, player }
  }
  return found
}

// Only while someone is typing at the end of the text.
function wanted(el) {
  if (document.activeElement !== el || el.disabled || el.readOnly) return null
  if (el.selectionStart != null && (el.selectionStart !== el.value.length || el.selectionEnd !== el.value.length)) return null
  return completionFor(el.value, el._tabList)
}

// Tags of its own, so no page's styles for spans and the like reach the grey text.
const tag = (name, text) => Object.assign(document.createElement(name), { textContent: text })
const COPIED = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'textTransform', 'textIndent', 'paddingLeft', 'paddingRight']

function clear(el) {
  el._tabGhost?.remove()
  el._tabGhost = null
}

function draw(el) {
  const hit = wanted(el)
  if (!hit) return clear(el)
  let ghost = el._tabGhost
  if (!ghost) {
    ghost = el._tabGhost = document.createElement('tab-ghost')
    ghost.setAttribute('aria-hidden', 'true')
  }
  ghost.replaceChildren(tag('tg-typed', el.value), tag('tg-rest', hit.name.slice(el.value.length)), tag('tg-key', 'Tab'))
  if (ghost.previousSibling !== el) el.after(ghost)
  const css = getComputedStyle(el)
  for (const key of COPIED) ghost.style[key] = css[key]
  // The borders come from the styles, never el.clientLeft / clientWidth: on an input Firefox counts the padding in those, which put the grey text one
  // padding too far to the right.
  const left = parseFloat(css.borderLeftWidth) || 0
  const right = parseFloat(css.borderRightWidth) || 0
  Object.assign(ghost.style, {
    left: `${el.offsetLeft + left}px`,
    top: `${el.offsetTop}px`,
    width: `${el.offsetWidth - left - right}px`,
    height: `${el.offsetHeight}px`,
  })
}

function onKey(e) {
  const el = e.currentTarget
  if ((e.key !== 'Tab' && e.key !== 'ArrowRight') || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
  const hit = wanted(el)
  if (!hit) return
  e.preventDefault()
  el.value = hit.name
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new CustomEvent('tabcomplete', { detail: hit.player }))
  clear(el)
}

const REDRAW = ['input', 'focus', 'keyup', 'click']

export const vTabComplete = {
  mounted(el, binding) {
    el._tabList = binding.value
    el._tabRedraw = () => draw(el)
    el._tabClear = () => clear(el)
    for (const name of REDRAW) el.addEventListener(name, el._tabRedraw)
    el.addEventListener('blur', el._tabClear)
    el.addEventListener('keydown', onKey)
  },
  // New suggestions arrived, or the page changed the text.
  updated(el, binding) {
    el._tabList = binding.value
    draw(el)
  },
  beforeUnmount(el) {
    clear(el)
    for (const name of REDRAW) el.removeEventListener(name, el._tabRedraw)
    el.removeEventListener('blur', el._tabClear)
    el.removeEventListener('keydown', onKey)
  },
}
