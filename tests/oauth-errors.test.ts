import { test } from 'node:test'
import assert from 'node:assert/strict'
import { oauthErrorMessage } from '../lib/oauth-errors'
import { authErrorLocation } from '../lib/auth-error-redirect'

test('redireciona /api/auth/error para o login com código seguro', () => {
  assert.equal(authErrorLocation('state_mismatch'), '/entrar?error=state_mismatch')
  assert.equal(authErrorLocation(null), '/entrar')
  assert.equal(authErrorLocation(''), '/entrar')
  for (const bad of ['../admin', 'state_mismatch&next=https://evil.test', 'STATE', 'a'.repeat(65), '"><script>']) {
    assert.equal(authErrorLocation(bad), '/entrar')
  }
})

test('erro de state expirado ou reutilizado pede nova tentativa', () => {
  for (const code of ['state_mismatch', 'state_not_found', 'state_invalid', 'no_code', 'invalid_code']) {
    assert.match(oauthErrorMessage(code), /expirou ou foi interrompido/)
  }
})

test('consentimento cancelado e conta inexistente têm mensagens próprias', () => {
  assert.match(oauthErrorMessage('access_denied'), /cancelado/)
  assert.match(oauthErrorMessage('signup_disabled'), /Não existe nenhuma conta/)
  assert.match(oauthErrorMessage('account_already_linked_to_different_user'), /já está associada/)
})

test('códigos desconhecidos usam a mensagem genérica', () => {
  assert.match(oauthErrorMessage(''), /Não foi possível concluir/)
  assert.match(oauthErrorMessage('qualquer_coisa'), /Não foi possível concluir/)
})
