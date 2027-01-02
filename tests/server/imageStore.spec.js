import { beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.fn()
vi.mock('../../server/src/db.js', () => ({ pool: { query: (...args) => query(...args) } }))

const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(40)])
const answer = (bytes, status = 200) => ({ ok: status < 400, status, arrayBuffer: async () => bytes })

describe('the site\'s own copies of game pictures', () => {
  let storedImage
  beforeEach(async () => {
    vi.resetModules()
    query.mockReset().mockResolvedValue({ rows: [] })
    vi.stubGlobal('fetch', vi.fn(async () => answer(png)))
    ;({ storedImage } = await import('../../server/src/services/imageStore.service.js'))
  })

  it('fetches a picture once, keeps it, and serves it from then on', async () => {
    expect(await storedImage('wiki', 'Dragon bones.png')).toEqual(png)
    expect(await storedImage('wiki', 'Dragon_bones.png')).toEqual(png)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0][0]).toBe('https://oldschool.runescape.wiki/images/Dragon_bones.png')
    expect(query.mock.calls.find(([sql]) => sql.startsWith('INSERT INTO images'))[1][0]).toBe('wiki/Dragon_bones.png')
  })

  it('uses the kept copy without asking anyone else', async () => {
    query.mockResolvedValue({ rows: [{ bytes: png }] })
    expect(await storedImage('render', 'Max_cape_detail.png')).toEqual(png)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('only asks the known places, for plain file names', async () => {
    for (const [kind, file] of [['elsewhere', 'a.png'], ['wiki', '../secret.png'], ['wiki', 'a/b.png'], ['wiki', 'a.png?x=1'], ['wiki', 'a.svg'], ['wiki', '']]) expect(await storedImage(kind, file)).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('keeps nothing that is not a PNG, and does not ask again at once', async () => {
    fetch.mockResolvedValue(answer(Buffer.from('<html>not found</html>'), 404))
    expect(await storedImage('wiki', 'Nothing.png')).toBeNull()
    expect(await storedImage('wiki', 'Nothing.png')).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(query.mock.calls.some(([sql]) => sql.startsWith('INSERT'))).toBe(false)
  })

  it('has the wiki make a drawing at one of the allowed widths, and keeps each width apart', async () => {
    expect(await storedImage('w128', 'Twisted bow_detail.png')).toEqual(png)
    expect(fetch.mock.calls[0][0]).toBe('https://oldschool.runescape.wiki/images/thumb/Twisted_bow_detail.png/128px-Twisted_bow_detail.png')
    expect(query.mock.calls.find(([sql]) => sql.startsWith('INSERT INTO images'))[1][0]).toBe('w128/Twisted_bow_detail.png')
    for (const kind of ['w100', 'w9999', 'w', 'w12', 'w32']) expect(await storedImage(kind, 'Twisted_bow_detail.png')).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
