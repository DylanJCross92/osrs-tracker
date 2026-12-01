/**
 * Where a tooltip goes: centred above its target, flipped below when there is no room above, and kept inside the viewport.
 * `target` and `viewport` are { left, top, right, bottom } / { width, height }; `tip` is { width, height }. Returns { left, top, below }.
 */
export function tooltipPosition(target, tip, viewport, { gap = 8, edge = 8 } = {}) {
  const below = target.top - tip.height - gap < edge
  const top = below ? target.bottom + gap : target.top - tip.height - gap
  const centre = (target.left + target.right) / 2
  const left = Math.min(Math.max(centre - tip.width / 2, edge), Math.max(viewport.width - tip.width - edge, edge))
  return { left, top: Math.min(Math.max(top, edge), Math.max(viewport.height - tip.height - edge, edge)), below }
}
