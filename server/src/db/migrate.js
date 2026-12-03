import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { pool } from '../db.js'
import { retryOnClash } from '../utils/retryOnClash.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const schema = readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8')

async function main() {
  // During a deploy the old server is still using the tables, and the two can lock each other out. The schema goes in as one transaction,
  // so it can simply be sent again.
  await retryOnClash(() => pool.query(schema))
  console.log('Migration complete.')
  await pool.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
