import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateProgress } from '../src/features/progress.js'

const cards = [
  { id: 'demo:a' },
  { id: 'demo:b' },
]

test('empty progress is finite and contains zero counts', () => {
  assert.deepEqual(calculateProgress([], {}), {
    total: 0, mastered: 0, remaining: 0, studyAgain: 0, percentage: 0,
  })
})

test('progress is derived from the status map and never exceeds total', () => {
  assert.deepEqual(calculateProgress(cards, { 'demo:a': 'mastered', 'demo:b': 'study-again', orphan: 'mastered' }), {
    total: 2, mastered: 1, remaining: 1, studyAgain: 1, percentage: 50,
  })
})
