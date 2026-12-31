'use server'

import { z } from 'zod'
import { and, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { auditLog, banco, comprovativoRendimento, contaBancaria, contratoEmprestimo, parcelasEmprestimo, pedidoEmprestimo, pedidoReestruturacao, propostaEmprestimo, user } from '@/lib/db/schema'
import { hasActiveLoanPenalty } from '@/lib/loan-eligibility'
import { incomeFileSchema } from '@/lib/income-document'
import { encryptKycImage } from '@/lib/kyc-crypto'
import { requireUser, requireDevedor } from '@/lib/session'
import { ok, fail, firstIssue, notify, notifyAdmins, today } from '@/lib/action-utils'
import { createContractFromProposal, LoanStateConflict } from '@/lib/loan-contract'
import { registerInstallmentPayment } from '@/lib/loan-payment'
import { ibanFromAngolanNba } from '@/lib/angolan-iban'
import type { ActionResult } from '@/components/action-button'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const idSchema = z.object({ id: z.coerce.number().int().positive() })

const reestruturaSchema = z.object({
  contratoId: z.coerce.number().int().positive(),
  motivo: z.string().trim().min(20, 'Explique a dificuldade em pelo menos 20 caracteres.').max(1000),
})

export async function requestRestructuring(input: z.infer<typeof reestruturaSchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = reestruturaSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const { contratoId, motivo } = parsed.data

  const [contract] = await db.select().from(contratoEmprestimo).where(
    and(eq(contratoEmprestimo.id, contratoId), eq(contratoEmprestimo.usuarioSolicitanteId, me.id)),
  )
  if (!contract) return fail('Contrato não encontrado.')
  if (contract.status !== 'ATIVO' && contract.status !== 'EM_ATRASO' && contract.status !== 'EM_INCUMPRIMENTO') {
    return fail('Só é possível pedir reestruturação de contratos activos ou em atraso.')
  }

  const [pending] = await db.select({ id: pedidoReestruturacao.id }).from(pedidoReestruturacao).where(
    and(eq(pedidoReestruturacao.contratoId, contratoId), sql`${pedidoReestruturacao.estado} in ('PENDENTE', 'AGUARDA_DEVEDOR', 'EM_NEGOCIACAO')`),
  )
  if (pending) return fail('Já existe um pedido de reestruturação pendente para este contrato.')

  await db.transaction(async (tx) => {
    await tx.insert(pedidoReestruturacao).values({ contratoId, usuarioId: me.id, motivo, estado: 'PENDENTE' })
    await tx.update(contratoEmprestimo).set({ status: 'EM_RENEGOCIACAO' }).where(eq(contratoEmprestimo.id, contratoId))
    await tx.insert(auditLog).values({
      atorId: me.id, acao: 'REESTRUTURACAO_SOLICITADA', entidade: 'contrato', entidadeId: String(contratoId),
    })
    await notify(tx, contract.usuarioDinhId, 'Pedido de reestruturação recebido', `O devedor solicitou a revisão do contrato ${contract.numeroContrato}. Analise o pedido no painel.`)
    await notifyAdmins(tx, 'Pedido de reestruturação', `Foi submetido um pedido para o contrato ${contract.numeroContrato}.`)
  })
  return ok('Pedido enviado. O credor irá analisar e responder através do sistema.')
}

const decisionSchema = z.object({
  id: z.coerce.number().int().positive(),
  decisao: z.enum(['ACEITE', 'PEDIR_INFO', 'RECUSADA', 'CONCLUIDA']),
  resposta: z.string().trim().min(5).max(1000),
})

export async function decideRestructuring(input: z.infer<typeof decisionSchema>): Promise<ActionResult> {
  const parsed = decisionSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const actor = await requireUser()
  if (actor.tipo !== 'ADMIN' && actor.tipo !== 'CREDOR') return fail('Sem permissão para analisar pedidos.')
  const [request] = await db.select().from(pedidoReestruturacao).where(eq(pedidoReestruturacao.id, parsed.data.id))
  if (!request || (request.estado !== 'PENDENTE' && !(request.estado === 'EM_NEGOCIACAO' && parsed.data.decisao === 'CONCLUIDA'))) return fail('Pedido não encontrado ou já analisado.')
  const [contract] = await db.select().from(contratoEmprestimo).where(eq(contratoEmprestimo.id, request.contratoId))
  if (!contract) return fail('Contrato não encontrado.')
  if (actor.tipo !== 'ADMIN' && contract.usuarioDinhId !== actor.id) return fail('Sem permissão para analisar este pedido.')
  const estado = parsed.data.decisao === 'ACEITE' ? 'EM_NEGOCIACAO' : parsed.data.decisao === 'PEDIR_INFO' ? 'AGUARDA_DEVEDOR' : parsed.data.decisao === 'CONCLUIDA' ? 'CONCLUIDA' : 'RECUSADA'
  const transcript = [request.resposta, `${actor.name} ${actor.sobrenome}: ${parsed.data.resposta}`].filter(Boolean).join('\n\n')
  await db.transaction(async (tx) => {
    await tx.update(pedidoReestruturacao).set({ estado, resposta: transcript, resolvidoEm: estado === 'RECUSADA' ? new Date() : null }).where(eq(pedidoReestruturacao.id, request.id))
    await tx.insert(auditLog).values({ atorId: actor.id, acao: `REESTRUTURACAO_${estado}`, entidade: 'pedido_reestruturacao', entidadeId: String(request.id) })
    if (estado === 'RECUSADA' || estado === 'CONCLUIDA') {
      const [late] = await tx.select({ id: parcelasEmprestimo.id }).from(parcelasEmprestimo).where(and(eq(parcelasEmprestimo.contratoEmprestimoId, contract.id), eq(parcelasEmprestimo.status, 'VENCIDA')))
      await tx.update(contratoEmprestimo).set({ status: late ? 'EM_ATRASO' : 'ATIVO' }).where(eq(contratoEmprestimo.id, contract.id))
    }
    await notify(tx, request.usuarioId, estado === 'EM_NEGOCIACAO' ? 'Negociação iniciada' : estado === 'AGUARDA_DEVEDOR' ? 'Credor pediu informação' : estado === 'CONCLUIDA' ? 'Negociação encerrada' : 'Pedido de reestruturação recusado', parsed.data.resposta)
  })
  return ok(estado === 'EM_NEGOCIACAO' ? 'Negociação iniciada. Contacte o devedor; o plano actual mantém-se até haver acordo formal.' : estado === 'AGUARDA_DEVEDOR' ? 'Pedido de informação enviado ao devedor.' : estado === 'CONCLUIDA' ? 'Negociação encerrada; estado do contrato actualizado.' : 'Pedido recusado e resposta enviada ao devedor.')
}

const restructuringReplySchema = z.object({ id: z.coerce.number().int().positive(), mensagem: z.string().trim().min(10).max(1000) })
export async function replyRestructuring(input: z.infer<typeof restructuringReplySchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = restructuringReplySchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [request] = await db.select().from(pedidoReestruturacao).where(and(
    eq(pedidoReestruturacao.id, parsed.data.id), eq(pedidoReestruturacao.usuarioId, me.id), eq(pedidoReestruturacao.estado, 'AGUARDA_DEVEDOR'),
  ))
  if (!request) return fail('Este pedido não está a aguardar a sua resposta.')
  const [contract] = await db.select().from(contratoEmprestimo).where(eq(contratoEmprestimo.id, request.contratoId))
  if (!contract) return fail('Contrato não encontrado.')
  const transcript = [request.resposta, `Devedor: ${parsed.data.mensagem}`].filter(Boolean).join('\n\n')
  await db.transaction(async (tx) => {
    await tx.update(pedidoReestruturacao).set({ estado: 'PENDENTE', resposta: transcript }).where(eq(pedidoReestruturacao.id, request.id))
    await tx.insert(auditLog).values({ atorId: me.id, acao: 'REESTRUTURACAO_RESPOSTA_DEVEDOR', entidade: 'pedido_reestruturacao', entidadeId: String(request.id) })
    await notify(tx, contract.usuarioDinhId, 'Resposta sobre renegociação', `O devedor respondeu ao pedido de informação no contrato ${contract.numeroContrato}.`)
  })
  return ok('Resposta enviada ao credor.')
}

const createSchema = z.object({
  ultimoSalario: incomeFileSchema.optional(),
  valorSolicitado: z.coerce
    .number({ error: 'Indique um montante válido.' })
    .finite('Montante inválido.')
    .min(1000, 'O montante mínimo é de 1.000 Kz.')
    .max(1_000_000_000, 'O montante máximo é de 1.000.000.000 Kz.'),
  finalidade: z.string().trim().min(3, 'Indique a finalidade do empréstimo.').max(120, 'A finalidade é demasiado longa.'),
  descricao: z.string().trim().max(500, 'A descrição é demasiado longa.').optional().default(''),
  quantidadeParcelas: z.coerce
    .number({ error: 'Indique o número de prestações.' })
    .int('Número de prestações inválido.')
    .min(1, 'Mínimo de 1 prestação.')
    .max(3, 'Máximo de 3 prestações.'),
  temParcelas: z.preprocess((value) => value === true || value === 1 || value === 'true' || value === '1', z.boolean()).default(true),
  dataLimite: z.string().trim().optional().default(''),
})

export async function createLoanRequest(input: z.infer<typeof createSchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  if (await hasActiveLoanPenalty(me.id)) return fail('A conta está suspensa ou possui uma penalização em vigor. Não pode solicitar empréstimos neste momento.')
  const parsed = createSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const d = parsed.data
  if (d.valorSolicitado > 100_000 && !d.ultimoSalario) return fail('Anexe o último salário para pedidos acima de 100.000 Kz.')

  const [openRequests] = await db.select({ total: sql<number>`count(*) + 0` }).from(pedidoEmprestimo).where(
    and(eq(pedidoEmprestimo.usuarioSolicitanteId, me.id), sql`${pedidoEmprestimo.status} in ('PENDENTE', 'EM_ANALISE')`),
  )
  if (Number(openRequests?.total ?? 0) >= 3) return fail('Já tem 3 pedidos em análise. Aguarde uma resposta antes de submeter outro.')

  let dataLimite: string | null = null
  if (d.dataLimite) {
    const date = new Date(`${d.dataLimite}T00:00:00.000Z`)
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== d.dataLimite) return fail('Data-limite inválida.')
    if (!DATE_RE.test(d.dataLimite)) return fail('Data-limite inválida.')
    if (d.dataLimite < today()) return fail('A data-limite não pode estar no passado.')
    dataLimite = d.dataLimite
  }

  let salaryFile: string | null = null
  if (d.valorSolicitado > 100_000 && d.ultimoSalario) {
    try {
      salaryFile = encryptKycImage(new Uint8Array(await d.ultimoSalario.arrayBuffer()), d.ultimoSalario.type)
    } catch {
      return fail('Não foi possível guardar o comprovativo do salário.')
    }
  }
  const row = await db.transaction(async (tx) => {
    const [account] = await tx.select({ status: user.status }).from(user).where(eq(user.id, me.id)).for('update')
    if (!account || await hasActiveLoanPenalty(me.id, tx)) return null
    const [created] = await tx.insert(pedidoEmprestimo).values({
      usuarioSolicitanteId: me.id,
      valorSolicitado: String(d.valorSolicitado),
      finalidade: d.finalidade,
      descricao: d.descricao || null,
      taxaJuros: '0',
      dataSolicitada: today(),
      dataLimite,
      quantidadeParcelas: d.temParcelas ? d.quantidadeParcelas : 1,
      temParcelas: d.temParcelas,
      status: 'PENDENTE',
    }).$returningId()
    if (salaryFile) {
      await tx.insert(comprovativoRendimento).values({
        usuarioId: me.id, pedidoId: created.id, tipo: 'ULTIMO_SALARIO', arquivo: salaryFile,
      })
    }
    return created
  })
  if (!row) return fail('A conta está suspensa ou possui uma penalização em vigor. Não pode solicitar empréstimos neste momento.')

  const admins = await db.select({ id: user.id }).from(user).where(eq(user.tipo, 'ADMIN'))
  for (const a of admins) {
    await notify(
      db,
      a.id,
      'Novo pedido de empréstimo',
      `${me.name} ${me.sobrenome} submeteu o pedido ${row.id} no valor de ${d.valorSolicitado.toLocaleString('pt-PT')} Kz.`,
    )
  }
  const credores = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.tipo, 'CREDOR'), eq(user.status, 'ATIVO')))
  for (const credor of credores) {
    await notify(
      db,
      credor.id,
      'Novo pedido de empréstimo',
      `${me.name} ${me.sobrenome} publicou o pedido ${row.id} para ${d.finalidade}, no valor de ${d.valorSolicitado.toLocaleString('pt-PT')} Kz.`,
    )
  }

  return ok(`Pedido ${row.id} submetido. Aguarde propostas de credores.`)
}

export async function cancelOwnLoanRequest(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  const [pedido] = await db
    .select()
    .from(pedidoEmprestimo)
    .where(and(eq(pedidoEmprestimo.id, parsed.data.id), eq(pedidoEmprestimo.usuarioSolicitanteId, me.id)))
  if (!pedido) return fail('Pedido não encontrado.')
  if (pedido.status !== 'PENDENTE' && pedido.status !== 'EM_ANALISE') {
    return fail('Apenas pedidos em aberto podem ser cancelados.')
  }

  const pendentes = await db
    .select({ id: propostaEmprestimo.id, dador: propostaEmprestimo.usuarioDadorId })
    .from(propostaEmprestimo)
    .where(and(eq(propostaEmprestimo.pedidoEmprestimoId, pedido.id), eq(propostaEmprestimo.status, 'PENDENTE')))

  await db.transaction(async (tx) => {
    await tx.update(pedidoEmprestimo).set({ status: 'CANCELADO' }).where(eq(pedidoEmprestimo.id, pedido.id))
    for (const p of pendentes) {
      await tx.update(propostaEmprestimo).set({ status: 'RECUSADA' }).where(eq(propostaEmprestimo.id, p.id))
      await notify(
        tx,
        p.dador,
        'Pedido cancelado',
        `O pedido ${pedido.id} para o qual apresentou proposta foi cancelado pelo requerente.`,
      )
    }
  })

  return ok('Pedido cancelado.')
}

const responseSchema = z.object({
  id: z.coerce.number().int().positive(),
  decision: z.enum(['ACEITE', 'RECUSADA']),
})

export async function respondToOwnProposal(input: z.infer<typeof responseSchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = responseSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  const [prop] = await db.select().from(propostaEmprestimo).where(eq(propostaEmprestimo.id, parsed.data.id))
  if (!prop) return fail('Proposta não encontrada.')

  const [pedido] = await db.select().from(pedidoEmprestimo).where(eq(pedidoEmprestimo.id, prop.pedidoEmprestimoId))
  if (!pedido || pedido.usuarioSolicitanteId !== me.id) return fail('Proposta não encontrada.')
  if (prop.status !== 'PENDENTE') return fail('Esta proposta já não está pendente.')

  if (parsed.data.decision === 'RECUSADA') {
    await db.transaction(async (tx) => {
      await tx.update(propostaEmprestimo).set({ status: 'RECUSADA' }).where(eq(propostaEmprestimo.id, prop.id))
      await notify(
        tx,
        prop.usuarioDadorId,
        'Proposta recusada',
        `A sua proposta para o pedido n.º ${pedido.id} foi recusada pelo requerente.`,
      )
    })
    return ok('Proposta recusada.')
  }

  if (pedido.status !== 'PENDENTE') {
    return fail('O pedido já não admite novas propostas.')
  }

  const contract = await createContractFromProposal(prop, pedido).catch((error: unknown) => {
    if (error instanceof LoanStateConflict) return null
    throw error
  })
  if (!contract) return fail('O pedido e a proposta devem estar pendentes e o devedor deve estar elegível.')
  const { numeroContrato, valorParcela, n } = contract
  return ok(
    `Contrato ${numeroContrato} criado com ${n} ${n === 1 ? 'parcela' : 'parcelas'} de ${valorParcela.toLocaleString('pt-PT')} Kz.`,
  )
}

const paySchema = z.object({
  contratoId: z.coerce.number().int().positive(),
  parcelaId: z.coerce.number().int().positive(),
  valor: z.coerce.number().positive('O valor do pagamento deve ser superior a zero.'),
  metodo: z.enum(['INTERNO', 'TRANSFERENCIA', 'MULTICAIXA', 'EXPRESS', 'DINHEIRO', 'CHEQUE']),
  iban: z.string().trim().max(40).optional().default(''),
  express: z.string().trim().max(40).optional().default(''),
  referencia: z.string().trim().max(60).optional().default(''),
})

const ibanLookupSchema = z.object({
  contratoId: z.coerce.number().int().positive(),
  iban: z.string().trim().min(10).max(40),
})

// Internal accounts are identified by their registered reference. This lookup
// does not represent verification by a bank.
export async function lookupInternalCreditorIban(input: z.infer<typeof ibanLookupSchema>) {
  const me = await requireDevedor()
  const parsed = ibanLookupSchema.safeParse(input)
  if (!parsed.success) return { ok: false as const, error: firstIssue(parsed.error) }
  const normalized = parsed.data.iban.replace(/\s/g, '').toUpperCase()
  try {
  const [account] = await db.select({ titular: user.name, sobrenome: user.sobrenome, banco: banco.nome })
    .from(contaBancaria)
    .innerJoin(user, eq(user.id, contaBancaria.usuarioId))
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.usuarioDinhId, contaBancaria.usuarioId))
    .innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
    .where(and(eq(contratoEmprestimo.id, parsed.data.contratoId), eq(contratoEmprestimo.usuarioSolicitanteId, me.id),
      sql`upper(replace(${contaBancaria.iban}, ' ', '')) = ${normalized}`,
      sql`${contaBancaria.status} in ('ATIVA', 'SIMULADA')`)).limit(1)
  if (!account) return { ok: false as const, error: 'Esta referência não pertence a uma conta interna disponível do credor deste contrato.' }
  return { ok: true as const, titular: `${account.titular} ${account.sobrenome}`.trim(), banco: account.banco }
  } catch (error) {
    const failure = error as { code?: string; cause?: { code?: string } }
    const code = failure.cause?.code ?? failure.code ?? 'UNKNOWN'
    console.error('[pagamento interno] Consulta da conta falhou:', code)
    return { ok: false as const, error: `Não foi possível consultar a conta interna. Código: ${code}. Tente novamente ou contacte o administrador.` }
  }
}

export async function lookupCreditorIban(input: z.infer<typeof ibanLookupSchema>) {
  const me = await requireDevedor()
  const parsed = ibanLookupSchema.safeParse(input)
  if (!parsed.success) return { ok: false as const, error: firstIssue(parsed.error) }

  const [contract] = await db
    .select({ creditorId: contratoEmprestimo.usuarioDinhId })
    .from(contratoEmprestimo)
    .where(and(eq(contratoEmprestimo.id, parsed.data.contratoId), eq(contratoEmprestimo.usuarioSolicitanteId, me.id)))
  if (!contract) return { ok: false as const, error: 'Contrato não encontrado.' }

  const normalizedIban = parsed.data.iban.replace(/\s/g, '').toUpperCase()
  if (!/^AO\d{23}$/.test(normalizedIban)) return { ok: false as const, error: 'Indique um IBAN angolano com 25 caracteres.' }
  if (ibanFromAngolanNba(normalizedIban.slice(4)) !== normalizedIban) {
    return { ok: false as const, error: 'Os dígitos de controlo do IBAN não correspondem.' }
  }
  const [account] = await db
    .select({ titular: user.name, sobrenome: user.sobrenome, banco: banco.nome, simulada: contaBancaria.simulada })
    .from(contaBancaria)
    .innerJoin(user, eq(user.id, contaBancaria.usuarioId))
    .innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
    .where(
      and(
        eq(contaBancaria.usuarioId, contract.creditorId),
        sql`upper(replace(${contaBancaria.iban}, ' ', '')) = ${normalizedIban}`,
        eq(contaBancaria.status, 'ATIVA'),
        eq(banco.status, 'ATIVO'),
      ),
    )
  if (!account) return { ok: false as const, error: 'IBAN não encontrado numa conta ativa deste credor.' }
  if (account.simulada) return { ok: false as const, error: 'Este IBAN pertence a uma conta fictícia antiga. O credor precisa de registar uma conta emitida pelo banco.' }
  return { ok: true as const, titular: `${account.titular} ${account.sobrenome}`.trim(), banco: account.banco }
}

export async function getCreditorExpressAccounts(input: { contratoId: number }) {
  const me = await requireDevedor()
  const parsed = idSchema.safeParse({ id: input.contratoId })
  if (!parsed.success) return { ok: false as const, error: firstIssue(parsed.error) }
  const [contract] = await db
    .select({ creditorId: contratoEmprestimo.usuarioDinhId })
    .from(contratoEmprestimo)
    .where(and(eq(contratoEmprestimo.id, parsed.data.id), eq(contratoEmprestimo.usuarioSolicitanteId, me.id)))
  if (!contract) return { ok: false as const, error: 'Contrato não encontrado.' }

  const accounts = await db
    .select({ id: contaBancaria.id, express: contaBancaria.express, banco: banco.nome })
    .from(contaBancaria)
    .innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
    .where(and(eq(contaBancaria.usuarioId, contract.creditorId), eq(contaBancaria.status, 'ATIVA'), eq(contaBancaria.simulada, false), eq(banco.status, 'ATIVO')))
  return { ok: true as const, accounts: accounts.filter((account) => Boolean(account.express)) }
}

export async function getCreditorPaymentDestinations(input: { contratoId: number }) {
  const me = await requireDevedor()
  const parsed = idSchema.safeParse({ id: input.contratoId })
  if (!parsed.success) return { ok: false as const, error: firstIssue(parsed.error) }
  const [contract] = await db
    .select({ creditorId: contratoEmprestimo.usuarioDinhId })
    .from(contratoEmprestimo)
    .where(and(eq(contratoEmprestimo.id, parsed.data.id), eq(contratoEmprestimo.usuarioSolicitanteId, me.id)))
  if (!contract) return { ok: false as const, error: 'Contrato não encontrado.' }

  const accounts = await db
    .select({ id: contaBancaria.id, banco: banco.nome, numeroConta: contaBancaria.numeroConta, iban: contaBancaria.iban, express: contaBancaria.express })
    .from(contaBancaria)
    .innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
    .where(and(eq(contaBancaria.usuarioId, contract.creditorId), eq(contaBancaria.status, 'ATIVA'), eq(contaBancaria.simulada, false), eq(banco.status, 'ATIVO')))
  return { ok: true as const, accounts }
}

export async function payOwnInstallment(input: z.infer<typeof paySchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = paySchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const data = parsed.data
  if ((data.metodo === 'TRANSFERENCIA' || data.metodo === 'EXPRESS') && data.referencia.length < 4) {
    return fail('Indique a referência do pagamento efetuado no banco ou Multicaixa Express.')
  }

  const [contrato] = await db
    .select()
    .from(contratoEmprestimo)
    .where(and(eq(contratoEmprestimo.id, data.contratoId), eq(contratoEmprestimo.usuarioSolicitanteId, me.id)))
  if (!contrato) return fail('Contrato não encontrado.')

  let iban = ''
  let bancoNome = ''
  if (data.metodo === 'INTERNO') {
    iban = data.iban.replace(/\s/g, '').toUpperCase()
    const lookup = await lookupInternalCreditorIban({ contratoId: contrato.id, iban })
    if (!lookup.ok) return fail(lookup.error)
    bancoNome = lookup.banco
  }
  if (data.metodo === 'TRANSFERENCIA') {
    iban = data.iban.replace(/\s/g, '').toUpperCase()
    if (!iban) return fail('Indique o IBAN do credor para confirmar a transferência.')
    const lookup = await lookupCreditorIban({ contratoId: contrato.id, iban })
    if (!lookup.ok) return fail(lookup.error)
    bancoNome = lookup.banco
  }
  const numeroExpress = data.express.replace(/[^+\d]/g, '')
  if (data.metodo === 'EXPRESS') {
    const [recipientAccount] = await db
      .select({ express: contaBancaria.express })
      .from(contaBancaria)
      .innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
      .where(and(eq(contaBancaria.usuarioId, contrato.usuarioDinhId), eq(contaBancaria.express, numeroExpress), eq(contaBancaria.status, 'ATIVA'), eq(contaBancaria.simulada, false), eq(banco.status, 'ATIVO')))
    if (!recipientAccount) return fail('Selecione um número Express ativo registado pelo credor deste contrato.')
  }

  try {
    return await registerInstallmentPayment({
      contrato,
      parcelaId: data.parcelaId,
      valor: data.valor,
      metodo: data.metodo,
      iban: iban || null,
      bancoNome: bancoNome || null,
      express: data.metodo === 'EXPRESS' ? numeroExpress : null,
      referencia: data.referencia || `DEV-${Date.now()}`,
    })
  } catch (error) {
    const failure = error as { code?: string; cause?: { code?: string } }
    const code = failure.cause?.code ?? failure.code ?? 'UNKNOWN'
    console.error('[devedor] Falha ao registar pagamento:', code)
    return fail(`Não foi possível registar o pagamento. Código: ${code}.`)
  }
}
