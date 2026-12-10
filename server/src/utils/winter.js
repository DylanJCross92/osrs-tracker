// The winter season, when share pictures get their snow: all of December and the first five days of January, every year (the site follows the
// same rule, src/utils/winter.js).
export function isWinter(date = new Date()) {
  const month = date.getUTCMonth()
  return month === 11 || (month === 0 && date.getUTCDate() <= 5)
}

const DRIFT = [
  { d: 'M0 22C90 6 170 30 290 20S480 4 600 19S800 36 920 18S1110 8 1200 20V40H0Z', fill: '#b8cde8', opacity: 0.45 },
  { d: 'M0 31C110 18 220 38 340 29S540 16 680 30S900 40 1030 27S1150 24 1200 29V40H0Z', fill: '#eef5fd', opacity: 0.92 },
]

/** The card with a drift of snow along the bottom, behind everything on it. */
export function snowed(tree, { width = 1200 } = {}) {
  const height = width >= 1000 ? 34 : 17
  const drift = {
    type: 'svg',
    props: { width, height, viewBox: '0 0 1200 40', preserveAspectRatio: 'none', style: { position: 'absolute', left: 0, bottom: 0 }, children: DRIFT.map((p) => ({ type: 'path', props: p })) },
  }
  // Positioned things are painted over the others, so what was on the card is positioned too (where it already was) to stay in front of the snow.
  const above = (child) => (child.props?.style?.position === 'absolute' ? child : { ...child, props: { ...child.props, style: { ...child.props?.style, position: 'relative' } } })
  return { ...tree, props: { ...tree.props, style: { ...tree.props.style, position: 'relative' }, children: [drift, ...[].concat(tree.props.children).filter(Boolean).map(above)] } }
}
