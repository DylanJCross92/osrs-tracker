// Plans show on their profile by default. A plan its owner took off the profile is remembered here (in this browser), so it is not put back.
const KEY = 'tickgains-profile-hidden-plans-v1'

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}
function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-500)))
  } catch {
    /* the plan may be put back next time */
  }
}

export const isHiddenPlan = (id) => read().includes(id)
export function hidePlan(id) {
  if (id && !isHiddenPlan(id)) write([...read(), id])
}
export function unhidePlan(id) {
  if (id && isHiddenPlan(id)) write(read().filter((x) => x !== id))
}
