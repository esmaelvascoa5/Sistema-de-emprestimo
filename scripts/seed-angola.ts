import { loadEnvConfig } from '@next/env'
import { and, eq, or } from 'drizzle-orm'
import type { RowDataPacket } from 'mysql2/promise'
import geography from '../data/angola-geography.json'
import bankList from '../data/angola-banks.json'

async function main() {
  loadEnvConfig(process.cwd())

  const [{ db, pool }, { banco, municipios, provincias }] = await Promise.all([
    import('../lib/db'),
    import('../lib/db/schema'),
  ])
  const lockConnection = await pool.getConnection()
  let lockAcquired = false

  try {
    const [lockRows] = await lockConnection.query<RowDataPacket[]>(
      'select get_lock(?, 10) as acquired',
      ['kixikila_seed_angola'],
    )
    lockAcquired = Number(lockRows[0]?.acquired) === 1
    if (!lockAcquired) {
      throw new Error('Não foi possível obter o bloqueio do seed. Tente novamente.')
    }

    const municipalityTotal = geography.provinces.reduce(
      (count, province) => count + province.municipalities.length,
      0,
    )
    if (
      geography.provinces.length !== 21 ||
      municipalityTotal !== 326 ||
      bankList.banks.length !== 22
    ) {
      throw new Error('Os ficheiros de dados estão incompletos; seed cancelado.')
    }

    let provincesCreated = 0
    let municipalitiesCreated = 0
    let banksCreated = 0

    await db.transaction(async (tx) => {
      for (const province of geography.provinces) {
        const name = toDisplayName(province.name)
        const [existingProvince] = await tx
          .select({ id: provincias.id })
          .from(provincias)
          .where(eq(provincias.nome, name))
          .limit(1)

        let provinceId = existingProvince?.id
        if (!provinceId) {
          const [insertedProvince] = await tx
            .insert(provincias)
            .values({ nome: name })
            .$returningId()
          provinceId = insertedProvince.id
          provincesCreated += 1
        }

        for (const municipality of province.municipalities) {
          const name = toDisplayName(municipality)
          const [existingMunicipality] = await tx
            .select({ id: municipios.id })
            .from(municipios)
            .where(
              and(
                eq(municipios.nome, name),
                eq(municipios.provinciaId, provinceId),
              ),
            )
            .limit(1)
          if (existingMunicipality) continue

          await tx.insert(municipios).values({
            nome: name,
            provinciaId: provinceId,
          })
          municipalitiesCreated += 1
        }
      }

      for (const bank of bankList.banks) {
        const [existingBank] = await tx
          .select({ id: banco.id })
          .from(banco)
          .where(or(eq(banco.sigla, bank.sigla), eq(banco.nome, bank.name)))
          .limit(1)
        if (existingBank) continue

        await tx.insert(banco).values({
          nome: bank.name,
          sigla: bank.sigla,
          status: 'ATIVO',
        })
        banksCreated += 1
      }
    })

    console.log(
      `Seed concluído: ${provincesCreated} províncias, ` +
        `${municipalitiesCreated} municípios e ${banksCreated} bancos adicionados.`,
    )
  } finally {
    if (lockAcquired) {
      await lockConnection.query('select release_lock(?)', ['kixikila_seed_angola'])
    }
    lockConnection.release()
    await pool.end()
  }
}

function toDisplayName(value: string) {
  return value
    .toLocaleLowerCase('pt-AO')
    .replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toLocaleUpperCase('pt-AO'))
}

main().catch((error: unknown) => {
  console.error(
    `Não foi possível carregar os dados de Angola: ${error instanceof Error ? error.message : error}`,
  )
  process.exitCode = 1
})
