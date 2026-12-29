import { randomBytes, randomUUID } from 'node:crypto'
import { emitKeypressEvents } from 'node:readline'
import { createInterface } from 'node:readline/promises'
import { loadEnvConfig } from '@next/env'
import { hashPassword } from 'better-auth/crypto'
import type { RowDataPacket } from 'mysql2/promise'
import { eq } from 'drizzle-orm'

async function readHidden(prompt: string): Promise<string> {
  const input = process.stdin
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    throw new Error('Execute este comando num terminal interativo para inserir a senha com segurança.')
  }

  emitKeypressEvents(input)
  input.setRawMode(true)
  input.resume()
  process.stdout.write(prompt)

  return new Promise((resolve, reject) => {
    let value = ''
    const restoreTerminal = () => {
      input.setRawMode(false)
      input.pause()
      input.removeListener('keypress', onKeypress)
      process.stdout.write('\n')
    }
    const onKeypress = (character: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.ctrl && key.name === 'c') {
        restoreTerminal()
        reject(new Error('Operação cancelada.'))
      } else if (key.name === 'return' || key.name === 'enter') {
        restoreTerminal()
        resolve(value)
      } else if (key.name === 'backspace') {
        value = [...value].slice(0, -1).join('')
      } else if (!key.ctrl && character) {
        value += character
      }
    }

    input.on('keypress', onKeypress)
  })
}

async function main() {
  loadEnvConfig(process.cwd())
  const seedDefaultAdmin = process.argv.includes('--seed')

  const [{ db, pool }, { user, account }] = await Promise.all([
    import('../lib/db'),
    import('../lib/db/schema'),
  ])
  const lockConnection = await pool.getConnection()
  let lockAcquired = false

  try {
    const [lockRows] = await lockConnection.query<RowDataPacket[]>(
      'select get_lock(?, 10) as acquired',
      ['kixikila_initial_admin'],
    )
    lockAcquired = Number(lockRows[0]?.acquired) === 1
    if (!lockAcquired) {
      throw new Error('Não foi possível obter o bloqueio para criar o administrador. Tente novamente.')
    }

    const [existingAdmin] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.tipo, 'ADMIN'))
      .limit(1)
    if (existingAdmin) {
      throw new Error('Já existe um administrador. Este comando só cria a conta inicial.')
    }

    let name: string
    let sobrenome: string
    let email: string
    if (seedDefaultAdmin) {
      name = 'Administrador'
      sobrenome = 'Sistema'
      email = 'admin@kixikila.local'
    } else {
      const terminal = createInterface({ input: process.stdin, output: process.stdout })
      try {
        name = (await terminal.question('Nome: ')).trim()
        sobrenome = (await terminal.question('Sobrenome: ')).trim()
        email = (await terminal.question('Email de administrador: ')).trim().toLowerCase()
      } finally {
        terminal.close()
      }
    }

    if (name.length < 2 || name.length > 60) {
      throw new Error('O nome deve ter entre 2 e 60 caracteres.')
    }
    if (sobrenome.length < 2 || sobrenome.length > 90) {
      throw new Error('O sobrenome deve ter entre 2 e 90 caracteres.')
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Indique um endereço de email válido.')
    }

    const [existingUser] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1)
    if (existingUser) {
      throw new Error('Este email já pertence a uma conta. Use outro email.')
    }

    const password = seedDefaultAdmin
      ? randomBytes(24).toString('base64url')
      : await readHidden('Nova senha (12 a 72 caracteres): ')
    if (!seedDefaultAdmin) {
      if (password.length < 12 || password.length > 72) {
        throw new Error('A senha deve ter entre 12 e 72 caracteres.')
      }
      const confirmation = await readHidden('Confirme a senha: ')
      if (password !== confirmation) {
        throw new Error('As senhas não coincidem.')
      }
    }

    const id = `usr_${randomUUID().replaceAll('-', '').slice(0, 16)}`
    const passwordHash = await hashPassword(password)

    await db.transaction(async (tx) => {
      await tx.insert(user).values({
        id,
        name,
        sobrenome,
        email,
        emailVerified: true,
        tipo: 'ADMIN',
        status: 'ATIVO',
      })
      await tx.insert(account).values({
        id: randomUUID(),
        accountId: id,
        providerId: 'credential',
        userId: id,
        password: passwordHash,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    })

    if (seedDefaultAdmin) {
      console.log('Administrador inicial criado. Guarde estas credenciais; a senha não será exibida novamente:')
      console.log(`Email: ${email}`)
      console.log(`Senha: ${password}`)
    } else {
      console.log(`Administrador criado para ${email}. Inicie sessão em http://localhost:3000/entrar.`)
    }
  } finally {
    if (lockAcquired) {
      await lockConnection.query('select release_lock(?)', ['kixikila_initial_admin'])
    }
    lockConnection.release()
    await pool.end()
  }
}

main().catch((error: unknown) => {
  console.error(`Não foi possível criar o administrador: ${error instanceof Error ? error.message : error}`)
  process.exitCode = 1
})
