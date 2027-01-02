# Avaliação funcional

## Verificações locais

- Compilação de produção Next.js concluída.
- Verificação TypeScript concluída.
- Testes automatizados das regras de cobrança, cálculo do acordo de extensão, documentos de cadastro e pesquisa de municípios.

## Cadastro

- Devedor exige BI frente e verso e comprovativo de trabalho ou rendimento.
- Credor exige identificação e comprovativo de trabalho ou rendimento. Para passaporte exige-se a página de identificação.
- A pesquisa encontra municípios por nome ou província, ignorando acentos.

## Antes de publicar

Executar numa base de dados de testes com contas de cada perfil.

1. Cadastrar devedor e credor com ficheiros válidos. Repetir sem cada anexo, com ficheiro vazio e com formato ou tamanho inválido.
2. Pesquisar municípios com e sem acentos, selecionar um resultado e repetir em iOS, Android e computador.
3. Validar o cadastro no painel e confirmar que os anexos aparecem corretamente.
4. Criar pedido, apresentar proposta, aceitar, consultar contrato e registar um pagamento de teste.
5. Solicitar extensão, trocar contrapropostas, aceitar e verificar que o saldo só muda após acordo. Repetir com recusa e com pagamento entretanto registado.
6. Consultar cobranças, relatórios e notificações com cada perfil.

Os testes locais não executam estes fluxos completos contra uma base de dados ou dispositivos físicos. A aprovação funcional para produção depende da execução destes cenários em ambiente de testes.
