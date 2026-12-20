import { test } from 'node:test'
import assert from 'node:assert/strict'
import { schoolSize } from './aquarium.mjs'
import { combinedCount } from './update.mjs'

test('both kinds of commits grow the school', () => {
  const search = { total_count: 40, incomplete_results: false }
  assert.equal(combinedCount(search, '60'), 100)
  assert.ok(schoolSize(combinedCount(search, '60')) > schoolSize(40))
  assert.equal(schoolSize(0), 5)
  assert.equal(schoolSize(100000), 34)
})
test('failed searches and missing sync data leave the last count intact', () => {
  const search = { total_count: 40, incomplete_results: false }
  for (const value of [undefined, '', '-1', '1.5', 'NaN']) {
    assert.throws(() => combinedCount(search, value))
  }
  assert.throws(() => combinedCount({ ...search, incomplete_results: true }, '60'))
})
