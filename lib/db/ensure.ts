import { pool } from '@/lib/db'

let pending: Promise<void> | null = null

const ADD_COLUMNS = [
  ['documento', 'numero_lido', 'varchar(191)'],
  ['documento', 'numero_confere', "varchar(40) not null default 'PENDENTE'"],
  ['user', 'telefone2', 'varchar(100)'],
  ['notificacoes', 'id_parcela', 'int'],
  ['conta_bancaria', 'express', 'varchar(191)'],
  ['pedido_emprestimo', 'valor_arrecadado', "decimal(15,2) not null default 0"],
  ['pedido_emprestimo', 'origem', "varchar(40) not null default 'CREDOR'"],
  ['pedido_emprestimo', 'banco_id', 'int'],
  ['pedido_emprestimo', 'express', 'varchar(191)'],
  ['pedido_emprestimo', 'iban', 'varchar(191)'],
  ['pedido_emprestimo', 'banco_nome', 'varchar(191)'],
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
  'alter table `proposta_emprestimo` modify column `usuario_dador_id` varchar(191) not null',
  'alter table `conta_bancaria` modify column `usuario_id` varchar(191) not null',
  'alter table `contrato_emprestimo` modify column `usuario_solicitante_id` varchar(191) not null',
  'alter table `contrato_emprestimo` modify column `usuario_dinh_id` varchar(191) not null',
  'alter table `participantes_emprestimo` modify column `usuario_credor` varchar(191) not null',
  'alter table `pagamento` modify column `usuario_solicitante_id` varchar(191) not null',
  'alter table `pagamento` modify column `usuario_dinheiro` varchar(191) null',
  'alter table `banco_emprestimo` modify column `usuario_id` varchar(191) null',
  'alter table `penalizacao` modify column `usuario_id` varchar(191) not null',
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
