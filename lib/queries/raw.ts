import type { SQL } from 'drizzle-orm'
import { db } from '@/lib/db'

export async function rows<T = Record<string, unknown>>(query: SQL): Promise<T[]> {
  const [result] = await db.execute(query)
  if (!Array.isArray(result)) {
    throw new Error('Expected a row result from the MySQL query.')
  }
  return result as T[]
}

export async function firstRow<T = Record<string, unknown>>(query: SQL): Promise<T | null> {
  const list = await rows<T>(query)
  return list[0] ?? null
}

export function toNum(value: unknown): number {
  if (value === null || value === undefined) return 0
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}
