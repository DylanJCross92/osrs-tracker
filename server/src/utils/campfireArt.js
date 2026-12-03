// The three fires, drawn on a 100 by 110 box: an ember is glowing coals and a first small flame, a campfire is the classic fire over two logs,
// and a bonfire is tall, many tongued, stacked with logs and ringed with stones.
//
// The share picture is drawn on the server, which cannot read the site's source, so this file is kept twice: src/data/campfireArt.js and
// server/src/utils/campfireArt.js. A test holds the two identical; change both.
//
// Each part is a filled shape ({ d, fill }) or a log drawn as a thick rounded line ({ d, line, w }). `kind` says how the page animates it.

const oval = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`
const glow = (cy, rx, ry) => ({ kind: 'glow', fill: '#ff7a1f', opacity: 0.22, d: oval(50, cy, rx, ry) })
const shape = (kind, fill, d) => ({ kind, fill, d })
const log = (line, d, w = 11) => ({ kind: 'log', line, w, d })

/** The logs of a fire nobody has lit. */
export const COLD_LOGS = [log('#7a4f2a', 'M20 90.2L80 100.8'), log('#96623a', 'M20 100.8L80 90.2')]

export const FIRE_ART = {
  ember: [
    glow(97, 40, 12),
    log('#4a3322', 'M21 94L79 103', 9),
    log('#5e412b', 'M21 103L79 94', 9),
    shape('coal', '#b83a1c', oval(35, 93, 10, 6)),
    shape('coal', '#a8341b', oval(65, 94, 10, 6)),
    shape('coal', '#e8632a', oval(50, 91, 12, 8)),
    shape('flame', '#f2a93b', 'M50 48C54 61 65 65 65 76C65 85 58 90 50 90C42 90 35 85 35 77C35 69 40 65 44 60C45 66 47 69 49 70C46 63 47 55 50 48Z'),
    shape('core', '#ffe08a', 'M50 66C53 73 58 74 58 80C58 85 55 88 50 88C45 88 42 85 42 80C42 75 48 73 50 66Z'),
    shape('coal', '#ffc45e', oval(38, 92, 3, 2)),
    shape('coal', '#ff9a3c', oval(66, 93, 3, 2)),
    shape('fly', '#ffc45e', oval(36, 46, 2.2, 2.2)),
    shape('fly', '#ff9a3c', oval(64, 34, 1.8, 1.8)),
    shape('fly', '#ffc45e', oval(54, 20, 1.4, 1.4)),
  ],
  campfire: [
    shape('flame', '#e8763a', 'M50 4C58 26 80 36 80 62C80 82 67 94 50 94C33 94 20 82 20 64C20 50 28 42 34 32C36 44 40 48 44 49C40 33 44 18 50 4Z'),
    shape('mid', '#f2a93b', 'M52 32C58 48 70 54 70 70C70 84 61 93 50 93C39 93 30 84 30 72C30 62 36 56 40 50C42 58 45 60 48 61C46 50 48 42 52 32Z'),
    shape('core', '#ffe08a', 'M50 60C54 70 61 72 61 80C61 88 56 92 50 92C44 92 39 88 39 81C39 74 46 70 50 60Z'),
    ...COLD_LOGS,
  ],
  bonfire: [
    glow(97, 50, 13),
    shape('flame', '#d4502a', 'M50 1C57 18 70 22 72 35C77 31 79 25 78 17C92 31 96 47 94 63C92 83 75 95 50 95C25 95 6 83 6 63C6 49 12 39 22 30C21 41 25 47 31 49C26 31 35 21 40 15C39 28 42 33 46 35C43 22 45 11 50 1Z'),
    shape('mid', '#ee7a31', 'M52 16C57 31 70 37 70 49C74 47 76 43 76 38C84 48 85 58 83 69C81 84 67 94 50 94C33 94 18 84 18 69C18 58 23 50 30 45C31 53 35 57 39 58C36 45 43 38 47 32C46 42 49 46 52 47C50 37 49 26 52 16Z'),
    shape('flame', '#f6ac3b', 'M49 39C54 53 69 57 69 74C69 86 61 93 50 93C39 93 31 86 31 75C31 65 36 60 41 54C42 62 45 65 48 66C45 56 46 47 49 39Z'),
    shape('core', '#ffe9a8', 'M50 60C54 70 63 73 63 82C63 89 57 93 50 93C43 93 37 89 37 82C37 74 46 70 50 60Z'),
    log('#6b4426', 'M14 97L37 69', 10),
    log('#83552f', 'M86 97L63 69', 10),
    log('#7a4f2a', 'M17 90L83 99', 10),
    log('#96623a', 'M17 99L83 90', 10),
    shape('stone', '#6f665a', oval(13, 102, 8, 5)),
    shape('stone', '#857b6d', oval(31, 104, 9, 5)),
    shape('stone', '#6f665a', oval(50, 105, 9, 5)),
    shape('stone', '#857b6d', oval(69, 104, 9, 5)),
    shape('stone', '#6f665a', oval(87, 102, 8, 5)),
    shape('fly', '#ffc45e', oval(16, 20, 2.4, 2.4)),
    shape('fly', '#ff9a3c', oval(86, 8, 2, 2)),
    shape('fly', '#ffc45e', oval(30, 7, 1.6, 1.6)),
    shape('fly', '#ffd978', oval(68, 4, 1.4, 1.4)),
  ],
}
