// Which part of the site this process runs. One server can do everything (the default, and what a laptop does), or the work can be split in two
// services built from the same code: a "web" one that answers visitors, and a "worker" one that runs the background jobs (hiscores sweeps,
// clan imports, competitions, Discord posts, nightly builds), so a heavy job can never slow a page down.
//   TICKGAINS_ROLE=all (or not set)  both, as before
//   TICKGAINS_ROLE=web               answers visitors; no scheduled jobs
//   TICKGAINS_ROLE=worker            runs the jobs; does not listen for visitors
const ROLES = new Set(['all', 'web', 'worker'])

export function processRole(env = process.env) {
  const role = String(env.TICKGAINS_ROLE || 'all').trim().toLowerCase()
  return ROLES.has(role) ? role : 'all'
}
export const runsWeb = (role = processRole()) => role !== 'worker'
export const runsJobs = (role = processRole()) => role !== 'web'
