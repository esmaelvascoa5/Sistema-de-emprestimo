import { ensureSchema } from '@/lib/db/ensure'
import { sendScheduledPaymentReminders } from '@/lib/payment-reminders'

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Não autorizado.' }, { status: 401 })
  }

  await ensureSchema()
  const result = await sendScheduledPaymentReminders()
  return Response.json(result)
}
