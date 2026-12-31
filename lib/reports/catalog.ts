export type ReportRole = 'ADMIN' | 'CREDOR' | 'DEVEDOR'
export type ReportSource = 'contracts' | 'installments' | 'payments' | 'movements' | 'requests' | 'users' | 'creditors' | 'borrowers' | 'charges' | 'restructuring' | 'history'
export type ReportDefinition = {
  id: string
  title: string
  source: ReportSource
  columns: [string, string][]
  totals: string[]
}

const contract = [['contract', 'Contrato'], ['date', 'Data'], ['party', 'Contraparte'], ['status', 'Estado']] as [string, string][]
const installment = [['contract', 'Contrato'], ['number', 'Prestação'], ['date', 'Vencimento'], ['party', 'Contraparte'], ['status', 'Estado']] as [string, string][]
const payment = [['contract', 'Contrato'], ['date', 'Data'], ['party', 'Contraparte'], ['reference', 'Referência'], ['method', 'Método'], ['status', 'Estado']] as [string, string][]
const report = (id: string, title: string, source: ReportSource, columns: [string, string][], totals: string[]): ReportDefinition =>
  ({ id, title, source, columns, totals })

export const REPORTS: Record<ReportRole, ReportDefinition[]> = {
  ADMIN: [
    report('emprestimos', 'Relatório Geral de Empréstimos', 'requests', [['date','Data'],['party','Devedor'],['reference','Pedido'],['status','Estado'],['requested','Solicitado'],['approved','Aprovado em contratos'],['funded','Contratado não cancelado'],['completed','Concluído']], ['requested','approved','funded','completed']),
    report('financeiro', 'Relatório Financeiro Geral', 'contracts', [...contract,['capital','Capital'],['interest','Juros previstos'],['paid','Pago confirmado'],['balance','Em dívida']], ['capital','interest','paid','balance']),
    report('inadimplencia', 'Relatório de Inadimplência', 'installments', [...installment,['days','Dias de atraso'],['balance','Em dívida']], ['balance']),
    report('utilizadores', 'Relatório de Utilizadores', 'users', [['date','Cadastro'],['party','Utilizador'],['role','Perfil'],['status','Estado']], []),
    report('credores', 'Relatório de Credores', 'creditors', [['party','Credor'],['status','Estado'],['count','Contratos'],['offers','Propostas'],['capital','Capital contribuído'],['received','Distribuído confirmado']], ['count','offers','capital','received']),
    report('devedores', 'Relatório de Devedores', 'borrowers', [['party','Devedor'],['status','Estado'],['count','Contratos'],['paid','Pago confirmado'],['balance','Em dívida'],['days','Máximo de dias em atraso']], ['count','paid','balance']),
    report('pagamentos', 'Relatório de Pagamentos e Movimentações', 'movements', [...payment,['amount','Valor']], ['amount']),
    report('juros', 'Relatório de Juros e Penalizações', 'charges', [...installment,['chargeType','Tipo'],['reason','Motivo'],['interest','Juros previstos'],['interestPaid','Juros pagos estimados'],['fine','Multas'],['finePaid','Multas pagas estimadas']], ['interest','interestPaid','fine','finePaid']),
  ],
  CREDOR: [
    report('concedidos', 'Relatório de Empréstimos Concedidos', 'contracts', [...contract,['capital','Capital contribuído'],['expected','Total previsto'],['balance','Em dívida estimada']], ['capital','expected','balance']),
    report('capital', 'Relatório de Capital Emprestado', 'contracts', [...contract,['capital','Capital contribuído'],['capitalPaid','Capital recuperado estimado'],['capitalBalance','Capital por recuperar estimado']], ['capital','capitalPaid','capitalBalance']),
    report('recebidos', 'Relatório de Pagamentos Recebidos', 'payments', [...payment,['received','Distribuído confirmado']], ['received']),
    report('atrasos', 'Relatório de Dívidas em Atraso', 'installments', [...installment,['days','Dias de atraso'],['balance','Em dívida estimada']], ['balance']),
    report('juros', 'Relatório de Juros Recebidos', 'charges', [...installment,['interest','Juros previstos'],['interestPaid','Juros pagos estimados'],['interestBalance','Juros por receber estimados']], ['interest','interestPaid','interestBalance']),
    report('pendentes', 'Relatório de Empréstimos Pendentes', 'contracts', [...contract,['capital','Capital contribuído'],['balance','Em dívida estimada'],['nextDue','Próximo vencimento']], ['capital','balance']),
    report('rentabilidade', 'Relatório de Rentabilidade', 'contracts', [...contract,['capital','Capital contribuído'],['interestPaid','Juros pagos estimados'],['received','Distribuído confirmado'],['yield','Retorno estimado (%)']], ['capital','interestPaid','received']),
    report('historico', 'Relatório de Histórico de Empréstimos', 'contracts', [...contract,['capital','Capital contribuído'],['received','Distribuído confirmado'],['balance','Em dívida estimada']], ['capital','received','balance']),
  ],
  DEVEDOR: [
    report('contraidos', 'Relatório de Empréstimos Contraídos', 'contracts', [...contract,['capital','Capital'],['expected','Total previsto'],['balance','Em dívida']], ['capital','expected','balance']),
    report('dividas', 'Relatório de Dívidas Pendentes', 'contracts', [...contract,['capitalBalance','Capital pendente estimado'],['interestBalance','Juros pendentes estimados'],['balance','Em dívida']], ['capitalBalance','interestBalance','balance']),
    report('pagamentos', 'Relatório de Pagamentos Realizados', 'payments', [...payment,['amount','Valor']], ['amount']),
    report('prestacoes', 'Relatório de Prestações', 'installments', [...installment,['capital','Capital'],['interest','Juros'],['paid','Pago'],['balance','Em dívida']], ['capital','interest','paid','balance']),
    report('atraso', 'Relatório de Empréstimos em Atraso', 'installments', [...installment,['days','Dias de atraso'],['fine','Multa'],['balance','Em dívida']], ['fine','balance']),
    report('juros', 'Relatório de Juros e Multas', 'charges', [...installment,['interest','Juros contratados'],['fine','Multas'],['interestPaid','Juros pagos estimados'],['finePaid','Multas pagas estimadas']], ['interest','fine','interestPaid','finePaid']),
    report('renegociacoes', 'Relatório de Renegociações', 'restructuring', [['contract','Contrato'],['date','Data'],['status','Estado'],['reason','Motivo'],['response','Resposta'],['nextDue','Data solicitada']], []),
    report('historico', 'Relatório de Histórico Financeiro', 'history', [['date','Data'],['contract','Contrato'],['event','Evento'],['status','Estado'],['amount','Valor'],['balance','Saldo do contrato']], []),
  ],
}
