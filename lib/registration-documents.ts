type DocumentFile = { size: number } | null | undefined

export function hasRegistrationDocuments(input: {
  tipo: string; frente: DocumentFile; verso: DocumentFile; comprovativo: DocumentFile; exigirComprovativo?: boolean
}) {
  return Boolean(input.frente && input.frente.size > 0 &&
    (input.tipo !== 'BILHETE_IDENTIDADE' || (input.verso && input.verso.size > 0)) &&
    (input.exigirComprovativo === false || (input.comprovativo && input.comprovativo.size > 0)))
}
