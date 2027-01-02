'use server'

import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { and, eq, sql } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import { db } from '@/lib/db'
import { encryptKycImage } from '@/lib/kyc-crypto'
import { account, comprovativoRendimento, documento, municipios, user } from '@/lib/db/schema'
import { documentNumberPattern, incomeFileSchema } from '@/lib/income-document'
import { hasRegistrationDocuments } from '@/lib/registration-documents'
import { ok, fail, firstIssue, notify, notifyAdmins } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'

const schema = z
  .object({
    tipo: z.enum(['DEVEDOR', 'CREDOR'], { error: 'Escolha o tipo de conta.' }),
    name: z.string().trim().min(2, 'Indique o nome próprio.').max(60, 'Nome demasiado longo.'),
    sobrenome: z.string().trim().min(2, 'Indique o sobrenome.').max(90, 'Sobrenome demasiado longo.'),
    email: z.string().trim().toLowerCase().pipe(z.email('E-mail inválido.')),
    telefone: z.string().trim().regex(/^\+?[\d ()-]{9,25}$/, 'Telefone inválido.').or(z.literal('')).optional().default(''),
    nif: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^\d{9}[A-Z]{2}\d{3}$/, 'O NIF deve ter 14 caracteres: 9 dígitos, 2 letras e 3 dígitos (ex.: 007410994LA046).')
      .or(z.literal(''))
      .optional()
      .default(''),
    rendimentoMensal: z.coerce.number().finite().nonnegative().max(1_000_000_000).optional(),
    comprovativoTipo: z.enum(['DECLARACAO_TRABALHO', 'COMPROVATIVO_RENDIMENTOS']).optional(),
    comprovativoNumero: z.string().trim().toUpperCase().optional(),
    comprovativoArquivo: incomeFileSchema.optional(),
    municipio_id: z.coerce.number().int().positive('Selecione o município.'),
    documento_tipo: z.enum(['BILHETE_IDENTIDADE', 'PASSAPORTE', 'COMPROVATIVO_RENDIMENTOS'], {
      error: 'Escolha o tipo de documento.',
    }),
    documento_numero: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,60}$/, 'Número do documento inválido.'),
    documento_frente: z.file().max(5_000_000, 'A imagem da frente deve ter até 5 MB.').mime(['image/jpeg', 'image/png', 'image/webp']).optional(),
    documento_verso: z.file().max(5_000_000, 'A imagem do verso deve ter até 5 MB.').mime(['image/jpeg', 'image/png', 'image/webp']).optional(),
    password: z.string().min(8, 'A palavra-passe deve ter pelo menos 8 caracteres.').max(72),
    confirmPassword: z.string().min(1, 'Confirme a palavra-passe.'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'As palavras-passe não coincidem.',
    path: ['confirmPassword'],
  })
  .refine((d) => d.tipo !== 'DEVEDOR' || d.documento_tipo === 'BILHETE_IDENTIDADE', {
    message: 'Para o devedor, anexe o bilhete de identidade.',
    path: ['documento_tipo'],
  })
  .refine((d) => (d.tipo !== 'DEVEDOR' && !d.comprovativoArquivo && !d.comprovativoNumero && !d.comprovativoTipo) ||
    Boolean(d.comprovativoTipo && d.comprovativoArquivo && d.comprovativoArquivo.size > 0 && documentNumberPattern.test(d.comprovativoNumero ?? '')), {
    message: 'Indique o tipo, o número no formato do NIF e anexe o comprovativo.',
    path: ['comprovativoNumero'],
  })
  .refine((d) => hasRegistrationDocuments({ tipo: d.documento_tipo, frente: d.documento_frente, verso: d.documento_verso, comprovativo: d.comprovativoArquivo, exigirComprovativo: d.tipo === 'DEVEDOR' }), {
    message: 'Anexe a identificação, o verso do BI e, para devedores, o comprovativo.',
    path: ['documento_frente'],
  })
  .refine((d) => d.documento_tipo !== 'BILHETE_IDENTIDADE' || documentNumberPattern.test(d.documento_numero.toUpperCase()), {
    message: 'O número do BI deve ter 9 dígitos, 2 letras e 3 dígitos.',
    path: ['documento_numero'],
  })
  .refine((d) => d.tipo !== 'DEVEDOR' || d.rendimentoMensal !== undefined, {
    message: 'Indique o rendimento mensal para a avaliação de capacidade.',
    path: ['rendimentoMensal'],
  })

export async function registerAccount(input: z.infer<typeof schema>): Promise<ActionResult> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const d = parsed.data

  const [municipio] = await db.select({ id: municipios.id }).from(municipios).where(eq(municipios.id, d.municipio_id))
  if (!municipio) return fail('Município inválido.')

  const [existing] = await db.select({ id: user.id }).from(user)
    .where(sql`lower(trim(${user.email})) = ${d.email}`).limit(1)
  if (existing) return fail('Já existe uma conta com esse e-mail.')
  const [existingDocument] = await db.select({ id: documento.id }).from(documento).where(and(
    eq(documento.tipoDocumento, d.documento_tipo),
    sql`upper(trim(${documento.numeroDocumento})) = ${d.documento_numero}`,
  )).limit(1)
  if (existingDocument) return fail('Este documento de identificação já está cadastrado.')

  const id = `usr_${randomUUID().replaceAll('-', '').slice(0, 16)}`
  const passwordHash = await hashPassword(d.password)
  const encryptImage = async (file?: File) => {
    if (!file || file.size === 0) return null
    return encryptKycImage(new Uint8Array(await file.arrayBuffer()), file.type)
  }
  let imageFront: string | null
  let imageTras: string | null
  let incomeFile: string | null = null
  try {
    const images = await Promise.all([encryptImage(d.documento_frente), encryptImage(d.documento_verso)])
    imageFront = images[0]
    imageTras = images[1]
    if (d.comprovativoArquivo) {
      incomeFile = encryptKycImage(new Uint8Array(await d.comprovativoArquivo.arrayBuffer()), d.comprovativoArquivo.type)
    }
  } catch (error) {
    console.error('[register] Falha ao cifrar imagens KYC:', error)
    return fail('Configure KYC_ENCRYPTION_KEY para guardar imagens de identificação com segurança.')
  }

  try {
    await db.transaction(async (tx) => {
      await tx.insert(user).values({
        id,
        name: d.name,
        sobrenome: d.sobrenome,
        email: d.email,
        emailVerified: true,
        telefone: d.telefone || null,
        nif: d.nif || null,
        rendimentoMensal: d.tipo !== 'DEVEDOR' || d.rendimentoMensal === undefined ? null : String(d.rendimentoMensal),
        despesasMensais: null,
        tipo: d.tipo,
        status: 'PENDENTE',
        municipio_id: d.municipio_id,
      })
      await tx.insert(documento).values({
        usuarioId: id,
        tipoDocumento: d.documento_tipo,
        numeroDocumento: d.documento_numero,
        dataEmissao: null,
        imageFront,
        imageTras,
        status: 'PENDENTE',
      })
      if (incomeFile && d.comprovativoTipo) {
        await tx.insert(comprovativoRendimento).values({
          usuarioId: id, tipo: d.comprovativoTipo, numero: d.comprovativoNumero, arquivo: incomeFile,
        })
      }
      await tx.insert(account).values({
        id: `acc_${randomUUID().replaceAll('-', '')}`,
        accountId: id,
        providerId: 'credential',
        userId: id,
        password: passwordHash,
      })
      await notify(
        tx,
        id,
        'Bem-vindo à ESM Credix',
        d.tipo === 'DEVEDOR'
          ? 'A sua conta de devedor foi criada. Submeta o seu primeiro pedido de empréstimo para receber propostas de credores.'
          : 'A sua conta de credor foi criada. Explore os pedidos em aberto e apresente as suas propostas de financiamento.',
      )
      await notifyAdmins(
        tx,
        'Novo registo para aprovação',
        `${d.name} ${d.sobrenome} criou uma conta de ${d.tipo.toLowerCase()}. Valide o documento KYC e aprove a conta no painel de utilizadores.`,
      )
    })
  } catch (error) {
    const cause = (error as { cause?: { code?: string }; code?: string } | null)
    if ((cause?.cause?.code ?? cause?.code) === 'ER_DUP_ENTRY') {
      return fail('O e-mail ou documento de identificação já está cadastrado.')
    }
    console.error('[register] Falha ao criar conta:', error)
    return fail('Não foi possível criar a conta. Verifique os dados e tente novamente.')
  }

  return ok('Conta criada. Aguarde a validação dos documentos e a aprovação do administrador antes de iniciar sessão.')
}
