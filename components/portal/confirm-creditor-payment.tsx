'use client'

import { CheckIcon, XIcon } from 'lucide-react'
import { ActionButton } from '@/components/action-button'
import { confirmCreditorPayment, rejectCreditorPayment } from '@/app/actions/payments'

export function ConfirmCreditorPayment({ id }: { id: number }) {
  return (
    <>
    <ActionButton
      size="sm"
      action={() => confirmCreditorPayment({ id })}
      confirm={{
        title: 'Confirmar recebimento?',
        description: 'Confirme apenas depois de verificar que o valor entrou na sua conta. A confirmação atualiza a prestação e o saldo do contrato.',
        confirmLabel: 'Confirmar recebimento',
      }}
    >
      <CheckIcon className="size-4" />
      Confirmar recebimento
    </ActionButton>
    <ActionButton size="sm" variant="outline" action={() => rejectCreditorPayment({ id })}
      confirm={{ title: 'Pagamento não recebido?', description: 'O devedor será notificado de que o recebimento não foi confirmado.', confirmLabel: 'Marcar como não recebido' }}>
      <XIcon className="size-4" /> Não recebido
    </ActionButton>
    </>
  )
}
