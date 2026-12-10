// The winter season, when profiles get their snow: all of December and the first five days of January, every year.
// The share pictures drawn by the server follow the same rule (server/src/utils/winter.js).
export function isWinter(date = new Date()) {
  const month = date.getMonth()
  return month === 11 || (month === 0 && date.getDate() <= 5)
}
