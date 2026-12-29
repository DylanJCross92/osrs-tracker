import { afterAll, describe, expect, it } from 'vitest'
import { drawInThread, stopDrawingThread } from '../../server/src/services/pngThread.js'

const box = (text) => ({ type: 'div', props: { style: { display: 'flex', width: 200, height: 100, background: '#123456', color: '#fff', fontFamily: 'Plus Jakarta Sans', fontSize: 24 }, children: text } })
const isPng = (b) => Buffer.isBuffer(b) && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))

afterAll(() => stopDrawingThread())

describe('drawing a picture in its own thread', () => {
  it('draws a PNG of the asked size', async () => {
    const png = await drawInThread(box('Hello'), 200, 100, 200)
    expect(isPng(png)).toBe(true)
    // PNG header: width and height are 4 bytes each at offsets 16 and 20.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([200, 100])
  })

  it('scales to the asked output width', async () => {
    const png = await drawInThread(box('Small'), 200, 100, 100)
    expect(png.readUInt32BE(16)).toBe(100)
  })

  it('draws several at once without mixing them up', async () => {
    const [a, b, c] = await Promise.all([drawInThread(box('A'), 200, 100, 200), drawInThread(box('B'), 200, 100, 100), drawInThread(box('C'), 200, 100, 50)])
    expect([a, b, c].map((p) => p.readUInt32BE(16))).toEqual([200, 100, 50])
  })

  it('reports a picture that cannot be drawn and carries on with the next', async () => {
    await expect(drawInThread({ type: 'nonsense-not-a-tree' }, 200, 100, 200)).rejects.toThrow()
    expect(isPng(await drawInThread(box('Still fine'), 200, 100, 200))).toBe(true)
  })

  it('keeps the main thread free while a picture is drawn', async () => {
    // A big picture draws while a timer keeps ticking on this thread: if the drawing blocked it, the ticks would stop for the whole draw.
    let ticks = 0
    const timer = setInterval(() => ticks++, 5)
    const many = Array.from({ length: 400 }, (_, i) => ({ type: 'div', props: { style: { display: 'flex', width: 1900, height: 20, background: i % 2 ? '#222' : '#333' }, children: `Row ${i} with some text to lay out` } }))
    const started = Date.now()
    await drawInThread({ type: 'div', props: { style: { display: 'flex', flexDirection: 'column', width: 1900, height: 8000, color: '#fff', fontFamily: 'Plus Jakarta Sans' }, children: many } }, 1900, 8000, 1900)
    const took = Date.now() - started
    clearInterval(timer)
    expect(took).toBeGreaterThan(50)
    expect(ticks).toBeGreaterThan(Math.floor(took / 5 / 4))
  })
})
