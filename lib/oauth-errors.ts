export const PENDING_ACCOUNT_MESSAGE =
  'A conta aguarda aprovação KYC/admin ou está bloqueada. Contacte a administração.'

export function oauthErrorMessage(code: string) {
  switch (code) {
    case 'access_denied':
      return 'Início de sessão com o Google cancelado.'
    case 'signup_disabled':
      return 'Não existe nenhuma conta com este e-mail do Google. Contacte a administração para criar a conta.'
    case 'account_not_linked':
    case 'unable_to_link_account':
    case 'email_does_not_match':
      return 'Não foi possível associar esta conta Google a nenhuma conta existente. Confirme se usa o mesmo e-mail da conta.'
    case 'account_already_linked_to_different_user':
      return 'Esta conta Google já está associada a outra conta.'
    case 'email_not_verified':
    case 'email_not_found':
      return 'A conta Google não devolveu um e-mail verificado válido.'
    case 'state_mismatch':
    case 'state_not_found':
    case 'state_invalid':
    case 'no_code':
    case 'invalid_code':
    case 'nonce_binding_missing':
      return 'O início de sessão com o Google expirou ou foi interrompido. Tente novamente.'
    case 'oauth_provider_not_found':
      return 'O início de sessão com o Google não está disponível neste momento.'
    case 'unable_to_create_session':
    case 'failed_to_create_session':
      return PENDING_ACCOUNT_MESSAGE
    default:
      return 'Não foi possível concluir o início de sessão com o Google. Tente novamente.'
  }
}
