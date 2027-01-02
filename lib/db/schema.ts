import { sql } from 'drizzle-orm'
import {
  mysqlTable,
  varchar,
  text,
  datetime,
  boolean,
  int,
  decimal,
  date,
  longtext,
} from 'drizzle-orm/mysql-core'

const userId = (name: string) => varchar(name, { length: 191 })
const status = (name = 'status') => varchar(name, { length: 40 })
const amount = (name: string, precision = 15, scale = 2) => decimal(name, { precision, scale })

// --- Better Auth required tables -------------------------------------------
export const user = mysqlTable('user', {
  id: varchar('id', { length: 191 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 191 }).notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  twoFactorEnabled: boolean('twoFactorEnabled').notNull().default(false),
  image: text('image'),
  createdAt: datetime('createdAt').notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime('updatedAt').notNull().default(sql`CURRENT_TIMESTAMP`),
  sobrenome: varchar('sobrenome', { length: 191 }).notNull().default(''),
  telefone: varchar('telefone', { length: 100 }),
  telefone2: varchar('telefone2', { length: 100 }),
  nif: varchar('nif', { length: 100 }),
  rendimentoMensal: amount('rendimento_mensal'),
  despesasMensais: amount('despesas_mensais'),
  tipo: status('tipo').notNull().default('UTILIZADOR'),
  status: status().notNull().default('PENDENTE'),
  municipio_id: int('municipio_id'),
})

export const session = mysqlTable('session', {
  id: varchar('id', { length: 191 }).primaryKey(),
  expiresAt: datetime('expiresAt').notNull(),
  token: varchar('token', { length: 191 }).notNull().unique(),
  createdAt: datetime('createdAt').notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime('updatedAt').notNull().default(sql`CURRENT_TIMESTAMP`),
  ipAddress: varchar('ipAddress', { length: 255 }),
  userAgent: text('userAgent'),
  userId: userId('userId').notNull(),
})

export const account = mysqlTable('account', {
  id: varchar('id', { length: 191 }).primaryKey(),
  accountId: varchar('accountId', { length: 191 }).notNull(),
  providerId: varchar('providerId', { length: 191 }).notNull(),
  userId: userId('userId').notNull(),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: datetime('accessTokenExpiresAt'),
  refreshTokenExpiresAt: datetime('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: datetime('createdAt').notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime('updatedAt').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const verification = mysqlTable('verification', {
  id: varchar('id', { length: 191 }).primaryKey(),
  identifier: varchar('identifier', { length: 191 }).notNull(),
  value: text('value').notNull(),
  expiresAt: datetime('expiresAt').notNull(),
  createdAt: datetime('createdAt').default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime('updatedAt').default(sql`CURRENT_TIMESTAMP`),
})

// --- Domain tables ----------------------------------------------------------
export const provincias = mysqlTable('provincias', {
  id: int('id').autoincrement().primaryKey(),
  nome: varchar('nome', { length: 191 }).notNull(),
  sigla: varchar('sigla', { length: 40 }),
})

export const municipios = mysqlTable('municipios', {
  id: int('id').autoincrement().primaryKey(),
  nome: varchar('nome', { length: 191 }).notNull(),
  provinciaId: int('provincia_id').notNull(),
})

export const banco = mysqlTable('banco', {
  id: int('id').autoincrement().primaryKey(),
  nome: varchar('nome', { length: 191 }).notNull(),
  sigla: varchar('sigla', { length: 40 }),
  status: status().notNull().default('ATIVO'),
})

export const pedidoContaBancaria = mysqlTable('pedido_conta_bancaria', {
  id: int('id').autoincrement().primaryKey(),
  usuarioId: userId('usuario_id').notNull(),
  bancoId: int('banco_id').notNull(),
  estado: status('estado').notNull().default('PENDENTE'),
  contaId: int('conta_id'),
  criadoEm: datetime('criado_em').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const contaBancaria = mysqlTable('conta_bancaria', {
  id: int('id').autoincrement().primaryKey(),
  usuarioId: userId('usuario_id').notNull(),
  numeroConta: varchar('numero_conta', { length: 191 }).notNull(),
  bancoId: int('banco_id').notNull(),
  iban: varchar('iban', { length: 191 }),
  express: varchar('express', { length: 191 }),
  tipo: status('tipo').notNull().default('CORRENTE'),
  status: status().notNull().default('ATIVA'),
  simulada: boolean('simulada').notNull().default(false),
})

export const pedidoEmprestimo = mysqlTable('pedido_emprestimo', {
  id: int('id').autoincrement().primaryKey(),
  usuarioSolicitanteId: userId('usuario_solicitante_id').notNull(),
  valorSolicitado: amount('valor_solicitado').notNull(),
  finalidade: varchar('finalidade', { length: 191 }).notNull(),
  descricao: text('descricao'),
  taxaJuros: amount('taxa_juros', 7, 3).notNull().default('0'),
  dataSolicitada: date('data_solicitada', { mode: 'string' }).notNull(),
  dataLimite: date('data_limite', { mode: 'string' }),
  quantidadeParcelas: int('quantidade_parcelas').notNull().default(1),
  status: status().notNull().default('PENDENTE'),
  valorArrecadado: amount('valor_arrecadado').notNull().default('0'),
  origem: status('origem').notNull().default('CREDOR'),
  bancoId: int('banco_id'),
  express: varchar('express', { length: 191 }),
  iban: varchar('iban', { length: 191 }),
  bancoNome: varchar('banco_nome', { length: 191 }),
  temParcelas: boolean('tem_parcelas').notNull().default(true),
})

export const condicoesEmprestimo = mysqlTable('condicoes_emprestimo', {
  id: int('id').autoincrement().primaryKey(),
  pedidoEmprestimoId: int('pedido_emprestimo_id').notNull(),
  valorPrincipal: amount('valor_principal').notNull(),
  taxaJuros: amount('taxa_juros', 7, 3).notNull(),
  tipoJuros: status('tipo_juros').notNull().default('SIMPLES'),
  quantidadeParcelas: int('quantidade_parcelas').notNull(),
  periodicidade: status('periodicidade').notNull().default('MENSAL'),
  valorParcela: amount('valor_parcela'),
  dataInicio: date('data_inicio', { mode: 'string' }),
  dataVencimento: date('data_vencimento', { mode: 'string' }),
  multaAtraso: amount('multa_atraso').notNull().default('0'),
  taxaAtraso: amount('taxa_atraso', 7, 3).notNull().default('0'),
  metodoPagamento: status('metodo_pagamento').notNull().default('TRANSFERENCIA'),
})

export const propostaEmprestimo = mysqlTable('proposta_emprestimo', {
  id: int('id').autoincrement().primaryKey(),
  pedidoEmprestimoId: int('pedido_emprestimo_id').notNull(),
  usuarioDadorId: userId('usuario_dador_id').notNull(),
  valorOferecido: amount('valor_oferecido').notNull(),
  taxaJuros: amount('taxa_juros', 7, 3).notNull(),
  quantidadeParcelas: int('quantidade_parcelas').notNull(),
  temParcelas: boolean('tem_parcelas').notNull().default(true),
  dataPrimeiraPrestacao: date('data_primeira_prestacao', { mode: 'string' }),
  dataValidadeFinal: date('data_validade_final', { mode: 'string' }),
  periodicidade: status('periodicidade').notNull().default('MENSAL'),
  status: status().notNull().default('PENDENTE'),
  observacao: text('observacao'),
  dataProposta: datetime('data_proposta').notNull().default(sql`CURRENT_TIMESTAMP`),
  dataExpiracao: datetime('data_expiracao'),
  express: varchar('express', { length: 191 }),
  iban: varchar('iban', { length: 191 }),
  bancoNome: varchar('banco_nome', { length: 191 }),
  metodoPagamento: status('metodo_pagamento').notNull().default('TRANSFERENCIA'),
})

export const contratoEmprestimo = mysqlTable('contrato_emprestimo', {
  id: int('id').autoincrement().primaryKey(),
  numeroContrato: varchar('numero_contrato', { length: 191 }).notNull().unique(),
  pedidoEmprestimoId: int('pedido_emprestimo_id').notNull(),
  usuarioSolicitanteId: userId('usuario_solicitante_id').notNull(),
  usuarioDinhId: userId('usuario_dinh_id').notNull(),
  bancoId: int('banco_id'),
  condicaoEmprestimoId: int('condicao_emprestimo_id'),
  valorEmprestimo: amount('valor_emprestimo').notNull(),
  dataContrato: datetime('data_contrato').notNull().default(sql`CURRENT_TIMESTAMP`),
  dataVencimento: datetime('data_vencimento'),
  status: status().notNull().default('ATIVO'),
  express: varchar('express', { length: 191 }),
  iban: varchar('iban', { length: 191 }),
  bancoNome: varchar('banco_nome', { length: 191 }),
})

export const pedidoReestruturacao = mysqlTable('pedido_reestruturacao', {
  id: int('id').autoincrement().primaryKey(),
  contratoId: int('contrato_id').notNull(),
  usuarioId: userId('usuario_id').notNull(),
  motivo: text('motivo').notNull(),
  estado: status('estado').notNull().default('PENDENTE'),
  criadoEm: datetime('criado_em').notNull().default(sql`CURRENT_TIMESTAMP`),
  resolvidoEm: datetime('resolvido_em'),
  resposta: text('resposta'),
})

export const auditLog = mysqlTable('audit_log', {
  id: int('id').autoincrement().primaryKey(),
  atorId: userId('ator_id').notNull(),
  acao: varchar('acao', { length: 100 }).notNull(),
  entidade: varchar('entidade', { length: 100 }).notNull(),
  entidadeId: varchar('entidade_id', { length: 191 }).notNull(),
  criadoEm: datetime('criado_em').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const participantesEmprestimo = mysqlTable('participantes_emprestimo', {
  id: int('id').autoincrement().primaryKey(),
  contratoEmprestimoId: int('contrato_emprestimo_id').notNull(),
  usuarioCredor: userId('usuario_credor').notNull(),
  valorContribuido: amount('valor_contribuido').notNull(),
  valorReceber: amount('valor_receber').notNull(),
  percentualParticipacao: amount('percentual_participacao', 7, 3).notNull(),
  status: status().notNull().default('ATIVO'),
})

export const parcelasEmprestimo = mysqlTable('parcelas_emprestimo', {
  id: int('id').autoincrement().primaryKey(),
  contratoEmprestimoId: int('contrato_emprestimo_id').notNull(),
  numeroParcelas: int('numero_parcelas').notNull(),
  valorPrincipal: amount('valor_principal').notNull(),
  valorJuros: amount('valor_juros').notNull(),
  valorMulta: amount('valor_multa').notNull().default('0'),
  multaMoraAplicada: boolean('multa_mora_aplicada').notNull().default(false),
  valorPago: amount('valor_pago').notNull().default('0'),
  dataVencimento: datetime('data_vencimento').notNull(),
  status: status().notNull().default('PENDENTE'),
})

export const politicaMora = mysqlTable('politica_mora', {
  contratoId: int('contrato_id').primaryKey(),
  diasTolerancia: int('dias_tolerancia').notNull().default(0),
  percentualMulta: amount('percentual_multa', 7, 3).notNull().default('0'),
  taxaDiariaExtensao: amount('taxa_diaria_extensao', 7, 3).notNull().default('0'),
  extensaoSemanalAcordada: boolean('extensao_semanal_acordada').notNull().default(false),
  referenciaAcordo: varchar('referencia_acordo', { length: 191 }).notNull(),
})

export const pagamento = mysqlTable('pagamento', {
  id: int('id').autoincrement().primaryKey(),
  contratoEmprestimoId: int('contrato_emprestimo_id').notNull(),
  parcelaId: int('parcela_id'),
  usuarioSolicitanteId: userId('usuario_solicitante_id').notNull(),
  usuarioDinheiro: userId('usuario_dinheiro'),
  valor: amount('valor').notNull(),
  metodoPagamento: status('metodo_pagamento').notNull().default('TRANSFERENCIA'),
  referencia: varchar('referencia', { length: 191 }),
  dataPagamento: datetime('data_pagamento').notNull().default(sql`CURRENT_TIMESTAMP`),
  status: status().notNull().default('PENDENTE'),
  express: varchar('express', { length: 191 }),
  iban: varchar('iban', { length: 191 }),
  bancoNome: varchar('banco_nome', { length: 191 }),
  taxaPlataforma: amount('taxa_plataforma').notNull().default('0'),
})

export const pedidoExtensaoPagamento = mysqlTable('pedido_extensao_pagamento', {
  id: int('id').autoincrement().primaryKey(),
  contratoId: int('contrato_id').notNull(),
  parcelaId: int('parcela_id').notNull(),
  devedorId: userId('devedor_id').notNull(),
  credorId: userId('credor_id').notNull(),
  dataSolicitada: date('data_solicitada', { mode: 'string' }).notNull(),
  motivo: text('motivo').notNull(),
  valorEncargo: amount('valor_encargo').notNull().default('0'),
  valorTotal: amount('valor_total').notNull().default('0'),
  valorProposto: amount('valor_proposto'),
  saldoBase: amount('saldo_base'),
  dataProposta: date('data_proposta', { mode: 'string' }),
  proponente: status('proponente'),
  historicoNegociacao: text('historico_negociacao'),
  estado: status('estado').notNull().default('PENDENTE'),
  resposta: text('resposta'),
  criadoEm: datetime('criado_em').notNull().default(sql`CURRENT_TIMESTAMP`),
  resolvidoEm: datetime('resolvido_em'),
})

export const receitaPlataforma = mysqlTable('receita_plataforma', {
  id: int('id').autoincrement().primaryKey(),
  pagamentoId: int('pagamento_id').notNull(),
  contratoId: int('contrato_id').notNull(),
  percentual: amount('percentual', 7, 3).notNull(),
  valorBruto: amount('valor_bruto').notNull(),
  valorComissao: amount('valor_comissao').notNull(),
  valorCredores: amount('valor_credores').notNull(),
  criadoEm: datetime('criado_em').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const distribuicaoPagamento = mysqlTable('distribuicao_pagamento', {
  id: int('id').autoincrement().primaryKey(),
  pagamentoId: int('pagamento_id').notNull(),
  participanteEmprestimoId: int('participante_emprestimo_id').notNull(),
  valorDistribuido: amount('valor_distribuido').notNull(),
  dataDistribuicao: date('data_distribuicao', { mode: 'string' }).notNull(),
  status: status().notNull().default('PENDENTE'),
})

export const atrasoEmprestimo = mysqlTable('atraso_emprestimo', {
  id: int('id').autoincrement().primaryKey(),
  contratoEmprestimoId: int('contrato_emprestimo_id').notNull(),
  parcelaId: int('parcela_id').notNull(),
  dataInicioAtraso: date('data_inicio_atraso', { mode: 'string' }).notNull(),
  diasAtraso: int('dias_atraso').notNull(),
  valorAtraso: amount('valor_atraso').notNull(),
  multa: amount('multa').notNull().default('0'),
  status: status().notNull().default('ABERTO'),
})

export const penalizacao = mysqlTable('penalizacao', {
  id: int('id').autoincrement().primaryKey(),
  usuarioId: userId('usuario_id').notNull(),
  motivo: text('motivo').notNull(),
  dataInicio: date('data_inicio', { mode: 'string' }).notNull(),
  dataFim: date('data_fim', { mode: 'string' }),
  tipo: status('tipo').notNull(),
  status: status().notNull().default('ATIVA'),
})

export const documento = mysqlTable('documento', {
  id: int('id').autoincrement().primaryKey(),
  usuarioId: userId('usuario_id').notNull(),
  tipoDocumento: status('tipo_documento').notNull(),
  numeroDocumento: varchar('numero_documento', { length: 191 }).notNull(),
  dataEmissao: date('data_emissao', { mode: 'string' }),
  dataValidacao: date('data_validacao', { mode: 'string' }),
  imageFront: longtext('image_front'),
  imageTras: longtext('image_tras'),
  numeroLido: varchar('numero_lido', { length: 191 }),
  numeroConfere: status('numero_confere').notNull().default('PENDENTE'),
  status: status().notNull().default('PENDENTE'),
})

export const comprovativoRendimento = mysqlTable('comprovativo_rendimento', {
  id: int('id').autoincrement().primaryKey(),
  usuarioId: userId('usuario_id').notNull(),
  pedidoId: int('pedido_id'),
  tipo: status('tipo').notNull(),
  numero: varchar('numero', { length: 191 }),
  arquivo: longtext('arquivo').notNull(),
  status: status().notNull().default('PENDENTE'),
  criadoEm: datetime('criado_em').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const notificacoes = mysqlTable('notificacoes', {
  id: int('id').autoincrement().primaryKey(),
  usuarioId: userId('usuario_id').notNull(),
  titulo: varchar('titulo', { length: 191 }).notNull(),
  mensagem: text('mensagem').notNull(),
  lida: boolean('lida').notNull().default(false),
  idAtraso: int('id_atraso'),
  idPrejuizo: int('id_prejuizo'),
  idParcela: int('id_parcela'),
  dataCriacao: datetime('data_criacao').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const bancoEmprestimo = mysqlTable('banco_emprestimo', {
  id: int('id').autoincrement().primaryKey(),
  bancoId: int('banco_id').notNull(),
  pedidoEmprestimoId: int('pedido_emprestimo_id').notNull(),
  valorOferecido: amount('valor_oferecido').notNull(),
  taxaJuros: amount('taxa_juros', 7, 3).notNull(),
  quantidadeParcelas: int('quantidade_parcelas').notNull(),
  dataProposta: datetime('data_proposta').notNull().default(sql`CURRENT_TIMESTAMP`),
  status: status().notNull().default('PENDENTE'),
  usuarioId: userId('usuario_id'),
  finalidade: varchar('finalidade', { length: 191 }),
  descricao: text('descricao'),
  express: varchar('express', { length: 191 }),
  iban: varchar('iban', { length: 191 }),
  bancoNome: varchar('banco_nome', { length: 191 }),
})

export const transferencia = mysqlTable('transferencia', {
  id: int('id').autoincrement().primaryKey(),
  pagamentoId: int('pagamento_id'),
  contratoId: int('contrato_id'),
  usuarioOrigem: userId('usuario_origem'),
  usuarioDestino: userId('usuario_destino'),
  ibanDestino: varchar('iban_destino', { length: 191 }).notNull(),
  expressDestino: varchar('express_destino', { length: 191 }),
  bancoDestino: varchar('banco_destino', { length: 191 }),
  valor: amount('valor').notNull(),
  status: status().notNull().default('CONFIRMADA'),
  criadoEm: datetime('criado_em').notNull().default(sql`CURRENT_TIMESTAMP`),
})
