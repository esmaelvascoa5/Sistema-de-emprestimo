import test from 'node:test'
import assert from 'node:assert/strict'
import { agreedMoraFee, collectionStage } from '../lib/collection-rules'

test('collection stages respect calendar boundaries', () => {
  assert.equal(collectionStage(-8), null)
  assert.equal(collectionStage(-7), 'PROXIMO')
  assert.equal(collectionStage(0), 'VENCIMENTO')
  assert.equal(collectionStage(3), 'ATRASO_1_3')
  assert.equal(collectionStage(4), 'ATRASO_4_7')
  assert.equal(collectionStage(8), 'CONTACTO')
  assert.equal(collectionStage(16), 'RENEGOCIACAO')
  assert.equal(collectionStage(31), 'ANALISE_INCUMPRIMENTO')
})

test('mora requires an agreed rate and expired grace', () => {
  assert.equal(agreedMoraFee(1000, 2, 3, 3), 0)
  assert.equal(agreedMoraFee(1000, 2, 4, 3), 20)
  assert.equal(agreedMoraFee(1000, 3, 4, 3), 0)
  assert.equal(agreedMoraFee(1000, 0, 4, 3), 0)
})
