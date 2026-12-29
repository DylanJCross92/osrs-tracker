// Runs in its own thread (see pngThread.js): draws one card picture at a time, so the website's main thread never stops for it.
import { parentPort } from 'node:worker_threads'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'

const fontsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets/fonts')
const FONTS = [
  { name: 'Plus Jakarta Sans', weight: 400, style: 'normal', data: readFileSync(path.join(fontsDir, 'PlusJakartaSans-Regular.ttf')) },
  { name: 'Plus Jakarta Sans', weight: 700, style: 'normal', data: readFileSync(path.join(fontsDir, 'PlusJakartaSans-Bold.ttf')) },
  { name: 'Plus Jakarta Sans', weight: 800, style: 'normal', data: readFileSync(path.join(fontsDir, 'PlusJakartaSans-ExtraBold.ttf')) },
]

parentPort.on('message', async ({ id, tree, width, height, out }) => {
  try {
    const svg = await satori(tree, { width, height, fonts: FONTS })
    // satori has already drawn the text as shapes, so no fonts are needed here.
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: out }, font: { loadSystemFonts: false } })
    const png = new Uint8Array(resvg.render().asPng())
    parentPort.postMessage({ id, png }, [png.buffer])
  } catch (err) {
    parentPort.postMessage({ id, error: String(err?.message || err) })
  }
})
