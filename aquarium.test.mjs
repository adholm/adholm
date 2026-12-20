import { test } from 'node:test'
import assert from 'node:assert/strict'
import { schoolSize, scene } from './aquarium.mjs'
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

test('the swimming loop is repeatable, with distinct themes and a growing school', () => {
  const night = scene(207, false)
  const start = night(0).rgba
  assert.notDeepEqual(start, night(0.25).rgba)
  assert.notDeepEqual(start, scene(207, true)(0).rgba)
  assert.notDeepEqual(start, scene(0, false)(0).rgba)
  assert.deepEqual(start, night(1).rgba)
  assert.deepEqual(start, scene(207, false)(0).rgba)
})
