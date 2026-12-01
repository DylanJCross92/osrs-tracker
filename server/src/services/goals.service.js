import { pool } from '../db.js'
import { ACTIVITY_DAYS, MAX_ACTIVE_GOALS, cleanGoalInput, cleanOrigin, cleanPlanInput, goalProgress, goalTitle, pickHeaderPlan, planActivity, planSummary } from '../utils/goals.js'
import { addNotification, followersOfPlayer, ownerOfPlayer } from './inbox.service.js'
import { cleanSharedPlan } from '../utils/sharedPlans.js'

export class GoalError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

async function latestSkills(playerId) {
  const { rows } = await pool.query('SELECT skills FROM snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1', [playerId])
  return rows[0]?.skills || {}
}

/** The skills as they were about a week ago (the newest check before then, or the oldest there is for a player tracked for less time), to measure recent activity from. */
async function skillsAWeekAgo(playerId) {
  const { rows } = await pool.query(
    `(SELECT skills FROM snapshots WHERE player_id = $1 AND captured_at <= now() - ($2 || ' days')::interval ORDER BY captured_at DESC LIMIT 1)
     UNION ALL (SELECT skills FROM snapshots WHERE player_id = $1 ORDER BY captured_at ASC LIMIT 1)`,
    [playerId, String(ACTIVITY_DAYS)],
  )
  return rows[0]?.skills || {}
}

const shape = (row, skills) => {
  const g = { skill: row.skill, type: row.target_type, target: Number(row.target_value) }
  const progress = goalProgress(g, skills[row.skill]?.xp ?? 0)
  return {
    id: row.id,
    skill: g.skill,
    type: g.type,
    target: g.target,
    title: goalTitle(g),
    pinned: row.pinned,
    fromPlan: Boolean(row.from_plan),
    createdAt: row.created_at,
    reachedAt: row.reached_at,
    startXp: Number(row.start_xp),
    ...progress,
    // A goal counts as reached once stamped, even if the number later dips (hiscores glitches never un-reach it).
    reached: Boolean(row.reached_at) || progress.reached,
    percent: row.reached_at ? 100 : progress.percent,
  }
}

/** A profile's goals, pinned first then newest, with live progress. */
export async function listGoals(playerId) {
  const [{ rows }, skills] = await Promise.all([
    pool.query('SELECT * FROM profile_goals WHERE player_id = $1 ORDER BY from_plan DESC, plan_pos ASC NULLS LAST, pinned DESC, created_at DESC', [playerId]),
    latestSkills(playerId),
  ])
  return rows.map((r) => shape(r, skills))
}

export async function getGoal(playerId, id) {
  const [{ rows }, skills] = await Promise.all([pool.query('SELECT * FROM profile_goals WHERE player_id = $1 AND id = $2', [playerId, id]), latestSkills(playerId)])
  return rows[0] ? shape(rows[0], skills) : null
}

export async function addGoal(playerId, input) {
  const goal = cleanGoalInput(input)
  if (!goal) throw new GoalError('Pick a skill and a level (2 to 126) or an XP amount (up to 200M).')
  const skills = await latestSkills(playerId)
  const progress = goalProgress(goal, skills[goal.skill]?.xp ?? 0)
  if (progress.reached) throw new GoalError(`You already have ${goalTitle(goal)}. Pick a goal still ahead of you.`)
  const { rows: active } = await pool.query('SELECT count(*)::int AS n FROM profile_goals WHERE player_id = $1 AND reached_at IS NULL', [playerId])
  if (active[0].n >= MAX_ACTIVE_GOALS) throw new GoalError(`You can have ${MAX_ACTIVE_GOALS} goals in progress. Remove one first.`)
  const dupe = await pool.query('SELECT 1 FROM profile_goals WHERE player_id = $1 AND skill = $2 AND target_type = $3 AND target_value = $4 AND reached_at IS NULL', [playerId, goal.skill, goal.type, goal.target])
  if (dupe.rowCount) throw new GoalError('That goal is already on your profile.')
  const { rows } = await pool.query(
    `INSERT INTO profile_goals (player_id, skill, target_type, target_value, start_xp) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [playerId, goal.skill, goal.type, goal.target, progress.currentXp],
  )
  return shape(rows[0], skills)
}

export async function deleteGoal(playerId, id) {
  const { rows: plan } = await pool.query('SELECT 1 FROM profile_goals WHERE player_id = $1 AND id = $2 AND from_plan', [playerId, id])
  if (plan.length) throw new GoalError('This goal is part of the plan on your profile. Change or turn off the plan in the planner.')
  const { rowCount } = await pool.query('DELETE FROM profile_goals WHERE player_id = $1 AND id = $2', [playerId, id])
  if (!rowCount) throw new GoalError('That goal does not exist.', 404)
}

/** Pins (or unpins) one goal; only one goal is pinned at a time. */
export async function pinGoal(playerId, id, pinned) {
  const { rows } = await pool.query('SELECT from_plan FROM profile_goals WHERE player_id = $1 AND id = $2', [playerId, id])
  if (!rows.length) throw new GoalError('That goal does not exist.', 404)
  if (rows[0].from_plan) throw new GoalError('The plan on your profile is shown as a whole, so its goals are not pinned one by one.')
  await pool.query('UPDATE profile_goals SET pinned = false WHERE player_id = $1', [playerId])
  if (pinned) await pool.query('UPDATE profile_goals SET pinned = true WHERE player_id = $1 AND id = $2', [playerId, id])
}

/**
 * After a new snapshot: stamps any goal whose target was just passed and tells the owner and followers. Called for
 * profiles that have an owner (goals can only exist on those).
 */
export async function checkGoals(playerId) {
  const { rows } = await pool.query('SELECT * FROM profile_goals WHERE player_id = $1 AND reached_at IS NULL', [playerId])
  if (!rows.length) return
  const skills = await latestSkills(playerId)
  const done = rows.filter((r) => goalProgress({ skill: r.skill, type: r.target_type, target: Number(r.target_value) }, skills[r.skill]?.xp ?? 0).reached)
  if (!done.length) return
  const { rows: pl } = await pool.query('SELECT username, display_name FROM players WHERE id = $1', [playerId])
  const link = `/player/${encodeURIComponent(pl[0].username)}?tab=goals`
  const ownerId = await ownerOfPlayer(playerId)
  const followers = (await followersOfPlayer(playerId)).filter((id) => id !== ownerId)
  for (const r of done) {
    await pool.query('UPDATE profile_goals SET reached_at = now() WHERE id = $1 AND reached_at IS NULL', [r.id])
    const title = goalTitle({ skill: r.skill, type: r.target_type, target: Number(r.target_value) })
    if (ownerId) await addNotification(ownerId, { type: 'goal_reached', text: `You reached your goal: ${title}!`, link, dedupeKey: `goal:${r.id}`, subject: pl[0].username })
    for (const id of followers) await addNotification(id, { type: 'follow_goal', text: `${pl[0].display_name} reached their goal: ${title}`, link, dedupeKey: `goal:${r.id}`, subject: pl[0].username })
  }
}

// --- Plans shown on a profile ---------------------------------------------------------------------------------------------
// A profile can show several plans. Each is a card on the Goals tab with its own settings (what visitors may do with it) and its own count of
// people who started their own plan from it. One of them, the first shown, is also the profile's goal: its skills are the profile's goals, with
// live progress, and it is the plan in the profile header and on the dashboard. The others are shown as plans only.

/** How many people started their own plan from this shown plan, and how many of them finished it: { using, completed } (using = started and not finished). */
export async function planUsage(playerId, planId) {
  const { rows } = await pool.query(
    `SELECT count(*) FILTER (WHERE completed_at IS NULL)::int AS using, count(*) FILTER (WHERE completed_at IS NOT NULL)::int AS completed FROM plan_uses WHERE player_id = $1 AND plan_id = $2`,
    [playerId, planId],
  )
  return { using: rows[0]?.using || 0, completed: rows[0]?.completed || 0 }
}

/** The plan that is the profile's goal: { planId, name, updatedAt, percent, reached, count } from its goals, or null when none is. */
export async function getProfilePlan(playerId, goals) {
  const { rows } = await pool.query('SELECT plan_id, name, updated_at FROM profile_plans WHERE player_id = $1', [playerId])
  if (!rows[0]) return null
  return { planId: rows[0].plan_id, name: rows[0].name, updatedAt: rows[0].updated_at, ...planSummary(goals.filter((g) => g.fromPlan)) }
}

/** How far along a plan's goals are for a player's skills, 0 to 100, and how many are reached: the XP gained toward all the targets. */
export function snapshotProgress(goals, skills) {
  let total = 0
  let done = 0
  let reached = 0
  for (const g of goals) {
    const span = Math.max(g.targetXp - g.currentXp, 0)
    const gained = Math.min(Math.max((skills?.[g.skill]?.xp ?? 0) - g.currentXp, 0), span)
    total += span
    done += gained
    if (span === 0 || gained >= span) reached++
  }
  return { percent: total ? Math.min(Math.floor((done / total) * 100), 100) : reached === goals.length && goals.length ? 100 : 0, reached }
}

/**
 * Every plan shown on a profile, for the Goals tab, the header plan (the most active one) first: { planId, name, updatedAt, isGoal, inHeader, skills, count, percent, reached,
 * hasPlan, showFull, allowUse, showUsage, origin, usage, snapshot }. `isGoal` is the plan whose goals the profile tracks one by one; `inHeader` the one in the profile header. `snapshot` ({ plan, summary }) is the whole plan, only when the viewer may open or use it (the owner, or the owner allowed
 * it); `usage` only when the owner shows it (or to the owner).
 */
export async function listShownPlans(playerId, { owner = false } = {}) {
  const [{ rows }, { rows: goalRow }, skills, allGoals, before] = await Promise.all([
    pool.query('SELECT * FROM shown_plans WHERE player_id = $1 ORDER BY updated_at DESC', [playerId]),
    pool.query('SELECT plan_id FROM profile_plans WHERE player_id = $1', [playerId]),
    latestSkills(playerId),
    listGoals(playerId),
    skillsAWeekAgo(playerId),
  ])
  const goalId = goalRow[0]?.plan_id || ''
  // The goal plan's own goals are tracked on the profile, so it has its skills and progress even before its whole plan has been published.
  const goalGoals = allGoals.filter((g) => g.fromPlan)
  const out = []
  for (const r of rows) {
    const snap = r.plan
    const goals = snap?.plan?.goals || []
    const mayOpen = owner || r.show_full || r.allow_use
    out.push({
      planId: r.plan_id,
      name: r.name,
      updatedAt: r.updated_at,
      isGoal: r.plan_id === goalId,
      inHeader: false,
      // XP gained toward it lately; only used to pick the header plan, not sent on.
      activity: planActivity(goals.length ? goals : r.plan_id === goalId ? goalGoals : [], skills, before),
      ...planCounts(r.plan_id === goalId, goals, goalGoals, skills),
      hasPlan: Boolean(snap),
      showFull: r.show_full,
      allowUse: r.allow_use,
      showUsage: r.show_usage,
      origin: snap?.origin || null,
      usage: owner || r.show_usage ? await planUsage(playerId, r.plan_id) : null,
      snapshot: snap && mayOpen ? { plan: snap.plan, summary: snap.summary } : null,
    })
  }
  // The header shows the most active plan, so it can change as the owner trains.
  const headerId = pickHeaderPlan(out)
  for (const p of out) {
    p.inHeader = p.planId === headerId
    delete p.activity
  }
  return out.sort((a, b) => Number(b.inHeader) - Number(a.inHeader) || Number(b.isGoal) - Number(a.isGoal))
}

/** The skills, how many, how far along and how many reached for a shown plan: from its whole plan when it has one, else (for the goal plan) from the profile's goals. */
function planCounts(isGoal, goals, goalGoals, skills) {
  if (goals.length) return { skills: goals.map((g) => g.skill), count: goals.length, ...snapshotProgress(goals, skills) }
  if (isGoal && goalGoals.length) return { skills: goalGoals.map((g) => g.skill), count: goalGoals.length, ...planSummary(goalGoals), percent: planSummary(goalGoals).percent }
  return { skills: [], count: 0, percent: 0, reached: 0 }
}

/** What the profile page gets: every goal with live progress, the plan that is the goal (if any), and every plan shown on the profile. */
export async function profileGoals(playerId, opts = {}) {
  const goals = await listGoals(playerId)
  const plans = await listShownPlans(playerId, opts)
  const header = plans.find((p) => p.inHeader)
  // The plan in the header is the most active one; the profile's tracked goals still come from the goal plan.
  const plan = header && !header.isGoal ? { planId: header.planId, name: header.name, updatedAt: header.updatedAt, percent: header.percent, reached: header.reached, count: header.count } : await getProfilePlan(playerId, goals)
  return { goals, plan, plans }
}

/**
 * Shows this plan on the profile, or refreshes it (the plan, its name and what it holds; the owner's choices are kept). The first plan shown also becomes the
 * profile's goal: its skills become goals in plan order. Goals the plan still has are kept as they are (so a reached goal stays reached), new ones are added, and
 * ones the plan no longer has are dropped. A goal already reached when it is added is marked reached without a notification. Safe to call whenever the plan changes.
 */
export async function setProfilePlan(playerId, input) {
  const plan = cleanPlanInput(input)
  if (!plan) throw new GoalError('That plan can not be shown on a profile.')
  const skills = await latestSkills(playerId)
  // The whole plan, when the owner's browser sent it: a cleaned copy that visitors can open or start their own plan from.
  const snapshot = cleanPlanSnapshot(input)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(
      `INSERT INTO shown_plans (player_id, plan_id, name, plan, updated_at) VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (player_id, plan_id) DO UPDATE SET name = EXCLUDED.name, plan = COALESCE(EXCLUDED.plan, shown_plans.plan), updated_at = now()`,
      [playerId, plan.planId, plan.name, snapshot ? JSON.stringify(snapshot) : null],
    )
    // Only the profile's goal plan keeps the profile's goals: the first one shown, or this one when it already is.
    const { rows: goalRow } = await client.query('SELECT plan_id FROM profile_plans WHERE player_id = $1', [playerId])
    if (goalRow[0] && goalRow[0].plan_id !== plan.planId) {
      await client.query('COMMIT')
      return
    }
    await client.query(
      `INSERT INTO profile_plans (player_id, plan_id, name, updated_at) VALUES ($1, $2, $3, now())
       ON CONFLICT (player_id) DO UPDATE SET plan_id = EXCLUDED.plan_id, name = EXCLUDED.name, updated_at = now()`,
      [playerId, plan.planId, plan.name],
    )
    const key = (skill, type, target) => `${skill}|${type}|${Number(target)}`
    const wanted = new Map(plan.goals.map((g, pos) => [key(g.skill, g.type, g.target), { ...g, pos }]))
    const { rows: current } = await client.query('SELECT id, skill, target_type, target_value FROM profile_goals WHERE player_id = $1 AND from_plan', [playerId])
    for (const r of current) {
      const k = key(r.skill, r.target_type, r.target_value)
      if (wanted.has(k)) {
        await client.query('UPDATE profile_goals SET plan_pos = $2 WHERE id = $1', [r.id, wanted.get(k).pos])
        wanted.delete(k)
      } else {
        await client.query('DELETE FROM profile_goals WHERE id = $1', [r.id])
      }
    }
    for (const g of wanted.values()) {
      // A goal the owner already had by hand becomes part of the plan instead of being doubled up.
      const taken = await client.query(
        `UPDATE profile_goals SET from_plan = true, plan_pos = $5, pinned = false WHERE player_id = $1 AND skill = $2 AND target_type = $3 AND target_value = $4 AND NOT from_plan`,
        [playerId, g.skill, g.type, g.target, g.pos],
      )
      if (taken.rowCount) continue
      const progress = goalProgress(g, skills[g.skill]?.xp ?? 0)
      await client.query(
        `INSERT INTO profile_goals (player_id, skill, target_type, target_value, start_xp, from_plan, plan_pos, reached_at) VALUES ($1, $2, $3, $4, $5, true, $6, $7)`,
        [playerId, g.skill, g.type, g.target, progress.currentXp, g.pos, progress.reached ? new Date() : null],
      )
    }
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

/** Takes a plan off the profile. If it was the profile's goal, its goals go too, and the plan shown most recently (when it has its whole plan) takes over as the goal. */
export async function removeShownPlan(playerId, planId) {
  const { rows: goalRow } = await pool.query('SELECT plan_id FROM profile_plans WHERE player_id = $1', [playerId])
  await pool.query('DELETE FROM shown_plans WHERE player_id = $1 AND plan_id = $2', [playerId, planId])
  await pool.query('DELETE FROM plan_uses WHERE player_id = $1 AND plan_id = $2', [playerId, planId])
  if (goalRow[0]?.plan_id !== planId) return
  await pool.query('DELETE FROM profile_goals WHERE player_id = $1 AND from_plan', [playerId])
  await pool.query('DELETE FROM profile_plans WHERE player_id = $1', [playerId])
  const { rows } = await pool.query("SELECT plan_id, name, plan FROM shown_plans WHERE player_id = $1 AND plan IS NOT NULL ORDER BY updated_at DESC LIMIT 1", [playerId])
  if (!rows[0]) return
  const goals = (rows[0].plan.plan?.goals || []).map((g) => ({ skill: g.skill, targetXp: g.targetXp }))
  if (goals.length) await setProfilePlan(playerId, { planId: rows[0].plan_id, name: rows[0].name, goals })
}

/** Takes every plan off the profile, with the goals that came from them. */
export async function clearProfilePlan(playerId) {
  await pool.query('DELETE FROM profile_goals WHERE player_id = $1 AND from_plan', [playerId])
  await pool.query('DELETE FROM profile_plans WHERE player_id = $1', [playerId])
  await pool.query('DELETE FROM shown_plans WHERE player_id = $1', [playerId])
  await pool.query('DELETE FROM plan_uses WHERE player_id = $1', [playerId])
}

// --- What visitors may do with a shown plan, and who uses it ----------------------------------------------------------------

/** The cleaned whole plan from what the browser sent ({ plan, summary, origin } or nothing), as { plan, summary, origin }; null when none was sent or it is not usable. */
function cleanPlanSnapshot(input) {
  if (!input?.plan || typeof input.plan !== 'object') return null
  try {
    const row = cleanSharedPlan({ planId: input.planId, name: input.name, rsn: '', mode: 'static', plan: input.plan, summary: input.summary })
    return { plan: row.plan, summary: row.summary, origin: cleanOrigin(input.origin) }
  } catch {
    return null
  }
}

/** Owner: what visitors can do with one shown plan. Each of showFull, allowUse and showUsage is true or false; the ones left out are not changed. */
export async function setPlanSettings(playerId, planId, body) {
  const pick = (v) => (typeof v === 'boolean' ? v : null)
  const { rowCount } = await pool.query(
    `UPDATE shown_plans SET show_full = COALESCE($3, show_full), allow_use = COALESCE($4, allow_use), show_usage = COALESCE($5, show_usage) WHERE player_id = $1 AND plan_id = $2`,
    [playerId, planId, pick(body?.showFull), pick(body?.allowUse), pick(body?.showUsage)],
  )
  if (!rowCount) throw new GoalError('That plan is not shown on your profile.', 404)
}

/**
 * The whole plan for a visitor who may open or use it (or its owner): { planId, name, updatedAt, plan, summary, origin, showFull, allowUse, showUsage, usage,
 * creator: { username, displayName } }. Null when there is no whole plan to show; throws when the owner has not allowed it.
 */
export async function getShownPlanFull(playerId, planId, { owner = false } = {}) {
  const { rows } = await pool.query(
    `SELECT sp.*, p.username, p.display_name FROM shown_plans sp JOIN players p ON p.id = sp.player_id WHERE sp.player_id = $1 AND sp.plan_id = $2`,
    [playerId, planId],
  )
  const r = rows[0]
  if (!r || !r.plan) return null
  if (!owner && !r.show_full && !r.allow_use) throw new GoalError('The owner has not shared this plan.', 403)
  return {
    planId: r.plan_id,
    name: r.name,
    updatedAt: r.updated_at,
    plan: r.plan.plan,
    summary: r.plan.summary,
    origin: r.plan.origin || null,
    showFull: r.show_full,
    allowUse: r.allow_use,
    showUsage: r.show_usage,
    usage: owner || r.show_usage ? await planUsage(playerId, r.plan_id) : null,
    creator: { username: r.username, displayName: r.display_name },
  }
}

/** Counts that someone started ('use') or finished ('complete') their own plan from a shown plan. Only when the owner allows using it. */
export async function recordPlanOutcome(playerId, planId, who, type) {
  const { rows } = await pool.query('SELECT allow_use FROM shown_plans WHERE player_id = $1 AND plan_id = $2 AND plan IS NOT NULL', [playerId, planId])
  if (!rows[0] || !rows[0].allow_use) return false
  if (type === 'use') {
    await pool.query('INSERT INTO plan_uses (player_id, plan_id, who) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [playerId, planId, who])
  } else {
    await pool.query(
      `INSERT INTO plan_uses (player_id, plan_id, who, completed_at) VALUES ($1, $2, $3, now()) ON CONFLICT (player_id, plan_id, who) DO UPDATE SET completed_at = COALESCE(plan_uses.completed_at, now())`,
      [playerId, planId, who],
    )
  }
  return true
}
