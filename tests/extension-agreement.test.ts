import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allocateAgreedBalance } from '../lib/extension-agreement'

test('mantém o saldo quando o acordo não altera o valor', () => {
  assert.deepEqual(allocateAgreedBalance({ principal: 1000, juros: 100, multa: 20, pago: 200, saldoAcordado: 920 }),
    { valorPrincipal: '1000.00', valorMulta: '20.00', valorJuros: '100.00' })
})

test('usa apenas o saldo acordado e conserva os pagamentos anteriores', () => {
  const result = allocateAgreedBalance({ principal: 1000, juros: 100, multa: 20, pago: 200, saldoAcordado: 850 })
  assert.equal(Number(result.valorPrincipal) + Number(result.valorJuros) + Number(result.valorMulta) - 200, 850)
})

test('permite uma redução acordada do capital', () => {
  assert.deepEqual(allocateAgreedBalance({ principal: 1000, juros: 100, multa: 20, pago: 200, saldoAcordado: 700 }),
    { valorPrincipal: '900.00', valorMulta: '0.00', valorJuros: '0.00' })
})

test('respeita os cêntimos do valor acordado', () => {
  const result = allocateAgreedBalance({ principal: 1000, juros: 100, multa: 0, pago: 12.34, saldoAcordado: 1100.25 })
  assert.equal(result.valorJuros, '112.59')
})
