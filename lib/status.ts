export type Tone = 'ok' | 'warn' | 'bad' | 'neutral' | 'muted'

export type StatusMeta = { label: string; tone: Tone }

const M: Record<string, StatusMeta> = {
  // generic approvals
  PENDENTE: { label: 'Pendente', tone: 'warn' },
  EM_ANALISE: { label: 'Em análise', tone: 'neutral' },
  APROVADO: { label: 'Aprovado', tone: 'ok' },
  REJEITADO: { label: 'Rejeitado', tone: 'bad' },
  EXPIRADO: { label: 'Expirado', tone: 'muted' },
  CANCELADO: { label: 'Cancelado', tone: 'muted' },
  EXPIRADA: { label: 'Expirada', tone: 'muted' },
  ACEITE: { label: 'Aceite', tone: 'ok' },
  RECUSADA: { label: 'Recusada', tone: 'bad' },
  RETIRADA: { label: 'Retirada', tone: 'muted' },
  RECUSADO: { label: 'Recusado', tone: 'bad' },
  CONCLUIDO: { label: 'Concluído', tone: 'ok' },
  CONCLUIDA: { label: 'Concluída', tone: 'ok' },
  // users
  ATIVO: { label: 'Ativo', tone: 'ok' },
  ATIVA: { label: 'Ativa', tone: 'ok' },
  BLOQUEADO: { label: 'Bloqueado', tone: 'bad' },
  SUSPENSO: { label: 'Suspenso', tone: 'bad' },
  INATIVO: { label: 'Inativo', tone: 'muted' },
  SUSPENSA: { label: 'Suspensa', tone: 'bad' },
  // contracts & installments
  EM_ATRASO: { label: 'Em atraso', tone: 'bad' },
  EM_INCUMPRIMENTO: { label: 'Em incumprimento', tone: 'bad' },
  EM_RENEGOCIACAO: { label: 'Em renegociação', tone: 'warn' },
  EM_NEGOCIACAO: { label: 'Em negociação', tone: 'warn' },
  AGUARDA_DEVEDOR: { label: 'A aguardar devedor', tone: 'neutral' },
  VENCIDA: { label: 'Vencida', tone: 'bad' },
  PAGA: { label: 'Paga', tone: 'ok' },
  PARCIAL: { label: 'Parcial', tone: 'warn' },
  INCOBRAVEL: { label: 'Incobrável', tone: 'bad' },
  // payments
  CONFIRMADO: { label: 'Confirmado', tone: 'ok' },
  PAGO: { label: 'Pago', tone: 'ok' },
  PROCESSANDO: { label: 'A processar', tone: 'warn' },
  // documents
  VALIDADO: { label: 'Validado', tone: 'ok' },
  // overdue
  ABERTO: { label: 'Em aberto', tone: 'bad' },
  REGULARIZADO: { label: 'Regularizado', tone: 'ok' },
  NEGOCIADO: { label: 'Negociado', tone: 'warn' },
  // penalties
  LEVANTADA: { label: 'Levantada', tone: 'ok' },
  // types
  ADMIN: { label: 'Administrador', tone: 'warn' },
  CREDOR: { label: 'Credor', tone: 'ok' },
  DEVEDOR: { label: 'Devedor', tone: 'neutral' },
  UTILIZADOR: { label: 'Utilizador', tone: 'muted' },
  // purposes / misc
  SIMPLES: { label: 'Juro simples', tone: 'neutral' },
  COMPOSTO: { label: 'Juro composto', tone: 'neutral' },
  TRANSFERENCIA: { label: 'Transferência', tone: 'neutral' },
  MULTICAIXA: { label: 'Multicaixa', tone: 'neutral' },
  EXPRESS: { label: 'Express', tone: 'neutral' },
  DINHEIRO: { label: 'Dinheiro', tone: 'neutral' },
  CHEQUE: { label: 'Cheque', tone: 'neutral' },
  'DÉBITO DIRETO': { label: 'Débito direto', tone: 'neutral' },
  // penalties types
  SUSPENSAO: { label: 'Suspensão', tone: 'bad' },
  MULTA: { label: 'Multa', tone: 'warn' },
  ADVERTENCIA: { label: 'Advertência', tone: 'warn' },
  BLOQUEIO_TEMPORARIO: { label: 'Bloqueio temporário', tone: 'bad' },
  // documents types
  BILHETE_IDENTIDADE: { label: 'Bilhete de identidade', tone: 'neutral' },
  COMPROVATIVO_RENDIMENTOS: { label: 'Comprovativo de rendimentos', tone: 'neutral' },
  CARTA_CONDUCAO: { label: 'Carta de condução', tone: 'neutral' },
  COMPROVATIVO_RESIDENCIA: { label: 'Comprovativo de residência', tone: 'neutral' },
  PASSAPORTE: { label: 'Passaporte', tone: 'neutral' },
  DECLARACAO_IR: { label: 'Declaração de IR', tone: 'neutral' },
  // account types
  CORRENTE: { label: 'Conta corrente', tone: 'neutral' },
  POUPANCA: { label: 'Conta poupança', tone: 'neutral' },
  SALARIO: { label: 'Conta salário', tone: 'neutral' },
}

export function statusMeta(key: string | null | undefined): StatusMeta {
  if (!key) return { label: '—', tone: 'muted' }
  return M[key] ?? { label: key.replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()), tone: 'neutral' }
}

export const PEDIDO_STATUS = ['PENDENTE', 'EM_ANALISE', 'APROVADO', 'REJEITADO', 'EXPIRADO', 'CANCELADO']
export const PROPOSTA_STATUS = ['PENDENTE', 'ACEITE', 'RECUSADA', 'EXPIRADA', 'RETIRADA']
export const CONTRATO_STATUS = ['ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO', 'CONCLUIDO', 'CANCELADO', 'INCOBRAVEL']
export const PAGAMENTO_STATUS = ['PENDENTE', 'CONFIRMADO', 'REJEITADO']
export const PARCELA_STATUS = ['PENDENTE', 'PAGA', 'VENCIDA', 'PARCIAL']
export const DOCUMENTO_STATUS = ['PENDENTE', 'VALIDADO', 'REJEITADO', 'EXPIRADO']
export const DOCUMENTO_TIPOS = ['BILHETE_IDENTIDADE', 'PASSAPORTE', 'COMPROVATIVO_RENDIMENTOS']
export const USER_STATUS = ['ATIVO', 'PENDENTE', 'BLOQUEADO', 'SUSPENSO']
export const USER_TIPOS = ['ADMIN', 'CREDOR', 'DEVEDOR', 'UTILIZADOR']
export const PENALIZACAO_STATUS = ['ATIVA', 'EXPIRADA', 'LEVANTADA']
export const PENALIZACAO_TIPOS = ['ADVERTENCIA', 'MULTA', 'SUSPENSAO', 'BLOQUEIO_TEMPORARIO']
export const ATRASO_STATUS = ['ABERTO', 'NEGOCIADO', 'REGULARIZADO']
