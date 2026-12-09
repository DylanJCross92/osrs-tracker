// The picture every skill guide sits on: the official Old School RuneScape world map (public/maps/osrs-world.webp, cut from the copy on the OSRS Wiki
// and cropped to the part of the world where training spots are), and the way to put a game position on it. One drawing unit is one game square,
// north is up, so a spot's game coordinates are all a guide needs to place a pin.
//
// The picture is 1 unit = 1.5 pixels. Its top-left corner is game square (IMAGE.minX, IMAGE.maxY); the calibration (3 pixels a square on the
// full-size wiki map, whose left edge is x 962 and top edge y 4228) was checked against Lumbridge, Draynor Manor, Crandor and the Karamja volcano.
export const IMAGE = { src: '/maps/osrs-world.webp', minX: 1100, maxX: 3950, minY: 2550, maxY: 4050 }
export const MAP = { width: IMAGE.maxX - IMAGE.minX, height: IMAGE.maxY - IMAGE.minY }

// The area shown by default (the whole picture has a lot of sea around the edges), in game coordinates.
export const BOUNDS = { minX: 1180, maxX: 3880, minY: 2700, maxY: 4000 }

/** A game position as [x, y] on the picture. North is up. */
export const project = (x, y) => [x - IMAGE.minX, IMAGE.maxY - y]

const rect = (minX, maxX, minY, maxY) => ({ x: minX - IMAGE.minX, y: IMAGE.maxY - maxY, w: maxX - minX, h: maxY - minY })
// The part of the picture shown: all the spots, or just the mainland (bigger, so crowded pins are easier to tell apart and tap).
export const VIEWS = {
  all: rect(BOUNDS.minX, BOUNDS.maxX, BOUNDS.minY, BOUNDS.maxY),
  mainland: rect(2220, BOUNDS.maxX, BOUNDS.minY, BOUNDS.maxY),
}

/** Whether a game position is inside a view of the picture. */
export const inView = (view, x, y) => {
  const [px, py] = project(x, y)
  return px >= view.x && px <= view.x + view.w && py >= view.y && py <= view.y + view.h
}

/** Whether a game position is on the picture. */
export const onMap = (x, y) => x >= BOUNDS.minX && x <= BOUNDS.maxX && y >= BOUNDS.minY && y <= BOUNDS.maxY
