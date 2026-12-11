// The winter season, when profiles get their snow: all of December and the first five days of January, every year.
// Only the site itself: pictures made for sharing are never snowed.
export function isWinter(date = new Date()) {
  const month = date.getMonth()
  return month === 11 || (month === 0 && date.getDate() <= 5)
}
