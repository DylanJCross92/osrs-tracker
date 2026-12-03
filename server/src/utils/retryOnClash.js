// Postgres answers with one of these when two sessions got in each other's way: a deadlock, a failed serialization, or a lock it would not wait
// for. The statement was rolled back, so sending it again is safe.
const CLASHES = new Set(['40P01', '40001', '55P03'])

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Runs `fn`, and again after a growing pause while it fails with a clash, up to `attempts` times in all. Any other error is thrown at once. */
export async function retryOnClash(fn, { attempts = 6, waitMs = 3000, sleep = wait, log = console.warn } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn()
    } catch (err) {
      if (!CLASHES.has(err?.code) || attempt >= attempts) throw err
      log(`The database was busy (${err.message}), trying again in ${(waitMs * attempt) / 1000}s (attempt ${attempt + 1} of ${attempts})`)
      await sleep(waitMs * attempt)
    }
  }
}
