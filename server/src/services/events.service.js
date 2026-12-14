import { pool } from '../db.js'
import { RETENTION_DAYS, PASSIVE_EVENTS, addPageUse, askedNotToTrack, summarizeBreakdown, summarizeEvents, summarizeFeatures, summarizePages } from '../utils/events.js'
import { fillDailyActive } from '../utils/dailyActive.js'
import { ANON_GAP_MINUTES, ANON_KEY, INTERACTION_EVENT, buildJourney, parsePersonKey, silentVisitor } from '../utils/journeys.js'
import { personLabel } from '../utils/personLabel.js'
import { hasRole } from '../utils/roles.js'
import { SQL_STATS_TODAY, statsDay } from '../utils/statsDay.js'
import { isHourly, sqlBucket, sqlSince, sqlStatsHour } from '../utils/statsRange.js'
import { describeOwners, findPlanOwners } from '../utils/planMatch.js'

// Statistics days run midnight to midnight Eastern (utils/statsDay.js); events.day is set that way by the database.
const today = () => statsDay()
const within = (days) => sqlSince(days, 'at', 'day')

/**
 * Stores a batch of cleaned events (see utils/events.js). accountId is null for signed-out visitors. visitorId is the random id
 * the browser keeps (null when it asked not to be tracked); with an account, the id is linked to it, so what the person did
 * before signing in joins their account.
 */
export async function recordEvents(events, accountId, visitorId = null) {
  if (!events.length) return
  await pool.query(
    `INSERT INTO events (name, props, account_id, visitor_id)
     SELECT t.n, t.p::jsonb, $3::int, $4::text FROM unnest($1::text[], $2::text[]) AS t(n, p)`,
    [events.map((e) => e.name), events.map((e) => JSON.stringify(e.props)), accountId, visitorId],
  )
  if (visitorId && accountId) await linkVisitor(visitorId, accountId)
}

/**
 * Remembers which account a browser id belongs to. Written when it changes, and at most once a day otherwise. keepPlans leaves the
 * plans copied from that browser where they are: at sign-up the browser is not signed in yet, so its plans have not reached the account.
 */
export async function linkVisitor(visitorId, accountId, { keepPlans = false } = {}) {
  const { rowCount } = await pool.query(
    `INSERT INTO visitor_links (visitor_id, account_id) VALUES ($1, $2)
     ON CONFLICT (visitor_id) DO UPDATE SET account_id = EXCLUDED.account_id, linked_at = now()
     WHERE visitor_links.account_id IS DISTINCT FROM EXCLUDED.account_id OR visitor_links.linked_at < now() - interval '1 day'`,
    [visitorId, accountId],
  )
  // Their plans now sync to the account, so the copy kept under the visitor id is not needed.
  if (rowCount && !keepPlans) await pool.query('DELETE FROM visitor_data WHERE visitor_id = $1', [visitorId])
}

/** Deletes events older than the retention period, and browser links nobody has refreshed for as long. */
export async function purgeOldEvents() {
  const { rowCount } = await pool.query(`DELETE FROM events WHERE day <= ${SQL_STATS_TODAY} - $1::int`, [RETENTION_DAYS])
  await pool.query(`DELETE FROM visitor_links WHERE linked_at < now() - $1::int * interval '1 day'`, [RETENTION_DAYS])
  await pool.query(`DELETE FROM visitor_data WHERE updated_at < now() - $1::int * interval '1 day'`, [RETENTION_DAYS])
  return rowCount
}

// --- following one visitor ---------------------------------------------------------------------------------------------------
// A person is an account when the event (or the browser id behind it) belongs to one, otherwise a browser id. Only events with a
// time and either of those can be followed, so this starts from when the ids shipped.

const PERSON = `COALESCE(e.account_id, l.account_id)`
const LIST_LIMIT = 150
// One step as searchable text: how it reads in the journey, its name and its details (see src/utils/eventSearch.js, which marks the same steps).
const STEP_TEXT = `(CASE e.name WHEN 'spa_page_view' THEN 'viewed page ' WHEN 'login' THEN 'signed in ' WHEN 'session_resumed' THEN 'came back (still signed in) ' ELSE '' END
  || e.name || ' ' || replace(e.name, '_', ' ') || ' '
  || coalesce((SELECT string_agg(p.k || ' ' || replace(p.k, '_', ' ') || ': ' || coalesce(p.v, ''), ' ') FROM jsonb_each_text(e.props) AS p(k, v)), ''))`

const PERSON_KEY = `CASE WHEN ${PERSON} IS NOT NULL THEN 'a:' || ${PERSON} ELSE 'v:' || e.visitor_id END`

/**
 * The people active in the last `days` days, most recently active first: [{ key, kind, label, players, events, pages, first, last }].
 * With `keys`, only those people (however long ago in the range they were last seen).
 */
export async function visitors(days, keys = null) {
  const { rows } = await pool.query(
    `SELECT ${PERSON_KEY} AS key,
            ${PERSON} AS account_id,
            count(*) FILTER (WHERE e.name <> '${INTERACTION_EVENT}')::int AS events,
            count(*) FILTER (WHERE e.name = 'spa_page_view')::int AS pages,
            bool_or(e.name = '${INTERACTION_EVENT}') AS interacted,
            min(e.at) AS first, max(e.at) AS last
     FROM events e LEFT JOIN visitor_links l ON l.visitor_id = e.visitor_id
     WHERE e.at > now() - $1::int * interval '1 day' AND (e.visitor_id IS NOT NULL OR e.account_id IS NOT NULL)
       ${keys ? `AND (${PERSON_KEY}) = ANY($2::text[])` : ''}
     GROUP BY 1, 2
     ORDER BY max(e.at) DESC
     LIMIT ${LIST_LIMIT}`,
    keys ? [days, keys] : [days],
  )
  const shipAt = await interactionShipped()
  const ids = rows.filter((r) => r.account_id).map((r) => r.account_id)
  const who = new Map()
  if (ids.length) {
    const { rows: accounts } = await pool.query(
      `SELECT u.id, u.email,
              coalesce((SELECT array_agg(p.display_name ORDER BY p.display_name) FROM profile_claims c JOIN players p ON p.id = c.player_id
                WHERE c.user_id = u.id AND c.status = 'verified'), '{}') AS players
       FROM users u WHERE u.id = ANY($1::int[])`,
      [ids],
    )
    for (const a of accounts) who.set(a.id, a)
  }
  const { rows: anon } = await pool.query(
    `SELECT count(*) FILTER (WHERE name <> '${INTERACTION_EVENT}')::int AS events, count(*) FILTER (WHERE name = 'spa_page_view')::int AS pages, min(at) AS first, max(at) AS last
     FROM events WHERE at > now() - $1::int * interval '1 day' AND visitor_id IS NULL AND account_id IS NULL`,
    [days],
  )
  // How many separate visits that stream holds: a new one starts after a quiet gap (ANON_GAP_MINUTES).
  const { rows: gaps } = await pool.query(
    `SELECT count(*)::int AS visits FROM (
       SELECT at, lag(at) OVER (ORDER BY at, id) AS prev FROM events
       WHERE at > now() - $1::int * interval '1 day' AND visitor_id IS NULL AND account_id IS NULL AND name <> '${INTERACTION_EVENT}'
     ) t WHERE prev IS NULL OR at - prev > $2::int * interval '1 minute'`,
    [days, ANON_GAP_MINUTES],
  )
  const unfollowed = anon[0]?.events
    ? [{ key: ANON_KEY, kind: 'anon', label: 'Not followed', players: '', note: 'Do Not Track, a blocked request or no storage: several people mixed together', events: anon[0].events, visits: gaps[0]?.visits || 0, pages: anon[0].pages, first: new Date(anon[0].first).toISOString(), last: new Date(anon[0].last).toISOString() }]
    : []
  return {
    days,
    visitors: [...unfollowed, ...rows.map((r) => {
      const a = r.account_id ? who.get(r.account_id) : null
      const name = personLabel({ players: a?.players, email: a?.email, visitorId: r.key.slice(2), accountId: r.account_id })
      return {
        key: r.key,
        kind: r.account_id ? 'account' : 'visitor',
        label: name.label,
        sub: name.sub,
        events: r.events,
        pages: r.pages,
        first: new Date(r.first).toISOString(),
        last: new Date(r.last).toISOString(),
        silent: silentVisitor({ interacted: r.interacted, first: r.first, last: r.last, shipAt, kind: r.account_id ? 'account' : 'visitor' }),
      }
    })].sort((a, b) => new Date(b.last) - new Date(a.last)),
  }
}

/**
 * The people who did something in the last `days` days that matches `query` (every word in one step), whether or not they are recent enough to be
 * in the list. Each comes as a list row with `hits` (how many steps matched) and `match` (the newest of them): { visitors, capped }.
 */
export async function searchVisitors(days, query) {
  const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)
  if (!words.length) return { visitors: [], capped: false }
  const patterns = words.map((w) => `%${w.replace(/[\\%_]/g, '\\$&')}%`)
  const { rows } = await pool.query(
    `WITH hit AS (
       SELECT CASE WHEN ${PERSON} IS NULL AND e.visitor_id IS NULL THEN '${ANON_KEY}' ELSE ${PERSON_KEY} END AS key, e.id, e.at
       FROM events e LEFT JOIN visitor_links l ON l.visitor_id = e.visitor_id
       WHERE e.at > now() - $1::int * interval '1 day' AND e.name <> '${INTERACTION_EVENT}' AND ${STEP_TEXT} ILIKE ALL($2::text[])
     ), best AS (
       SELECT key, count(*)::int AS hits, (array_agg(id ORDER BY at DESC, id DESC))[1] AS id, max(at) AS at
       FROM hit GROUP BY key ORDER BY max(at) DESC LIMIT ${LIST_LIMIT}
     )
     SELECT best.key, best.hits, e.at, e.name, e.props FROM best JOIN events e ON e.id = best.id ORDER BY best.at DESC`,
    [days, patterns],
  )
  if (!rows.length) return { visitors: [], capped: false }
  const found = new Map(rows.map((r) => [r.key, r]))
  const list = await visitors(days, [...found.keys()].filter((k) => k !== ANON_KEY))
  return {
    visitors: list.visitors
      .filter((v) => found.has(v.key))
      .map((v) => {
        const hit = found.get(v.key)
        return { ...v, hits: hit.hits, match: { name: hit.name, props: hit.props, at: new Date(hit.at).toISOString() } }
      }),
    capped: rows.length >= LIST_LIMIT,
  }
}

/**
 * A shared planner link someone opened carries a code for the plan in it (see utils/planMatch.js). For each such event, adds
 * `same_plan_as`: the people who have saved a plan with the same code, so the owner can see who the link probably came from.
 */
async function addPlanOwners(rows, viewedKey) {
  const opened = rows.filter((r) => r.name === 'planner_share_link_opened' && typeof r.props?.plan === 'string' && r.props.plan)
  if (!opened.length) return
  const [{ rows: accounts }, { rows: visitorRows }] = await Promise.all([
    pool.query(`SELECT u.id, u.email, u.data->'plans' AS plans, u.data->'planner' AS planner,
                  coalesce((SELECT array_agg(p.display_name ORDER BY p.display_name) FROM profile_claims c JOIN players p ON p.id = c.player_id WHERE c.user_id = u.id AND c.status = 'verified'), '{}') AS players
           FROM users u WHERE u.data ? 'plans' OR u.data ? 'planner'`),
    pool.query('SELECT visitor_id AS id, plans, planner FROM visitor_data'),
  ])
  for (const r of opened) {
    const owners = findPlanOwners(r.props.plan, accounts, visitorRows, viewedKey)
    if (owners.length) r.props = { ...r.props, same_plan_as: describeOwners(owners) }
  }
}

/** One person's journey over the last `days` days (see utils/journeys.js), or null for a key that is not one. */
/**
 * Deletes one browser visitor's records: their events and the plans copied from their browser. Only a visitor who never signed in
 * can be removed this way (an account is deleted from the accounts list). Returns { events } removed, or null for a key that is not a
 * browser visitor or a visitor who belongs to an account.
 */
export async function deleteVisitor(key) {
  const person = parsePersonKey(key)
  if (!person || person.kind !== 'visitor') return null
  const { rows } = await pool.query('SELECT 1 FROM visitor_links WHERE visitor_id = $1', [person.id])
  if (rows.length) return null
  const del = await pool.query('DELETE FROM events WHERE visitor_id = $1 AND account_id IS NULL', [person.id])
  await pool.query('DELETE FROM visitor_data WHERE visitor_id = $1', [person.id])
  return { events: del.rowCount }
}

// A long history is cut to its newest events (buildJourney puts them back in order), so the part shown is the recent one.
const JOURNEY_LIMIT = 1500

export async function journeyOf(key, days) {
  const person = parsePersonKey(key)
  if (!person) return null
  const where = person.kind === 'anon' ? 'e.visitor_id IS NULL AND e.account_id IS NULL' : person.kind === 'account' ? `${PERSON} = $2::int` : `e.visitor_id = $2::text AND ${PERSON} IS NULL`
  const [{ rows }, { rows: info }] = await Promise.all([
    pool.query(
      `SELECT e.at, e.name, e.props FROM events e LEFT JOIN visitor_links l ON l.visitor_id = e.visitor_id
       WHERE e.at > now() - $1::int * interval '1 day' AND ${where} ORDER BY e.at DESC, e.id DESC LIMIT ${JOURNEY_LIMIT}`,
      person.kind === 'anon' ? [days] : [days, person.id],
    ),
    person.kind === 'account'
      ? pool.query(
          `SELECT u.email, coalesce((SELECT array_agg(p.display_name ORDER BY p.display_name) FROM profile_claims c JOIN players p ON p.id = c.player_id
                             WHERE c.user_id = u.id AND c.status = 'verified'), '{}') AS players FROM users u WHERE u.id = $1`,
          [person.id],
        )
      : Promise.resolve({ rows: [] }),
  ])
  await addPlanOwners(rows, key)
  const a = info[0]
  const journey = buildJourney(rows, days, today(), person.kind === 'anon' ? ANON_GAP_MINUTES : undefined)
  const name = person.kind === 'anon' ? { label: 'Not followed', sub: '' } : personLabel({ players: a?.players, email: a?.email, visitorId: person.kind === 'visitor' ? person.id : '', accountId: person.kind === 'account' ? person.id : null })
  return {
    key,
    kind: person.kind,
    label: name.label,
    sub: name.sub,
    days,
    ...journey,
    truncated: rows.length >= JOURNEY_LIMIT,
    silent: silentVisitor({ interacted: journey.interacted, first: journey.first, last: journey.last, shipAt: await interactionShipped(), kind: person.kind }),
  }
}

/** When the first interaction was ever recorded (null before the site started recording them): visitors from before it cannot be called silent. */
async function interactionShipped() {
  const { rows } = await pool.query('SELECT min(at) AS at FROM events WHERE name = $1', [INTERACTION_EVENT])
  return rows[0]?.at || null
}

/** Every event seen in the last `days` days: total, different accounts (overall and today), today and a count per day. */
export async function eventsOverview(days) {
  const [byDay, totals] = await Promise.all([
    pool.query(`SELECT name, ${sqlBucket(days, 'at', 'day')} AS day, count(*)::int AS n FROM events WHERE ${within(days)} GROUP BY 1, 2`, [days]),
    pool.query(`SELECT name, count(*)::int AS total, count(DISTINCT account_id)::int AS accounts,
              count(DISTINCT account_id) FILTER (WHERE day = ${SQL_STATS_TODAY})::int AS accounts_today
       FROM events WHERE ${within(days)} GROUP BY name`, [days]),
  ])
  return { days, events: summarizeEvents(byDay.rows, totals.rows, days, today()) }
}

/**
 * How much each part of the site is used, day by day: page views grouped by the first part of the page address (the Account Planner, GE prices, the
 * calculators and so on). See summarizeFeatures for the shape. Everyone who is counted at all is counted, signed in or not.
 */
export async function featureUsage(days) {
  const { rows } = await pool.query(
    `SELECT area, bucket AS day, count(*)::int AS n
     FROM (SELECT ${sqlBucket(days, 'at', 'day')} AS bucket, lower(split_part(ltrim(split_part(split_part(props->>'page_path', '#', 1), '?', 1), '/'), '/', 1)) AS area
           FROM events WHERE name = 'spa_page_view' AND ${within(days)}) t
     GROUP BY area, bucket`,
    [days],
  )
  return { days, ...summarizeFeatures(rows, days, today()) }
}

// A page is its address without anything after ? or #, whatever its capitals.
const PAGE_ADDRESS = `lower(regexp_replace(split_part(split_part(e.props->>'page_path', '?', 1), '#', 1), '(.)/+$', '\\1'))`
// Alike pages as one: every player's profile is '/player/…' (their Wrapped '/player/…/wrapped'), every item '/items/…' and so on.
const GROUPED_ADDRESS = `(SELECT CASE
    WHEN a ~ '^/player/[^/]+/[^/]+' THEN '/player/…/' || split_part(a, '/', 4)
    WHEN a ~ '^/[^/]+/.' THEN '/' || split_part(a, '/', 2) || '/…'
    ELSE a END FROM (SELECT ${PAGE_ADDRESS} AS a) one)`
// Steps this far apart belong to different visits, and a view is never credited more than this much time (an open tab is not reading).
const VISIT_GAP = `interval '30 minutes'`
const MOST_MS = 5 * 60_000

/**
 * What happened on the listed pages. Each browser's events are read in order: everything between one page view and the next was done on that
 * page. One query, so the events are only read once. `bucket` keeps to the views of one day (or hour).
 */
async function pageUse(days, address, pages, bucket) {
  const { rows } = await pool.query(
    `WITH ev AS (
       SELECT e.visitor_id AS who, e.id, e.at, e.day, e.name, ${sqlBucket(days, 'e.at', 'e.day')} AS bucket,
              CASE WHEN e.name = 'spa_page_view' THEN ${address} END AS page
       FROM events e
       WHERE e.visitor_id IS NOT NULL AND e.at IS NOT NULL AND ${sqlSince(days, 'e.at', 'e.day')}
         AND (e.name <> 'spa_page_view' OR e.props->>'page_path' LIKE '/%')
     ), numbered AS (
       SELECT *, count(page) OVER (PARTITION BY who ORDER BY at, id) AS step,
              name <> ALL($2::text[]) AND name !~ '_(view|viewed|shown)$' AS action
       FROM ev
     ), seen AS (
       SELECT who, step, min(page) AS page, min(at) AS opened, max(at) AS last, min(day) FILTER (WHERE page IS NOT NULL) AS day,
              min(bucket) FILTER (WHERE page IS NOT NULL) AS bucket, bool_or(action) AS acted, max(at) FILTER (WHERE action) AS used
       FROM numbered WHERE step > 0 GROUP BY who, step
     ), onward AS (
       SELECT *, lead(page) OVER w AS next_page, lead(opened) OVER w AS next_opened FROM seen WINDOW w AS (PARTITION BY who ORDER BY step)
     ), views AS (
       SELECT who, step, page, day, acted,
              CASE WHEN next_opened - last <= ${VISIT_GAP} THEN next_page END AS went_to,
              CASE WHEN next_opened - last <= ${VISIT_GAP} THEN next_opened ELSE used END - opened AS stayed
       FROM onward WHERE page = ANY($3::text[]) AND ($4 = '' OR bucket = $4)
     ), came_back AS (
       SELECT page, count(*) FILTER (WHERE d > 1) AS returned, count(*) AS people
       FROM (SELECT page, who, count(DISTINCT day) AS d FROM views GROUP BY page, who) t GROUP BY page
     )
     SELECT 'page' AS kind, v.page, NULL AS name, 0 AS n, count(*)::int AS views, count(*) FILTER (WHERE v.acted)::int AS acted,
            count(v.went_to)::int AS went_on,
            percentile_cont(0.5) WITHIN GROUP (ORDER BY LEAST(EXTRACT(EPOCH FROM v.stayed) * 1000, ${MOST_MS})) FILTER (WHERE v.stayed >= interval '1 second') AS ms,
            max(r.people)::int AS people, max(r.returned)::int AS returned
     FROM views v JOIN came_back r ON r.page = v.page GROUP BY v.page
     UNION ALL
     SELECT 'action', v.page, n.name, count(*)::int, NULL, NULL, NULL, NULL, NULL, NULL
     FROM views v JOIN numbered n ON n.who = v.who AND n.step = v.step AND n.action GROUP BY v.page, n.name
     UNION ALL
     SELECT 'next', page, went_to, count(*)::int, NULL, NULL, NULL, NULL, NULL, NULL FROM views GROUP BY page, went_to`,
    [days, PASSIVE_EVENTS, pages, bucket],
  )
  return rows
}

/**
 * Visits to each page, day by day, and what people did there (see summarizePages and addPageUse). `group` counts alike pages as one. A visitor
 * is an account, or else a browser's id; a browser that asked not to be tracked has views but is not counted among the visitors.
 */
export async function pageVisits(days, { group = false, ...options } = {}) {
  const address = group ? GROUPED_ADDRESS : PAGE_ADDRESS
  const { rows } = await pool.query(
    `SELECT path, bucket AS day, count(*)::int AS n, count(DISTINCT who)::int AS people
     FROM (SELECT ${address} AS path,
                  ${sqlBucket(days, 'e.at', 'e.day')} AS bucket,
                  COALESCE('a:' || ${PERSON}, 'v:' || e.visitor_id) AS who
           FROM events e LEFT JOIN visitor_links l ON l.visitor_id = e.visitor_id
           WHERE e.name = 'spa_page_view' AND e.props->>'page_path' LIKE '/%' AND ${sqlSince(days, 'e.at', 'e.day')}) t
     GROUP BY GROUPING SETS ((path, bucket), (path))`,
    [days],
  )
  const summary = summarizePages(rows, days, today(), options)
  const use = summary.pages.length ? await pageUse(days, address, summary.pages.map((p) => p.key), summary.day) : []
  return { days, group, ...summary, pages: addPageUse(summary.pages, use, { oneDay: isHourly(days) || !!summary.day }) }
}

/** The busiest pages of the last `days` days: [{ path, views, people }]. `group` counts alike pages (every profile, every item) as one. */
export async function topPages(days, { group = true, limit = 12 } = {}) {
  const address = group ? GROUPED_ADDRESS : PAGE_ADDRESS
  const { rows } = await pool.query(
    `SELECT path, count(*)::int AS views, count(DISTINCT who)::int AS people
     FROM (SELECT ${address} AS path, COALESCE('a:' || ${PERSON}, 'v:' || e.visitor_id) AS who
           FROM events e LEFT JOIN visitor_links l ON l.visitor_id = e.visitor_id
           WHERE e.name = 'spa_page_view' AND e.props->>'page_path' LIKE '/%' AND ${sqlSince(days, 'e.at', 'e.day')}) t
     GROUP BY path ORDER BY views DESC, path LIMIT $2`,
    [days, limit],
  )
  return { days, group, pages: rows }
}

/** One event in detail: its days, plus the most common values of each detail it carries. */
export async function eventDetail(name, days) {
  const [byDay, details] = await Promise.all([
    pool.query(`SELECT ${sqlBucket(days, 'at', 'day')} AS day, count(*)::int AS n FROM events WHERE name = $2 AND ${within(days)} GROUP BY 1`, [days, name]),
    pool.query(
      `SELECT kv.key AS k, kv.value AS v, count(*)::int AS n
       FROM events e, jsonb_each_text(e.props) AS kv
       WHERE e.name = $2 AND ${sqlSince(days, 'e.at', 'e.day')}
       GROUP BY kv.key, kv.value`,
      [days, name],
    ),
  ])
  const overview = summarizeEvents(byDay.rows.map((r) => ({ ...r, name })), [{ name, total: byDay.rows.reduce((s, r) => s + r.n, 0), accounts: 0 }], days, today())[0]
  return { name, days, daily: overview.daily, breakdown: summarizeBreakdown(details.rows) }
}

// --- sign-ins and returning visits -------------------------------------------------------------------------------------
// Counted here, on the server, so every way of signing in is included and nothing depends on the browser. The same rules as
// the browser events apply: admins and owners are not counted, and a request with Do Not Track / Global Privacy Control is
// never tied to an account (a sign-in is still counted, without one).

const isAdmin = (user) => hasRole(user.roles, 'admin', 'owner')
// The last day each account was noted in this process, so a busy account costs one database call a day, not one a request.
const noted = new Map()
// When each account's last-seen time was last written in this process, so it costs one database call every few minutes, not one a request.
const touched = new Map()
const TOUCH_EVERY_MS = 5 * 60_000

async function touchLastSeen(user) {
  const now = Date.now()
  if (now - (touched.get(user.id) || 0) < TOUCH_EVERY_MS) return
  if (touched.size > 5000) touched.clear()
  touched.set(user.id, now)
  await pool.query('UPDATE users SET last_seen_at = now() WHERE id = $1', [user.id])
}

/** A sign-in (method: password, email_link or password_reset). Never throws: counting must not get in the way of signing in. */
export async function recordLogin(user, method, headers = {}) {
  try {
    const dnt = askedNotToTrack(headers)
    if (!dnt) {
      await pool.query('UPDATE users SET last_seen_day = $2::date, last_seen_at = now() WHERE id = $1', [user.id, today()])
      noted.set(user.id, today())
      touched.set(user.id, Date.now())
    }
    if (!isAdmin(user)) await recordEvents([{ name: 'login', props: { method } }], dnt ? null : user.id)
  } catch (err) {
    console.warn('[events] could not record a sign-in:', err.message)
  }
}

/**
 * An account making a request while signed in. The first one of each day, when it was not a sign-in, is a returning visit
 * (session_resumed): that is what makes "active accounts per day" complete, since a session lasts 30 days.
 */
export async function noteActivity(user, headers = {}) {
  try {
    if (!user || askedNotToTrack(headers)) return
    await touchLastSeen(user)
    const day = today()
    if (noted.get(user.id) === day) return
    if (noted.size > 5000) noted.clear()
    noted.set(user.id, day)
    // One atomic update decides who counts, so two requests at once still make one event.
    const { rowCount } = await pool.query('UPDATE users SET last_seen_day = $2::date WHERE id = $1 AND last_seen_day IS DISTINCT FROM $2::date', [user.id, day])
    if (rowCount && !isAdmin(user)) await recordEvents([{ name: 'session_resumed', props: {} }], user.id)
  } catch (err) {
    console.warn('[events] could not note activity:', err.message)
  }
}

/** Different accounts active on each of the last `days` days (Eastern), with how many signed in and how many just came back. */
export async function dailyActive(days = 30) {
  const n = isHourly(days) ? 1 : Math.min(Math.max(Math.floor(Number(days)) || 30, 7), 90)
  const { rows } = await pool.query(
    `SELECT ${sqlBucket(n, 'at', 'day')} AS day,
            count(DISTINCT account_id)::int AS active,
            count(*) FILTER (WHERE name = 'login')::int AS logins,
            count(DISTINCT account_id) FILTER (WHERE name = 'session_resumed')::int AS resumed
     FROM events WHERE account_id IS NOT NULL AND ${within(n)} GROUP BY 1`,
    [n],
  )
  if (!isHourly(n)) return { days: fillDailyActive(rows, n, today()) }
  // An account active in several hours is one account over the 24, so that is counted on its own.
  const { rows: whole } = await pool.query(`SELECT count(DISTINCT account_id)::int AS n FROM events WHERE account_id IS NOT NULL AND ${within(n)}`, [n])
  return { days: fillDailyActive(rows, n, today()), total: whole[0]?.n || 0 }
}

/**
 * Which accounts were active on one Eastern day (YYYY-MM-DD): { day, accounts: [{ label, sub, email, logins, returned, lastSeen }] }, busiest
 * first. For the site owner only. label is the first player the account has claimed (else its email), sub the rest (see utils/personLabel.js).
 */
export async function activeAccounts(day) {
  // A day, or one hour of the last 24 (YYYY-MM-DDTHH).
  const hour = /^\d{4}-\d{2}-\d{2}T\d{2}$/.test(String(day))
  if (!hour && (!/^\d{4}-\d{2}-\d{2}$/.test(String(day)) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)))) return null
  const { rows } = await pool.query(
    `SELECT u.id, u.email,
            coalesce((SELECT array_agg(p.display_name ORDER BY p.display_name)
               FROM profile_claims c JOIN players p ON p.id = c.player_id
              WHERE c.user_id = u.id AND c.status = 'verified'), '{}') AS players,
            count(*) FILTER (WHERE e.name = 'login')::int AS logins,
            coalesce(bool_or(e.name = 'session_resumed'), false) AS returned,
            coalesce(u.last_seen_at, u.last_login_at) AS last_seen,
            count(*)::int AS events
     FROM events e JOIN users u ON u.id = e.account_id
     WHERE ${hour ? `e.at >= now() - interval '2 days' AND ${sqlStatsHour('e.at')} = $1` : 'e.day = $1::date'}
     GROUP BY u.id
     ORDER BY events DESC, u.email
     LIMIT 100`,
    [day],
  )
  return { day, accounts: rows.map((r) => ({ ...personLabel({ players: r.players, email: r.email, accountId: r.id }), email: r.email, logins: r.logins, returned: r.returned, lastSeen: r.last_seen ? new Date(r.last_seen).toISOString() : null })) }
}
