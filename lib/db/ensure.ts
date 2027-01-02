import { pool } from '@/lib/db'

let pending: Promise<void> | null = null
let paymentMethodPending: Promise<void> | null = null

export function ensurePaymentMethodColumn() {
  if (!paymentMethodPending) {
    paymentMethodPending = (async () => {
      const [columns] = (await pool.query(
        `select data_type, character_maximum_length from information_schema.columns
         where table_schema = database() and table_name = 'pagamento' and column_name = 'metodo_pagamento'`,
      )) as [Array<{ DATA_TYPE?: string; data_type?: string; CHARACTER_MAXIMUM_LENGTH?: number; character_maximum_length?: number }>, unknown]
      const column = columns[0]
      const type = column?.DATA_TYPE ?? column?.data_type
      const length = Number(column?.CHARACTER_MAXIMUM_LENGTH ?? column?.character_maximum_length ?? 0)
      if (!column) {
        await pool.query("alter table pagamento add column metodo_pagamento varchar(40) not null default 'TRANSFERENCIA'")
      } else if (type !== 'varchar' || length < 40) {
        await pool.query("alter table pagamento modify column metodo_pagamento varchar(40) not null default 'TRANSFERENCIA'")
      }
    })().catch((error) => { paymentMethodPending = null; throw error })
  }
  return paymentMethodPending
}

const ADD_COLUMNS = [
  ['documento', 'numero_lido', 'varchar(191)'],
  ['documento', 'numero_confere', "varchar(40) not null default 'PENDENTE'"],
  ['user', 'telefone2', 'varchar(100)'],
  ['user', 'twoFactorEnabled', 'boolean not null default false'],
  ['user', 'rendimento_mensal', 'decimal(15,2) null'],
  ['user', 'despesas_mensais', 'decimal(15,2) null'],
  ['notificacoes', 'id_parcela', 'int'],
  ['parcelas_emprestimo', 'multa_mora_aplicada', 'boolean not null default false'],
  ['conta_bancaria', 'express', 'varchar(191)'],
  ['conta_bancaria', 'simulada', 'boolean not null default false'],
  ['pedido_emprestimo', 'valor_arrecadado', "decimal(15,2) not null default 0"],
  ['pedido_emprestimo', 'origem', "varchar(40) not null default 'CREDOR'"],
  ['pedido_emprestimo', 'banco_id', 'int'],
  ['pedido_emprestimo', 'express', 'varchar(191)'],
  ['pedido_emprestimo', 'iban', 'varchar(191)'],
  ['pedido_emprestimo', 'banco_nome', 'varchar(191)'],
  ['pedido_emprestimo', 'tem_parcelas', 'boolean not null default true'],
  ['proposta_emprestimo', 'tem_parcelas', 'boolean not null default true'],
  ['proposta_emprestimo', 'express', 'varchar(191)'],
  ['proposta_emprestimo', 'iban', 'varchar(191)'],
  ['proposta_emprestimo', 'banco_nome', 'varchar(191)'],
  ['proposta_emprestimo', 'metodo_pagamento', "varchar(40) not null default 'TRANSFERENCIA'"],
  ['contrato_emprestimo', 'express', 'varchar(191)'],
  ['contrato_emprestimo', 'iban', 'varchar(191)'],
  ['contrato_emprestimo', 'banco_nome', 'varchar(191)'],
  ['pagamento', 'express', 'varchar(191)'],
  ['pagamento', 'iban', 'varchar(191)'],
  ['pagamento', 'banco_nome', 'varchar(191)'],
  ['pagamento', 'taxa_plataforma', "decimal(15,2) not null default 0"],
  ['banco_emprestimo', 'usuario_id', 'varchar(191)'],
  ['banco_emprestimo', 'finalidade', 'varchar(191)'],
  ['banco_emprestimo', 'descricao', 'text'],
  ['banco_emprestimo', 'express', 'varchar(191)'],
  ['banco_emprestimo', 'iban', 'varchar(191)'],
  ['banco_emprestimo', 'banco_nome', 'varchar(191)'],
] as const

// Correções de esquema em tabelas legadas (idempotentes).
const FIX_COLUMNS = [
  'alter table `documento` modify column `usuario_id` varchar(191) not null',
  "alter table `documento` modify column `status` enum('PENDENTE','VALIDADO','REJEITADO','EXPIRADO') not null default 'PENDENTE'",
  'alter table `documento` modify column `numero_documento` varchar(191) not null',
  'alter table `documento` modify column `image_front` longtext null',
  'alter table `documento` modify column `image_tras` longtext null',
  'alter table `notificacoes` modify column `usuario_id` varchar(191) not null',
  'alter table `pedido_emprestimo` modify column `usuario_solicitante_id` varchar(191) not null',
  'alter table `pedido_emprestimo` modify column `status` varchar(40) not null default \'PENDENTE\'',
  "alter table `contrato_emprestimo` modify column `status` varchar(40) not null default 'ATIVO'",
  "alter table `parcelas_emprestimo` modify column `status` varchar(40) not null default 'PENDENTE'",
  "alter table `pagamento` modify column `status` varchar(40) not null default 'PENDENTE'",
  'alter table `proposta_emprestimo` modify column `usuario_dador_id` varchar(191) not null',
  'alter table `conta_bancaria` modify column `usuario_id` varchar(191) not null',
  'alter table `contrato_emprestimo` modify column `usuario_solicitante_id` varchar(191) not null',
  'alter table `contrato_emprestimo` modify column `usuario_dinh_id` varchar(191) not null',
  'alter table `participantes_emprestimo` modify column `usuario_credor` varchar(191) not null',
  'alter table `pagamento` modify column `usuario_solicitante_id` varchar(191) not null',
  'alter table `pagamento` modify column `usuario_dinheiro` varchar(191) null',
  'alter table `banco_emprestimo` modify column `usuario_id` varchar(191) null',
  'alter table `penalizacao` modify column `usuario_id` varchar(191) not null',
  "alter table `penalizacao` modify column `tipo` varchar(40) not null",
  "alter table `penalizacao` modify column `status` varchar(40) not null default 'ATIVA'",
  'alter table `account` modify column `updatedAt` timestamp(3) not null default CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3)',
  'alter table `session` modify column `updatedAt` timestamp(3) not null default CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3)',
] as const

const FIX_TABLES = [
  ['documento', 'usuario_id'],
  ['notificacoes', 'usuario_id'],
  ['pedido_emprestimo', 'usuario_solicitante_id'],
  ['proposta_emprestimo', 'usuario_dador_id'],
  ['conta_bancaria', 'usuario_id'],
  ['contrato_emprestimo', 'usuario_solicitante_id'],
  ['contrato_emprestimo', 'usuario_dinh_id'],
  ['participantes_emprestimo', 'usuario_credor'],
  ['pagamento', 'usuario_solicitante_id'],
  ['pagamento', 'usuario_dinheiro'],
  ['banco_emprestimo', 'usuario_id'],
  ['penalizacao', 'usuario_id'],
] as const

async function createPaymentDistributionTable() {
  await pool.query(`create table if not exists distribuicao_pagamento (
    id int not null auto_increment primary key,
    pagamento_id int not null,
    participante_emprestimo_id int not null,
    valor_distribuido decimal(15,2) not null,
    data_distribuicao date not null,
    status varchar(40) not null default 'PENDENTE',
    index idx_distribuicao_pagamento (pagamento_id),
    index idx_distribuicao_participante (participante_emprestimo_id)
  )`)
}

export async function ensurePaymentTables() {
  await createPaymentDistributionTable()
  const requiredColumns = [
    ['pagamento_id', 'int null'],
    ['participante_emprestimo_id', 'int null'],
    ['valor_distribuido', 'decimal(15,2) not null default 0'],
    ['data_distribuicao', 'date null'],
    ['status', "varchar(40) not null default 'PENDENTE'"],
  ] as const
  for (const [column, definition] of requiredColumns) {
    const [existing] = await pool.query(
      `select 1 from information_schema.columns where table_schema = database() and table_name = 'distribuicao_pagamento' and column_name = ? limit 1`,
      [column],
    )
    if (Array.isArray(existing) && existing.length > 0) continue
    await pool.query(`alter table distribuicao_pagamento add column \`${column}\` ${definition}`)
  }
  await pool.query("alter table distribuicao_pagamento modify column status varchar(40) not null default 'PENDENTE'")
}

async function initializeSchema() {
  const connection = await pool.getConnection()
  let lockAcquired = false
  try {
    const [lockRows] = (await connection.query('select get_lock(?, 30) as acquired', ['kixikila_schema_init'])) as [
      Array<{ acquired: number | string | null }>,
      unknown,
    ]
    lockAcquired = Number(lockRows[0]?.acquired) === 1
    if (!lockAcquired) throw new Error('Could not acquire schema initialization lock.')

    for (const [table, column] of FIX_TABLES) {
      const [fkRows] = (await connection.query(
        `select constraint_name from information_schema.key_column_usage
         where table_schema = database() and table_name = ? and column_name = ? and referenced_table_name is not null`,
        [table, column],
      )) as [Array<{ CONSTRAINT_NAME?: string; constraint_name?: string }>, unknown]
      for (const row of fkRows) {
        const name = row.CONSTRAINT_NAME ?? row.constraint_name
        if (!name) continue
        try {
          await connection.query(`alter table \`${table}\` drop foreign key \`${name}\``)
        } catch (error) {
          const dbError = error as { code?: string; errno?: number }
          if (dbError.code !== 'ER_CANT_DROP_FIELD_OR_KEY' && dbError.errno !== 1091) throw error
        }
      }
    }
    for (const statement of FIX_COLUMNS) {
      await connection.query(statement)
    }
    for (const [table, column, definition] of ADD_COLUMNS) {
      const [existing] = await connection.query(
        `select 1 from information_schema.columns
         where table_schema = database() and table_name = ? and column_name = ?
         limit 1`,
        [table, column],
      )
      if (Array.isArray(existing) && existing.length > 0) continue
      await connection.query(`alter table \`${table}\` add column \`${column}\` ${definition}`)
    }

    await connection.query(`create table if not exists politica_mora (
      contrato_id int not null primary key,
      dias_tolerancia int not null default 0,
      percentual_multa decimal(7,3) not null default 0,
      referencia_acordo varchar(191) not null
    )`)

    // Legacy account tables may use ENUM or numeric columns that truncate new values.
    const accountColumns = [
      ['tipo', "varchar(191) not null default 'CORRENTE'", 10],
      ['status', "varchar(191) not null default 'ATIVA'", 10],
      ['numero_conta', 'varchar(191) not null', 21],
      ['iban', 'varchar(191) null', 25],
    ] as const
    for (const [column, definition, minimumLength] of accountColumns) {
      const [metadata] = await connection.query(
        `select data_type as dataType, character_maximum_length as maxLength
         from information_schema.columns where table_schema = database()
         and table_name = 'conta_bancaria' and column_name = ? limit 1`,
        [column],
      ) as [Array<{ dataType: string; maxLength: number | null }>, unknown]
      const info = metadata[0]
      if (!info) continue
      const textType = ['varchar', 'char', 'text', 'longtext'].includes(info.dataType.toLowerCase())
      if (textType && (info.maxLength === null || Number(info.maxLength) >= minimumLength)) continue
      await connection.query(`alter table conta_bancaria modify column \`${column}\` ${definition}`)
    }

    const [documentIndex] = await connection.query(
      `select 1 from information_schema.statistics where table_schema = database()
       and table_name = 'documento' and index_name = 'uq_documento_tipo_numero' limit 1`,
    )
    if (Array.isArray(documentIndex) && documentIndex.length === 0) {
      const [duplicates] = await connection.query(
        `select 1 from documento group by tipo_documento, numero_documento having count(*) > 1 limit 1`,
      )
      if (Array.isArray(duplicates) && duplicates.length === 0) {
        await connection.query('alter table documento add unique index uq_documento_tipo_numero (tipo_documento, numero_documento)')
      } else {
        console.warn('Existem documentos duplicados antigos; o índice único não foi criado.')
      }
    }
    const [emailIndexes] = await connection.query(
      `select index_name from information_schema.statistics where table_schema = database()
       and table_name = 'user' and non_unique = 0 group by index_name
       having count(*) = 1 and max(column_name) = 'email' limit 1`,
    )
    if (Array.isArray(emailIndexes) && emailIndexes.length === 0) {
      const [duplicates] = await connection.query(
        'select 1 from \`user\` group by email having count(*) > 1 limit 1',
      )
      if (Array.isArray(duplicates) && duplicates.length === 0) {
        await connection.query('alter table \`user\` add unique index uq_user_email_register (email)')
      } else {
        console.warn('Existem e-mails duplicados antigos; o índice único não foi criado.')
      }
    }

    await connection.query(`create table if not exists transferencia (
      id int not null auto_increment primary key,
      pagamento_id int,
      contrato_id int,
      usuario_origem varchar(191),
      usuario_destino varchar(191),
      iban_destino varchar(191) not null,
      express_destino varchar(191),
      banco_destino varchar(191),
      valor decimal(15,2) not null,
      status varchar(40) not null default 'CONFIRMADA',
      criado_em datetime not null default current_timestamp
    )`)
    await createPaymentDistributionTable()
    await connection.query(`create table if not exists comprovativo_rendimento (
      id int not null auto_increment primary key,
      usuario_id varchar(191) not null,
      pedido_id int null,
      tipo varchar(40) not null,
      numero varchar(191) null,
      arquivo longtext not null,
      status varchar(40) not null default 'PENDENTE',
      criado_em datetime not null default current_timestamp,
      index idx_comprovativo_usuario (usuario_id),
      index idx_comprovativo_pedido (pedido_id)
    )`)
    await connection.query(`create table if not exists pedido_conta_bancaria (
      id int not null auto_increment primary key,
      usuario_id varchar(191) not null,
      banco_id int not null,
      estado varchar(40) not null default 'PENDENTE',
      conta_id int null,
      criado_em datetime not null default current_timestamp,
      index idx_pedido_conta_usuario (usuario_id, estado)
    )`)
    await connection.query(`create table if not exists pedido_extensao_pagamento (
      id int not null auto_increment primary key,
      contrato_id int not null,
      parcela_id int not null,
      devedor_id varchar(191) not null,
      credor_id varchar(191) not null,
      data_solicitada date not null,
      motivo text not null,
      estado varchar(40) not null default 'PENDENTE',
      resposta text null,
      criado_em datetime not null default current_timestamp,
      resolvido_em datetime null,
      index idx_extensao_parcela (parcela_id, estado),
      index idx_extensao_credor (credor_id, estado)
    )`)
    await connection.query(`create table if not exists receita_plataforma (
      id int not null auto_increment primary key,
      pagamento_id int not null,
      contrato_id int not null,
      percentual decimal(7,3) not null,
      valor_bruto decimal(15,2) not null,
      valor_comissao decimal(15,2) not null,
      valor_credores decimal(15,2) not null,
      criado_em datetime not null default current_timestamp,
      unique key uq_receita_pagamento (pagamento_id),
      index idx_receita_contrato (contrato_id)
    )`)
    for (const [table, column] of [
      ['politica_mora', 'taxa_diaria_extensao'],
      ['politica_mora', 'extensao_semanal_acordada'],
      ['pedido_extensao_pagamento', 'valor_encargo'],
      ['pedido_extensao_pagamento', 'valor_total'],
    ]) {
      const [columns] = await connection.query(
        'select 1 from information_schema.columns where table_schema = database() and table_name = ? and column_name = ? limit 1',
        [table, column],
      )
      if (Array.isArray(columns) && columns.length) continue
      const definition = column === 'extensao_semanal_acordada' ? 'boolean not null default false' : `decimal(${column === 'taxa_diaria_extensao' ? '7,3' : '15,2'}) not null default 0`
      await connection.query(`alter table \`${table}\` add column \`${column}\` ${definition}`)
    }
    for (const [column, definition] of [
      ['valor_proposto', 'decimal(15,2) null'],
      ['saldo_base', 'decimal(15,2) null'],
      ['data_proposta', 'date null'],
      ['proponente', 'varchar(40) null'],
      ['historico_negociacao', 'text null'],
    ]) {
      const [columns] = await connection.query(
        'select 1 from information_schema.columns where table_schema = database() and table_name = ? and column_name = ? limit 1',
        ['pedido_extensao_pagamento', column],
      )
      if (Array.isArray(columns) && columns.length) continue
      await connection.query(`alter table pedido_extensao_pagamento add column \`${column}\` ${definition}`)
    }
    await connection.query(`create table if not exists pedido_reestruturacao (
      id int not null auto_increment primary key,
      contrato_id int not null,
      usuario_id varchar(191) not null,
      motivo text not null,
      estado varchar(40) not null default 'PENDENTE',
      criado_em datetime not null default current_timestamp,
      resolvido_em datetime null,
      resposta text null,
      index idx_reestruturacao_contrato (contrato_id),
      index idx_reestruturacao_usuario (usuario_id)
    )`)
    await connection.query(`create table if not exists audit_log (
      id bigint not null auto_increment primary key,
      ator_id varchar(191) not null,
      acao varchar(100) not null,
      entidade varchar(100) not null,
      entidade_id varchar(191) not null,
      criado_em datetime not null default current_timestamp,
      index idx_audit_entity (entidade, entidade_id),
      index idx_audit_actor (ator_id, criado_em)
    )`)
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`twofactor\` (
        \`id\` varchar(191) NOT NULL,
        \`userId\` varchar(191) NOT NULL,
        \`secret\` text NOT NULL,
        \`backupCodes\` text NOT NULL,
        \`verified\` boolean NOT NULL DEFAULT true,
        \`failedVerificationCount\` int NOT NULL DEFAULT 0,
        \`lockedUntil\` datetime NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_two_factor_user\` (\`userId\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `)
  } finally {
    try {
      if (lockAcquired) await connection.query('select release_lock(?)', ['kixikila_schema_init'])
    } finally {
      connection.release()
    }
  }
}

export function ensureSchema() {
  if (!pending) {
    pending = initializeSchema().catch((error) => {
      pending = null
      throw error
    })
  }
  return pending
}
