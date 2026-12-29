import { Worker } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

// Drawing a card picture holds the processor for seconds, and while it does nothing else on the same thread can run (every page waits). So the
// drawing happens in a second thread. One picture at a time (the callers already line up), and the thread is started when the first picture is
// asked for and let go after a quiet minute, so it costs no memory while nobody is sharing anything.
// PNG_THREAD=off draws on the main thread again, as before.
const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pngDraw.worker.js')
const IDLE_MS = 60_000
const DRAW_TIMEOUT_MS = 45_000

let worker = null
let idleTimer = null
let nextId = 1
const pending = new Map()

export const threadEnabled = () => String(process.env.PNG_THREAD || '').toLowerCase() !== 'off'

function failAll(message) {
  for (const { reject, timer } of pending.values()) {
    clearTimeout(timer)
    reject(new Error(message))
  }
  pending.clear()
}

function start() {
  const w = new Worker(SCRIPT)
  w.on('message', ({ id, png, error }) => {
    const job = pending.get(id)
    if (!job) return
    pending.delete(id)
    clearTimeout(job.timer)
    if (error) job.reject(new Error(error))
    else job.resolve(Buffer.from(png.buffer, png.byteOffset, png.byteLength))
  })
  w.on('error', (err) => {
    console.error('[png] drawing thread failed:', err.message)
    failAll('The drawing thread stopped.')
    if (worker === w) worker = null
  })
  w.on('exit', () => {
    failAll('The drawing thread stopped.')
    if (worker === w) worker = null
  })
  return w
}

function leaveIdle() {
  clearTimeout(idleTimer)
  idleTimer = setTimeout(() => {
    if (pending.size === 0 && worker) {
      const w = worker
      worker = null
      w.terminate()
    }
  }, IDLE_MS)
  idleTimer.unref()
}

/** Draws `tree` in the drawing thread: resolves with the PNG Buffer. */
export function drawInThread(tree, width, height, out) {
  try {
    worker ||= start()
  } catch (err) {
    return Promise.reject(new Error(`Could not start the drawing thread: ${err.message}`))
  }
  const id = nextId++
  return new Promise((resolve, reject) => {
    // A picture that takes far too long means the thread is stuck: it is stopped (and started afresh for the next one).
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error('Drawing the picture took too long.'))
      const w = worker
      worker = null
      w?.terminate()
    }, DRAW_TIMEOUT_MS)
    pending.set(id, { resolve, reject, timer })
    worker.postMessage({ id, tree, width, height, out })
  }).finally(leaveIdle)
}

/** For tests and shutdown: stops the thread now. */
export async function stopDrawingThread() {
  clearTimeout(idleTimer)
  const w = worker
  worker = null
  failAll('The drawing thread was stopped.')
  await w?.terminate()
}
