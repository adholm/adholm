import { test } from 'node:test'
import assert from 'node:assert/strict'
import { water } from './tend.mjs'

const at = '2026-12-20T08:00:00Z'
const now = Date.parse(at)
const request = {
  title: 'Water the terrarium',
  user: { id: 1, type: 'User' },
  state: 'open',
  number: 1,
  created_at: at,
}

test('only watering issues from people are handled', () => {
  const other = [{ title: 'Fix' }, { user: { type: 'Bot' } }, { state: 'closed' }, { pull_request: {} }]
  const { pending } = water(
    [],
    other.map((o) => ({ ...request, ...o })),
    now,
  )
  assert.deepEqual(pending, [])
})
test('concurrent visitors, duplicate watering, retry and expiry', () => {
  const requests = [
    request,
    { ...request, number: 2 },
    { ...request, number: 3, user: { id: 2, type: 'User' } },
  ]
  const { active, pending } = water([], requests, now)
  assert.equal(pending.length, 3)
  assert.equal(active.length, 2)
  assert.deepEqual(water(active, requests, now).active, active)
  const later = { ...request, number: 4, created_at: '2026-12-21T00:00:00Z' }
  const next = water(active, [later], Date.parse(later.created_at)).active
  assert.equal(next.length, 3)
  assert.equal(water(next, requests, now + 7 * 86400000).active.length, 1)
})
