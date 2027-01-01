// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

// A tiny script instead of a database: each query is answered by the first handler whose text appears in the SQL, and every query is kept to look at.
const calls = []
let handlers = []
const answer = (text, rows = [], rowCount = rows.length) => handlers.push({ text, rows, rowCount })
vi.mock('../../server/src/db.js', () => ({
  pool: {
    query: vi.fn(async (sql, params = []) => {
      calls.push({ sql: String(sql), params })
      const h = handlers.find((x) => String(sql).includes(x.text))
      return h ? { rows: h.rows, rowCount: h.rowCount } : { rows: [], rowCount: 0 }
    }),
  },
}))
const notices = []
vi.mock('../../server/src/services/inbox.service.js', () => ({ addNotification: vi.fn(async (id, n) => notices.push({ id, ...n })), dayStamp: () => '2026-12-31' }))
vi.mock('../../server/src/services/players.service.js', () => ({
  listPlayers: vi.fn(async ({ ids }) => ids.map((id) => ({ id, latest: { overallLevel: 1500 + id }, gains: { week: { xp: id === 2 ? 0 : id * 1000 } } }))),
}))

const mail = []
vi.mock('../../server/src/utils/mailer.js', () => ({ mailConfigured: () => true, sendMail: vi.fn(async (m) => (mail.push(m), true)) }))

const { FriendError, cancelRequest, claimedPlayerOf, compareFriends, listFriends, listRequests, onInviteeClaimed, recordInvite, requestEmail, requestFriend, resetEmailCap, respond, underEmailCap, unlink } = await import('../../server/src/services/friends.service.js')

beforeEach(() => {
  calls.length = 0
  handlers = []
  notices.length = 0
  mail.length = 0
  resetEmailCap()
})

describe('recording an invite', () => {
  it('records a new account that came through a claimed player\'s link', async () => {
    answer('FROM profile_claims c JOIN players p ON p.id = c.player_id WHERE c.status', [{ user_id: 7 }])
    answer('INSERT INTO friend_invites', [], 1)
    expect(await recordInvite(9, { from: 'Dylan', source: 'invite' })).toBe(true)
    const insert = calls.find((c) => c.sql.includes('INSERT INTO friend_invites'))
    expect(insert.params).toEqual([9, 7, 'invite'])
  })
  it('turns an unknown source into a plain invite', async () => {
    answer('FROM profile_claims c', [{ user_id: 7 }])
    answer('INSERT INTO friend_invites', [], 1)
    await recordInvite(9, { from: 'Dylan', source: 'something' })
    expect(calls.find((c) => c.sql.includes('INSERT INTO friend_invites')).params[2]).toBe('invite')
  })
  it('ignores a name that is not valid, one nobody has claimed and an account inviting itself', async () => {
    expect(await recordInvite(9, { from: 'not a valid name!!!' })).toBe(false)
    expect(await recordInvite(9, {})).toBe(false)
    expect(await recordInvite(null, { from: 'Dylan' })).toBe(false)
    expect(calls).toHaveLength(0)
    expect(await recordInvite(9, { from: 'Nobody' })).toBe(false)
    answer('FROM profile_claims c', [{ user_id: 9 }])
    expect(await recordInvite(9, { from: 'Dylan' })).toBe(false)
    expect(calls.some((c) => c.sql.includes('INSERT INTO friend_invites'))).toBe(false)
  })
  it('keeps the first link: a second invite for the same account changes nothing', async () => {
    answer('FROM profile_claims c', [{ user_id: 7 }])
    answer('INSERT INTO friend_invites', [], 0)
    expect(await recordInvite(9, { from: 'Dylan' })).toBe(false)
  })
  it('never throws', async () => {
    const { pool } = await import('../../server/src/db.js')
    pool.query.mockRejectedValueOnce(new Error('down'))
    expect(await recordInvite(9, { from: 'Dylan' })).toBe(false)
  })
})

describe('linking the two accounts when the invited one claims a profile', () => {
  const claimOf = (id, username, display) => ({ id, username, display_name: display, mode: 'main' })
  it('does nothing for an account that was not invited, or that was already linked', async () => {
    answer('UPDATE friend_invites SET claimed_at', [])
    expect(await onInviteeClaimed(9)).toBe(false)
    expect(calls.some((c) => c.sql.includes('INSERT INTO follows'))).toBe(false)
    expect(notices).toHaveLength(0)
  })
  it('makes them friends, has both follow each other and tells each of them once', async () => {
    answer('UPDATE friend_invites SET claimed_at', [{ inviter_user_id: 7 }])
    handlers.push({ text: 'FROM profile_claims c JOIN players p ON p.id = c.player_id\n  WHERE c.user_id', rows: [], rowCount: 0 })
    const { pool } = await import('../../server/src/db.js')
    // The claimed profile of each account, asked for the invitee first and then the inviter.
    pool.query.mockImplementationOnce(async (sql, params) => {
      calls.push({ sql: String(sql), params })
      return { rows: [{ inviter_user_id: 7 }], rowCount: 1 }
    })
    pool.query.mockImplementationOnce(async (sql, params) => {
      calls.push({ sql: String(sql), params })
      return { rows: [claimOf(2, 'mira', 'Mira')], rowCount: 1 }
    })
    pool.query.mockImplementationOnce(async (sql, params) => {
      calls.push({ sql: String(sql), params })
      return { rows: [claimOf(1, 'dylan', 'Dylan')], rowCount: 1 }
    })
    expect(await onInviteeClaimed(9)).toBe(true)
    const follows = calls.filter((c) => c.sql.includes('INSERT INTO follows')).map((c) => c.params)
    expect(follows).toEqual([[9, 1], [7, 2]])
    // Joining through an invite is what makes them friends, as one row for the pair whichever way round.
    const made = calls.filter((c) => c.sql.includes('INSERT INTO friendships'))
    expect(made).toHaveLength(1)
    expect(made[0].params).toEqual([9, 7])
    expect(notices[0].text).toContain('You are now friends')
    expect(notices.map((n) => [n.id, n.type])).toEqual([[7, 'friend_joined'], [9, 'friend_linked']])
    expect(notices[0].text).toContain('Mira joined TickGains from your link')
    expect(notices[0].dedupeKey).toBe('friend:7:9')
    expect(notices[1].link).toBe('/?friends=1')
  })
})

describe('the Friends tab', () => {
  it('lists the profile that owns the link, who joined, and the friends with this week\'s XP, most first', async () => {
    const { pool } = await import('../../server/src/db.js')
    const take = (rows) => pool.query.mockImplementationOnce(async (sql, params) => (calls.push({ sql: String(sql), params }), { rows, rowCount: rows.length }))
    // The three reads run together: the profile, the invites, then the friends.
    take([{ id: 1, username: 'dylan', display_name: 'Dylan', mode: 'main' }])
    take([
      { created_at: '2026-12-30', claimed_at: '2026-12-31', unlinked_at: null, username: 'mira', display_name: 'Mira' },
      { created_at: '2026-12-29', claimed_at: null, unlinked_at: null, username: null, display_name: null },
    ])
    take([
      { user_id: 8, id: 2, username: 'quiet', display_name: 'Quiet', mode: 'main' },
      { user_id: 9, id: 3, username: 'mira', display_name: 'Mira', mode: 'main' },
    ])
    const out = await listFriends(7)
    expect(out.me).toEqual({ username: 'dylan', displayName: 'Dylan', mode: 'main' })
    expect(out.invited.total).toBe(2)
    expect(out.invited.waiting).toBe(1)
    expect(out.invited.joined).toEqual([{ username: 'mira', displayName: 'Mira', at: '2026-12-31', linked: true }])
    expect(out.friends.map((f) => f.displayName)).toEqual(['Mira', 'Quiet'])
    expect(out.friends[0].weekGain).toBe(3000)
    expect(out.friends[1].weekGain).toBe(0)
    expect(JSON.stringify(out)).not.toMatch(/@|email/i)
  })
  it('has no link to share when the account owns no profile', async () => {
    expect(await claimedPlayerOf(7)).toBeNull()
    expect((await listFriends(7)).me).toBeNull()
  })
})

describe('the friends comparison', () => {
  it('puts you first, then your most active friends, with each skill\'s level, XP and this week\'s gain', async () => {
    const { pool } = await import('../../server/src/db.js')
    const { listPlayers } = await import('../../server/src/services/players.service.js')
    const take = (rows) => pool.query.mockImplementationOnce(async (sql, params) => (calls.push({ sql: String(sql), params }), { rows, rowCount: rows.length }))
    take([{ id: 1, username: 'dylan', display_name: 'Dylan', mode: 'main' }])
    take(Array.from({ length: 10 }, (_, i) => ({ user_id: 20 + i, id: 10 + i, username: `f${i}`, display_name: `F${i}`, mode: 'main' })))
    const stats = (level, xp) => ({ level, xp })
    listPlayers.mockImplementationOnce(async ({ ids, skillGains }) =>
      ids.map((id) => ({
        id,
        latest: { overallLevel: 1000 + id, overallXp: id * 1e6, skills: { Mining: stats(60 + id, id * 1000), Sailing: stats(1, 0) } },
        gains: { week: { xp: id === 1 ? 500 : (id - 9) * 1000 } },
        skillGains: skillGains ? { week: id === 12 ? { Mining: 4321 } : {} } : undefined,
      })),
    )
    const out = await compareFriends(7)
    expect(listPlayers.mock.calls.at(-1)[0].skillGains).toBe(true)
    expect(out.me).toEqual({ username: 'dylan', displayName: 'Dylan', mode: 'main' })
    // Room for eight friends: the ones with the most XP this week, and the rest are only counted.
    expect(out.total).toBe(10)
    expect(out.people).toHaveLength(9)
    expect(out.people.map((p) => p.displayName)).toEqual(['Dylan', 'F9', 'F8', 'F7', 'F6', 'F5', 'F4', 'F3', 'F2'])
    expect(out.people[0].weekGain).toBe(500)
    const f2 = out.people.at(-1)
    expect(f2.skills.Mining).toEqual({ level: 72, xp: 12000, week: 4321 })
    expect(f2.skills.Sailing).toEqual({ level: 1, xp: 0, week: 0 })
    expect(JSON.stringify(out)).not.toMatch(/@|email/i)
  })
  it('is empty for an account that owns no profile', async () => {
    expect(await compareFriends(7)).toEqual({ me: null, total: 0, people: [] })
  })
})

describe('unfriending', () => {
  it('refuses anyone who is not a friend, so nobody else\'s follow can be removed', async () => {
    expect(await unlink(7, 'Stranger')).toBe(false)
    expect(await unlink(7, 'not a valid name!!!')).toBe(false)
    expect(calls.some((c) => c.sql.startsWith('DELETE'))).toBe(false)
  })
  it('ends only the friendship (nobody\'s follow is removed) and marks the invite', async () => {
    answer('WITH pals AS', [{ user_id: 9, id: 3, username: 'mira', display_name: 'Mira', mode: 'main' }])
    expect(await unlink(7, 'MIRA')).toBe(true)
    const deletes = calls.filter((c) => c.sql.startsWith('DELETE'))
    expect(deletes).toHaveLength(1)
    expect(deletes[0].sql).toContain('DELETE FROM friendships')
    expect(deletes[0].params).toEqual([7, 9])
    expect(calls.some((c) => c.sql.includes('FROM follows') && c.sql.startsWith('DELETE'))).toBe(false)
    expect(calls.some((c) => c.sql.includes('UPDATE friend_invites SET unlinked_at'))).toBe(true)
  })
})

describe('asking someone to be friends', () => {
  const MY_CLAIM = "c.user_id = $1 AND c.status = 'verified' ORDER BY"
  const OWNER = 'lower(p.username) = lower($1) ORDER BY'
  const mine = { id: 1, username: 'dylan', display_name: 'Dylan', mode: 'main' }
  const theirs = { user_id: 9, id: 3, username: 'mira', display_name: 'Mira', mode: 'main' }
  const sentTo = () => calls.filter((c) => c.sql.includes('INSERT INTO friend_requests'))
  const ready = () => {
    answer(MY_CLAIM, [mine])
    answer(OWNER, [theirs])
    answer('SELECT email, email_verified_at', [{ email: 'mira@example.test', email_verified_at: '2026-01-01' }])
    answer('count(*)::int AS n', [{ n: 0 }])
  }

  it('needs a name, and a claimed profile of your own so the request says who it is from', async () => {
    await expect(requestFriend(7, '')).rejects.toBeInstanceOf(FriendError)
    await expect(requestFriend(7, 'Mira')).rejects.toMatchObject({ status: 403 })
  })

  it('says a profile nobody owns has to be invited, and sends nothing', async () => {
    answer(MY_CLAIM, [mine])
    const out = await requestFriend(7, 'Nobody')
    expect(out).toEqual({ status: 'unclaimed', name: 'Nobody' })
    expect(sentTo()).toHaveLength(0)
    expect(notices).toHaveLength(0)
    expect(mail).toHaveLength(0)
  })

  it('refuses your own profile', async () => {
    answer(MY_CLAIM, [mine])
    answer(OWNER, [{ ...theirs, user_id: 7 }])
    await expect(requestFriend(7, 'dylan')).rejects.toThrow('your own profile')
  })

  it('sends the request, a bell notice and an email saying who requested it', async () => {
    ready()
    const out = await requestFriend(7, 'Mira')
    expect(out).toEqual({ status: 'sent', name: 'Mira' })
    expect(sentTo()[0].params).toEqual([7, 9, 1])
    expect(notices).toHaveLength(1)
    expect(notices[0]).toMatchObject({ id: 9, type: 'friend_request', text: 'Dylan requested to be your friend.', link: '/?friends=1' })
    await new Promise((res) => setTimeout(res, 0))
    expect(mail).toHaveLength(1)
    expect(mail[0].to).toBe('mira@example.test')
    expect(mail[0].subject).toBe('Dylan sent you a friend request')
    expect(mail[0].text + mail[0].html).toContain('Dylan requested to be your friend on TickGains.')
  })

  it('does not email an account that has not confirmed its address, or one that is over its daily few', async () => {
    ready()
    handlers = handlers.filter((h) => h.text !== 'SELECT email, email_verified_at')
    answer('SELECT email, email_verified_at', [{ email: 'mira@example.test', email_verified_at: null }])
    await requestFriend(7, 'Mira')
    await new Promise((res) => setTimeout(res, 0))
    expect(mail).toHaveLength(0)
    expect([1, 2, 3, 4].map(() => underEmailCap(9))).toEqual([true, true, true, false])
  })

  it('does not email when the bell notice was not added (switched off, or a repeat)', async () => {
    ready()
    const { addNotification } = await import('../../server/src/services/inbox.service.js')
    addNotification.mockResolvedValueOnce(false)
    await requestFriend(7, 'Mira')
    await new Promise((res) => setTimeout(res, 0))
    expect(sentTo()).toHaveLength(1)
    expect(mail).toHaveLength(0)
  })

  it('treats a request when they already asked you as yes', async () => {
    ready()
    answer("FROM friend_requests WHERE from_user_id = $1 AND to_user_id = $2 AND status = 'pending'", [{ id: 5 }])
    answer("FROM friend_requests WHERE id = $1 AND to_user_id = $2 AND status = 'pending'", [{ id: 5, from_user_id: 9 }])
    const out = await requestFriend(7, 'Mira')
    expect(out.status).toBe('accepted')
    expect(calls.filter((c) => c.sql.includes('INSERT INTO follows'))).toHaveLength(2)
    expect(calls.filter((c) => c.sql.includes('INSERT INTO friendships'))).toHaveLength(1)
    expect(sentTo()).toHaveLength(0)
  })

  it('does not send a second request while one is waiting, and keeps a decline private', async () => {
    ready()
    answer('SELECT id, status, decided_at', [{ id: 4, status: 'pending', decided_at: null }])
    expect((await requestFriend(7, 'Mira')).status).toBe('already_sent')
    handlers = handlers.filter((h) => h.text !== 'SELECT id, status, decided_at')
    answer('SELECT id, status, decided_at', [{ id: 4, status: 'declined', decided_at: new Date().toISOString() }])
    expect((await requestFriend(7, 'Mira')).status).toBe('sent')
    expect(notices).toHaveLength(0)
    expect(sentTo()).toHaveLength(0)
  })

  it('stops at ten requests a day', async () => {
    ready()
    handlers = handlers.filter((h) => h.text !== 'count(*)::int AS n')
    answer('count(*)::int AS n', [{ n: 10 }])
    await expect(requestFriend(7, 'Mira')).rejects.toMatchObject({ status: 429 })
  })
})

describe('answering a request', () => {
  const MY_CLAIM = "c.user_id = $1 AND c.status = 'verified' ORDER BY"
  it('accepting makes the two friends who follow each other, and tells the sender', async () => {
    answer("FROM friend_requests WHERE id = $1 AND to_user_id = $2 AND status = 'pending'", [{ id: 5, from_user_id: 9 }])
    const { pool } = await import('../../server/src/db.js')
    const take = (rows) => pool.query.mockImplementationOnce(async (sql, params) => (calls.push({ sql: String(sql), params }), { rows, rowCount: rows.length }))
    take([{ id: 5, from_user_id: 9 }])
    take([])
    take([{ id: 1, username: 'dylan', display_name: 'Dylan', mode: 'main' }])
    take([{ id: 3, username: 'mira', display_name: 'Mira', mode: 'main' }])
    expect(await respond(7, 5, true)).toBe(true)
    expect(calls.filter((c) => c.sql.includes('INSERT INTO follows')).map((c) => c.params)).toEqual([[7, 3], [9, 1]])
    expect(calls.filter((c) => c.sql.includes('INSERT INTO friendships')).map((c) => c.params)).toEqual([[7, 9]])
    expect(notices.map((n) => [n.id, n.type])).toEqual([[9, 'friend_accepted']])
    expect(notices[0].text).toContain('Dylan accepted your friend request')
  })
  it('declining tells no one and follows no one', async () => {
    answer("FROM friend_requests WHERE id = $1 AND to_user_id = $2 AND status = 'pending'", [{ id: 5, from_user_id: 9 }])
    expect(await respond(7, 5, false)).toBe(false)
    expect(calls.some((c) => c.sql.includes('INSERT INTO follows') || c.sql.includes('INSERT INTO friendships'))).toBe(false)
    expect(notices).toHaveLength(0)
    expect(calls.some((c) => c.sql.includes('UPDATE friend_requests SET status') && c.params[1] === 'declined')).toBe(true)
  })
  it('only the person it was sent to can answer, and only while it waits', async () => {
    await expect(respond(7, 5, true)).rejects.toMatchObject({ status: 404 })
    await expect(cancelRequest(7, 5)).rejects.toMatchObject({ status: 404 })
  })
  it('lists the requests sent to you and the ones you sent', async () => {
    answer('FROM friend_requests r', [
      { id: 1, from_user_id: 9, to_user_id: 7, created_at: '2026-12-31' },
      { id: 2, from_user_id: 7, to_user_id: 8, created_at: '2026-12-30' },
    ])
    answer(MY_CLAIM, [{ id: 3, username: 'mira', display_name: 'Mira', mode: 'main' }])
    const out = await listRequests(7)
    expect(out.incoming.map((r) => r.displayName)).toEqual(['Mira'])
    expect(out.outgoing.map((r) => r.id)).toEqual([2])
  })
  it('the email says who requested it and links to the Friends tab', () => {
    const m = requestEmail('Dylan')
    expect(m.subject).toBe('Dylan sent you a friend request')
    expect(m.html).toContain('/?friends=1')
  })
})

describe('an account that owns several profiles', () => {
  const PREFERRED = "lower(p.username) = lower($2) ORDER BY"
  const FIRST = "c.user_id = $1 AND c.status = 'verified' ORDER BY c.decided_at"
  it('uses the profile it is playing as, when it really owns it, else its first claim', async () => {
    answer(PREFERRED, [{ id: 2, username: 'dylanz297', display_name: 'Dylanz297', mode: 'main' }])
    answer(FIRST, [{ id: 1, username: 'kiillerz297', display_name: 'Kiillerz297', mode: 'main' }])
    expect((await claimedPlayerOf(7, 'Dylanz297')).username).toBe('dylanz297')
    expect((await claimedPlayerOf(7)).username).toBe('kiillerz297')
    handlers = handlers.filter((h) => h.text !== PREFERRED)
    expect((await claimedPlayerOf(7, 'SomeoneElse')).username).toBe('kiillerz297')
  })

  it('the invite link and a friend request are for the profile being used', async () => {
    answer(PREFERRED, [{ id: 2, username: 'dylanz297', display_name: 'Dylanz297', mode: 'main' }])
    answer('lower(p.username) = lower($1) ORDER BY', [{ user_id: 9, id: 3, username: 'mira', display_name: 'Mira', mode: 'main' }])
    answer('count(*)::int AS n', [{ n: 0 }])
    await requestFriend(7, 'Mira', 'Dylanz297')
    expect(calls.find((c) => c.sql.includes('INSERT INTO friend_requests')).params).toEqual([7, 9, 2])
    expect(notices[0].text).toBe('Dylanz297 requested to be your friend.')
    expect((await listFriends(7, 'Dylanz297')).me.username).toBe('dylanz297')
  })

  it('a request is shown as the profile it was sent as', async () => {
    answer('FROM friend_requests r', [{ id: 1, from_user_id: 9, to_user_id: 7, from_player_id: 33, created_at: 'x' }])
    answer('FROM players WHERE id = ANY', [{ id: 33, username: 'dylanz297', display_name: 'Dylanz297', mode: 'main' }])
    answer(FIRST, [{ id: 1, username: 'kiillerz297', display_name: 'Kiillerz297', mode: 'main' }])
    expect((await listRequests(7)).incoming[0].displayName).toBe('Dylanz297')
  })
})

describe('who counts as a friend', () => {
  it('reads the friendships table, never the follows, so following each other does not make friends', async () => {
    const { pool } = await import('../../server/src/db.js')
    const sqls = []
    pool.query.mockImplementationOnce(async (sql) => (sqls.push(String(sql)), { rows: [], rowCount: 0 }))
    await unlink(7, 'Mira')
    const read = sqls.find((q) => q.includes('WITH pals AS'))
    expect(read).toContain('FROM friendships')
    expect(read).not.toContain('follows')
  })
})
