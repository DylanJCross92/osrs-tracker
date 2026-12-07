// Where a dropdown menu should open. The room that counts is what the nearest scrolling or clipping parent shows (a modal's body, say), not the whole
// window, or a menu near the bottom of a modal is cut off by the modal while the window still has space below it.
export function clipBox(el) {
  let top = 0
  let bottom = window.innerHeight
  for (let p = el?.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p)
    if (/(auto|scroll|hidden|clip)/.test(`${o.overflowY} ${o.overflow}`)) {
      const b = p.getBoundingClientRect()
      top = Math.max(top, b.top)
      bottom = Math.min(bottom, b.bottom)
    }
  }
  return { top, bottom }
}

// Which way a menu, `need` pixels tall, opens from `el`, and how many pixels it may use on that side: it opens upward only when that side has more
// room than below and the menu does not fit below, and is kept to the room it has (the menu scrolls inside it).
export function placeMenu(el, need) {
  const r = el?.getBoundingClientRect()
  if (!r) return { up: false, room: need }
  const box = clipBox(el)
  const below = box.bottom - r.bottom - 10
  const above = r.top - box.top - 10
  const up = below < need && above > below
  return { up, room: Math.max(120, Math.min(need, up ? above : below)) }
}
