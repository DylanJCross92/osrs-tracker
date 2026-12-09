// The picture on the guides page's "whole world" tile: a window of the world map in game coordinates (cx, cy its centre, w its width in tiles).
// It is cut from the full map by `node scripts/build-guide-thumbs.mjs`, which reads this file, so that page does not load the whole 1 MB+ map. Run it
// again after changing a window here.
export const CARD_WINDOWS = {
  world: { cx: 2525, cy: 3300, w: 2850 },
}
/** Height as a share of width. */
export const CARD_SHAPE = 0.5
export const THUMB_WIDTH = 760
