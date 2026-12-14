// The number of notifications waiting, shown in the browser tab: "(3) Your dashboard | TickGains". Every title goes through here, so a change of page
// keeps the number and a change of number keeps the page's title.
const PREFIX = /^\(\d+\+?\)\s+/
let count = 0

/** A title without the number, for anything that saves or reports the page's name. */
export const plainTitle = (title = document.title) => String(title).replace(PREFIX, '')

const counted = (title) => (count > 0 ? `(${count > 99 ? '99+' : count}) ${title}` : title)

export function setPageTitle(title) {
  document.title = counted(plainTitle(title))
}
export function setTitleCount(n) {
  count = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
  document.title = counted(plainTitle())
}
