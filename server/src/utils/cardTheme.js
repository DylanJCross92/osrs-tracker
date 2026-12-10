// Puts a profile theme on a share picture: the card's own warm browns and golds are swapped for the theme's colours, and its cape is placed beside
// the TickGains mark (the node marked `brand`).

const swaps = (c) => ({
  '#16130e': c.bg, '#0e0c09': c.edge, '#3a2e14': c.glow, '#1d1810': c.panel, '#211c14': c.panel, '#1c1710': c.panel,
  '#2a2314': c.panelAlt, '#2a2210': c.panelAlt, '#241f15': c.panelAlt, '#40361f': c.border, '#352d1d': c.border, '#5c4e2a': c.borderStrong, '#6a5a2c': c.borderStrong,
  '#f0c976': c.gold, '#d9af52': c.gold, '#e4b84f': c.gold, '#b98a2e': c.gold, '#fff0b8': c.goldBright, '#fff1c4': c.goldBright,
  '#ece4d3': c.text, '#d8ccae': c.text, '#a99a79': c.muted,
  // The level 99 and milestone cards' own shades.
  '#fff2c0': c.goldBright, '#f2cd78': c.gold, '#c99634': c.gold, '#8a6416': c.borderStrong, '#5a4414': c.glow, '#2a2112': c.panel, '#2c210d': c.panelAlt, '#1a1409': c.bg, '#17110a': c.bg, '#100d08': c.edge,
})
const GOLD_RGBA = /rgba\(\s*(?:240,\s*201,\s*118|217,\s*175,\s*82|245,\s*209,\s*118),/g
const CAPE_HEIGHT = 46

export function dressCard(tree, colours, cape = null) {
  const map = swaps(colours)
  const recolour = (v) => (v.startsWith('data:') ? v : v.replace(/#[0-9a-fA-F]{6}\b/g, (m) => map[m.toLowerCase()] || m).replace(GOLD_RGBA, `rgba(${colours.goldRgb},`))
  const walk = (v) => {
    if (typeof v === 'string') return recolour(v)
    if (Array.isArray(v)) return v.map(walk)
    if (!v || typeof v !== 'object') return v
    const copy = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
    if (!v.brand || !cape) return copy
    const height = Math.round(CAPE_HEIGHT * (v.brand === 'small' ? 0.55 : 1))
    const width = Math.round(height * cape.ratio)
    return {
      type: 'div',
      props: {
        style: { display: 'flex', alignItems: 'center', gap: v.brand === 'small' ? 8 : 14 },
        children: [{ type: 'img', props: { src: cape.uri, width, height, style: { width, height } } }, copy],
      },
    }
  }
  return walk(tree)
}
