import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registrationPhone, registrationNif } from '../lib/registration-contact'

test('cadastro rejeita telefone e NIF vazios ou só com espaços', () => {
  for (const value of ['', '   ']) {
    assert.equal(registrationPhone.safeParse(value).success, false)
    assert.equal(registrationNif.safeParse(value).success, false)
  }
})
test('valida os contactos preenchidos', () => {
  assert.equal(registrationPhone.safeParse('+244 923 456 789').success, true)
  assert.equal(registrationPhone.safeParse('---------').success, false)
  assert.equal(registrationNif.parse(' 007410994la046 '), '007410994LA046')
  assert.equal(registrationNif.safeParse('123').success, false)
})
