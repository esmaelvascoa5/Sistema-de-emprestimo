const ERROR_CODE_PATTERN = /^[a-z0-9_]{1,64}$/

export function authErrorLocation(error: string | null) {
  return error && ERROR_CODE_PATTERN.test(error) ? `/entrar?error=${error}` : '/entrar'
}
