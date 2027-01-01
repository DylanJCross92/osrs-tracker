// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

// A tiny script instead of a database: each query is answered by the first handler whose text appears in the SQL, and every query is kept to look at.
const calls = []
let handlers = []
const answer = (text, rows = []) => handlers.push({ text, rows })
vi.mock('../../server/src/db.js', () => ({
  pool: {
    query: vi.fn(async (sql, params = []) => {
      calls.push({ sql: String(sql), params })
      const h = handlers.find((x) => String(sql).includes(x.text))
      return h ? { rows: h.rows, rowCount: h.rows.length } : { rows: [], rowCount: 0 }
    }),
  },
}))
const notices = []
let fresh = true
vi.mock('../../server/src/services/inbox.service.js', () => ({ addNotification: vi.fn(async (id, n) => (fresh ? (notices.push({ id, ...n }), true) : false)) }))
const mail = []
let configured = true
vi.mock('../../server/src/utils/mailer.js', () => ({ mailConfigured: () => configured, sendMail: vi.fn(async (m) => (mail.push(m), true)) }))

const { clearNameMissing, notifyNameMissing, resetNameChangeCap } = await import('../../server/src/services/nameChangeNotice.service.js')
const { nameChangeEmail, nameChangeNoticeText } = await import('../../server/src/utils/nameChangeEmail.js')

const player = (over = {}) => ({ username: 'sealbeater20', display_name: 'Sealbeater20', mode: 'main', not_found_days: 3, not_found_since: '2026-12-29T15:00:00.000Z', ...over })
const owner = (over = {}) => ({ user_id: 7, email: 'owner@example.test', email_verified_at: '2026-11-01', ...over })

beforeEach(() => {
  calls.length = 0
  handlers = []
  notices.length = 0
  mail.length = 0
  fresh = true
  configured = true
  resetNameChangeCap()
})

describe('telling the owner of a profile that its name went missing', () => {
  it('sends a bell notice that links to renaming, and an email, to the owner of the profile', async () => {
    answer('FROM players WHERE id', [player()])
    answer('FROM profile_claims c', [owner()])
    expect(await notifyNameMissing(5)).toBe(1)
    expect(notices).toHaveLength(1)
    expect(notices[0]).toMatchObject({ id: 7, type: 'profile_missing', link: '/account?tab=profiles', subject: 'sealbeater20' })
    expect(notices[0].text).toBe("We can't find Sealbeater20 on the hiscores. If you changed your name in game, rename your profile.")
    // One notice for each time it goes missing, named by the day the first miss was.
    expect(notices[0].dedupeKey).toBe('profile-missing:5:2026-12-29')
    expect(mail).toHaveLength(1)
    expect(mail[0].to).toBe('owner@example.test')
    expect(mail[0].subject).toBe("We can't find Sealbeater20 on the hiscores")
  })

  it('only looks at owners who can rename it now, so not a provisional claim', async () => {
    answer('FROM players WHERE id', [player()])
    await notifyNameMissing(5)
    const q = calls.find((c) => c.sql.includes('FROM profile_claims c'))
    expect(q.sql).toContain("c.status = 'verified'")
    expect(q.sql).toContain('c.provisional_until IS NULL')
    expect(q.params).toEqual(['sealbeater20'])
  })

  it('emails only a confirmed address, and only when email is set up', async () => {
    answer('FROM players WHERE id', [player()])
    answer('FROM profile_claims c', [owner({ email_verified_at: null })])
    expect(await notifyNameMissing(5)).toBe(1)
    expect(notices).toHaveLength(1)
    expect(mail).toHaveLength(0)
    handlers = []
    answer('FROM players WHERE id', [player()])
    answer('FROM profile_claims c', [owner()])
    configured = false
    await notifyNameMissing(5)
    expect(mail).toHaveLength(0)
  })

  it('does not email again when the notice was already there', async () => {
    answer('FROM players WHERE id', [player()])
    answer('FROM profile_claims c', [owner()])
    fresh = false
    expect(await notifyNameMissing(5)).toBe(0)
    expect(mail).toHaveLength(0)
  })

  it('tells nobody for a profile nobody owns, a Hardcore Worlds character or a player that is not there', async () => {
    answer('FROM players WHERE id', [player()])
    expect(await notifyNameMissing(5)).toBe(0)
    handlers = []
    answer('FROM players WHERE id', [player({ mode: 'hardcore' })])
    answer('FROM profile_claims c', [owner()])
    expect(await notifyNameMissing(5)).toBe(0)
    handlers = []
    expect(await notifyNameMissing(99)).toBe(0)
    expect(notices).toHaveLength(0)
    expect(mail).toHaveLength(0)
  })

  it('never throws into the hiscores sweep', async () => {
    const { pool } = await import('../../server/src/db.js')
    pool.query.mockRejectedValueOnce(new Error('db down'))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await notifyNameMissing(5)).toBe(0)
    spy.mockRestore()
  })

  it('stops at a few emails an hour, though every owner still gets the bell notice', async () => {
    answer('FROM players WHERE id', [player()])
    answer('FROM profile_claims c', [owner()])
    for (let i = 0; i < 35; i++) await notifyNameMissing(5)
    expect(notices).toHaveLength(35)
    expect(mail).toHaveLength(30)
  })
})

describe('when the name is on the hiscores again', () => {
  it('removes that profile\'s notice from the bell, and only that one', async () => {
    await clearNameMissing(5)
    const del = calls.find((c) => c.sql.includes('DELETE FROM notifications'))
    expect(del.sql).toContain("type = 'profile_missing'")
    expect(del.params).toEqual(['profile-missing:5:%'])
  })
})

describe('the email', () => {
  it('says what happened and the three steps to rename, with a link to the Profiles tab', () => {
    const m = nameChangeEmail({ displayName: 'Sealbeater20', days: 3 })
    expect(m.subject).toBe("We can't find Sealbeater20 on the hiscores")
    for (const part of ['3 days in a row', 'changed your name', 'Open your account', 'Profiles tab', 'pencil', 'Type your new name', 'history, goals, followers']) {
      expect(m.text).toContain(part)
    }
    expect(m.html).toContain('https://tickgains.com/account?tab=profiles')
    expect(m.text).not.toContain('owner@example.test')
  })

  it('escapes a name, and the notice line reads the same as the email says', () => {
    expect(nameChangeEmail({ displayName: '<b>x</b>' }).html).not.toContain('<b>x</b>')
    expect(nameChangeNoticeText('Zezima')).toContain('Zezima')
  })
})
