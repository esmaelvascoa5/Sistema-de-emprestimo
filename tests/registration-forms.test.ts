import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasRegistrationDocuments } from '../lib/registration-documents'
import { matchesMunicipality } from '../lib/municipality-search'

const file = { size: 100 }
test('BI exige frente, verso e comprovativo', () => {
  const docs = { tipo: 'BILHETE_IDENTIDADE', frente: file, verso: file, comprovativo: file }
  assert.equal(hasRegistrationDocuments(docs), true)
  assert.equal(hasRegistrationDocuments({ ...docs, frente: null }), false)
  assert.equal(hasRegistrationDocuments({ ...docs, verso: null }), false)
  assert.equal(hasRegistrationDocuments({ ...docs, comprovativo: { size: 0 } }), false)
})
test('passaporte exige página e comprovativo', () => {
  assert.equal(hasRegistrationDocuments({ tipo: 'PASSAPORTE', frente: file, verso: null, comprovativo: file }), true)
  assert.equal(hasRegistrationDocuments({ tipo: 'PASSAPORTE', frente: file, verso: null, comprovativo: null }), false)
})
test('credor pode omitir comprovativo mas deve anexar identificação', () => {
  const docs = { tipo: 'BILHETE_IDENTIDADE', frente: file, verso: file, comprovativo: null, exigirComprovativo: false }
  assert.equal(hasRegistrationDocuments(docs), true)
  assert.equal(hasRegistrationDocuments({ ...docs, verso: null }), false)
  assert.equal(hasRegistrationDocuments({ ...docs, exigirComprovativo: true }), false)
})
test('pesquisa de municípios ignora acentos e permite combinar província e nome', () => {
  const m = { nome: 'Cazenga', provincia: 'Luanda' }
  assert.equal(matchesMunicipality(m, 'LUANDA caz'), true)
  assert.equal(matchesMunicipality({ nome: 'Coração', provincia: 'Luanda' }, 'coracao'), true)
  assert.equal(matchesMunicipality(m, 'Huambo'), false)
  assert.equal(matchesMunicipality(m, ''), true)
})
