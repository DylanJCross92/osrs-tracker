import { EventEmitter } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pool } from '../../server/src/db.js'

// A database restart drops every connection. An 'error' event with no listener ends a Node process, which is how the site went down.
const dropped = () => new Error('terminating connection due to administrator command')

describe('lost database connections', () => {
  afterEach(() => vi.restoreAllMocks())

  it('are logged, not thrown, for idle connections', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => pool.emit('error', dropped())).not.toThrow()
    expect(log).toHaveBeenCalledWith('[db] idle connection lost: terminating connection due to administrator command')
  })

  it('are logged, not thrown, for a connection a job is holding', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const client = new EventEmitter()
    pool.emit('connect', client)
    expect(() => client.emit('error', dropped())).not.toThrow()
    expect(log).toHaveBeenCalledWith('[db] connection lost: terminating connection due to administrator command')
  })
})
