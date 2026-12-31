import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

function encryptionKey() {
  const encoded = process.env.KYC_ENCRYPTION_KEY
  if (!encoded) throw new Error('KYC_ENCRYPTION_KEY não está configurada.')
  const key = Buffer.from(encoded, 'base64')
  if (key.length !== 32) throw new Error('KYC_ENCRYPTION_KEY deve conter 32 bytes em Base64.')
  return key
}

export function encryptKycImage(bytes: Uint8Array, mimeType: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()])
  const payload = Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64')
  return `enc:v1:${mimeType}:${payload}`
}

export function decryptKycImage(value: string) {
  const match = value.match(/^enc:v1:(image\/(?:jpeg|png|webp)|application\/pdf):([A-Za-z0-9+/=]+)$/)
  if (!match) throw new Error('Formato de imagem KYC inválido.')
  const payload = Buffer.from(match[2], 'base64')
  if (payload.length < 29) throw new Error('Imagem KYC inválida.')
  const iv = payload.subarray(0, 12)
  const tag = payload.subarray(12, 28)
  const ciphertext = payload.subarray(28)
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), iv)
  decipher.setAuthTag(tag)
  return { mimeType: match[1], bytes: Buffer.concat([decipher.update(ciphertext), decipher.final()]) }
}
