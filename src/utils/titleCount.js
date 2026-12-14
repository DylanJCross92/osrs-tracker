// The number of notifications waiting, shown in the browser tab: "(3) Your dashboard | TickGains". Every title goes through here, so a change of page
// keeps the number and a change of number keeps the page's title.
//
// The number is for the person looking at the tab, not part of the page's name. Google Analytics reads document.title for every hit it sends,
// so scripts that read it are given the title without the number; the tab still shows it (the browser draws it from the <title> element).
const PREFIX = /^\(\d+\+?\)\s+/
let count = 0

/** A title without the number, for anything that saves or reports the page's name. */
export const plainTitle = (title = document.title) => String(title).replace(PREFIX, '')

/** What the tab shows, number and all. */
export const tabTitle = () => document.querySelector('title')?.textContent || ''

const native = typeof Document === 'undefined' ? null : Object.getOwnPropertyDescriptor(Document.prototype, 'title')
if (native) {
  Object.defineProperty(document, 'title', {
    configurable: true,
    get: () => plainTitle(native.get.call(document)),
    set: (title) => native.set.call(document, title),
  })
}

const counted = (title) => (count > 0 ? `(${count > 99 ? '99+' : count}) ${title}` : title)

export function setPageTitle(title) {
  document.title = counted(plainTitle(title))
}
export function setTitleCount(n) {
  count = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
  document.title = counted(plainTitle())
}
