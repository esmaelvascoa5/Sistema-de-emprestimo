import { registerAccount } from '@/app/actions/register'
const r = await registerAccount({
  tipo: 'DEVEDOR',
  name: 'Teste',
  sobrenome: 'Registo',
  email: 'teste.registo@exemplo.ao',
  telefone: '',
  nif: '007410994LA046',
  municipio_id: 1,
  documento_tipo: 'BILHETE_IDENTIDADE',
  documento_numero: 'BI123456',
  documento_emissao: '',
  password: 'Password123!',
  confirmPassword: 'Password123!',
})
console.log(JSON.stringify(r))
process.exit(0)
