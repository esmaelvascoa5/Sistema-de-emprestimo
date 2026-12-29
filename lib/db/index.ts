import { drizzle } from 'drizzle-orm/mysql2'
import { createPool } from 'mysql2/promise'
import { readFileSync } from 'node:fs'
import * as schema from './schema'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required. Set it to your MySQL connection URL.')
}

const parsedUrl = new URL(databaseUrl)
if (parsedUrl.protocol !== 'mysql:') {
  throw new Error('DATABASE_URL must use the mysql:// protocol.')
}

const sslCaPath = process.env.MYSQL_SSL_CA

export const pool = createPool({
  host: parsedUrl.hostname,
  port: Number(parsedUrl.port || 3306),
  user: decodeURIComponent(parsedUrl.username),
  password: decodeURIComponent(parsedUrl.password),
  database: decodeURIComponent(parsedUrl.pathname.slice(1)),
  decimalNumbers: true,
  allowPublicKeyRetrieval:
    process.env.NODE_ENV === 'development' &&
    process.env.MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
  ...(sslCaPath
    ? { ssl: { ca: readFileSync(sslCaPath), rejectUnauthorized: true } }
    : {}),
})

export const db = drizzle(pool, { schema, mode: 'default' })
