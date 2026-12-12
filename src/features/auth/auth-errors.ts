export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : error instanceof Error
        ? error.message
        : ''

  if (code.includes('invalid-credential') || code.includes('wrong-password')) {
    return 'Email ou senha inválidos.'
  }
  if (code.includes('user-not-found')) {
    return 'Usuário não encontrado.'
  }
  if (code.includes('invalid-email')) {
    return 'Informe um email válido.'
  }
  if (code.includes('user-disabled')) {
    return 'Este usuário está desativado.'
  }
  if (code.includes('too-many-requests')) {
    return 'Muitas tentativas. Tente novamente mais tarde.'
  }
  if (code.includes('network-request-failed')) {
    return 'Falha de conexão. Verifique sua internet e tente novamente.'
  }
  return 'Ocorreu um erro. Tente novamente.'
}
