export function normalizeMunicipalitySearch(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function matchesMunicipality(m: { nome: string; provincia: string }, query: string) {
  const terms = normalizeMunicipalitySearch(query).split(/\s+/).filter(Boolean)
  const name = normalizeMunicipalitySearch(m.nome + ' ' + m.provincia)
  return terms.every(term => name.includes(term))
}
