// Migra o esquema e os dados do MySQL local para o TiDB Cloud.
// Uso: node --env-file=.env.local scripts/migrate-tidb.mjs
// Variáveis extra: TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD, TIDB_DATABASE, TIDB_CA
import { createPool } from 'mysql2/promise'
import { readFileSync } from 'node:fs'

const src = new URL(process.env.DATABASE_URL)
const local = createPool({
  host: src.hostname,
  port: Number(src.port || 3306),
  user: decodeURIComponent(src.username),
  password: decodeURIComponent(src.password),
  database: decodeURIComponent(src.pathname.slice(1)),
})

const tidb = createPool({
  host: process.env.TIDB_HOST || 'gateway01.eu-central-1.prod.aws.tidbcloud.com',
  port: Number(process.env.TIDB_PORT || 4000),
  user: process.env.TIDB_USER,
  password: process.env.TIDB_PASSWORD,
  database: process.env.TIDB_DATABASE || 'sistema_emprestimos',
  ssl: process.env.TIDB_CA ? { ca: readFileSync(process.env.TIDB_CA), rejectUnauthorized: true } : undefined,
  connectionLimit: 4,
})

function tidbDdl(ddl) {
  return ddl
    .replaceAll('utf8mb4_0900_ai_ci', 'utf8mb4_general_ci')
    .split('\n')
    .filter((line) => !/foreign key/i.test(line) && !/references `/.test(line))
    .join('\n')
    .replace(/,\s*\)\s*ENGINE/i, ') ENGINE')
}

const [tables] = await local.query('show tables')
const names = tables.map((r) => Object.values(r)[0])
console.log(`${names.length} tabelas a migrar`)

for (const name of names) {
  const [rows] = await local.query(`show create table \`${name}\``)
  const ddl = tidbDdl(rows[0]['Create Table'])
  try {
    await tidb.query(ddl)
  } catch (e) {
    console.error(`DDL falhou em ${name}:`, e.message)
    throw e
  }

  const [data] = await local.query(`select * from \`${name}\``)
  if (data.length === 0) {
    console.log(`${name}: esquema ok, 0 linhas`)
    continue
  }
  const cols = Object.keys(data[0])
  const colList = cols.map((c) => `\`${c}\``).join(',')
  const BATCH = 200
  for (let i = 0; i < data.length; i += BATCH) {
    const chunk = data.slice(i, i + BATCH)
    const placeholders = chunk.map(() => `(${cols.map(() => '?').join(',')})`).join(',')
    const values = chunk.flatMap((r) => cols.map((c) => r[c]))
    await tidb.query(`insert into \`${name}\` (${colList}) values ${placeholders}`, values)
  }
  console.log(`${name}: ${data.length} linhas`)
}

await local.end()
await tidb.end()
console.log('Migração concluída.')
