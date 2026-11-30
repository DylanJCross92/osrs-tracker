// The server's clock, as this device sees it. Timers end at a moment in time, and every device counts down to it: so each one uses the server's time,
// not its own (a phone a minute out would otherwise show another minute left than the computer). The offset is learned each time the account's
// data is read or saved (the server sends `now` with it), allowing for the time the answer took to arrive. Signed out, there is nothing to learn and
// the device's own clock is used.
let offset = 0

export const serverNow = () => Date.now() + offset

/** Learns the difference from an answer that carried the server's time. `sentAt` is when the request left (ms), for the travel time. */
export function noteServerTime(serverIso, sentAt = null, receivedAt = Date.now()) {
  const server = Date.parse(serverIso)
  if (!Number.isFinite(server)) return
  const middle = sentAt != null ? (sentAt + receivedAt) / 2 : receivedAt
  offset = Math.round(server - middle)
}
export const resetServerClock = () => {
  offset = 0
}
export const clockOffset = () => offset
