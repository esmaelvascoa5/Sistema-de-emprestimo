'use client'

import { useMemo, useState } from 'react'
import { SearchIcon } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SelectNative } from '@/components/select-native'
import { matchesMunicipality } from '@/lib/municipality-search'

type Municipality = { id: number; nome: string; provincia: string }

export function MunicipalityPicker({ municipios, value, onChange }: {
  municipios: Municipality[]; value: string; onChange: (value: string) => void
}) {
  const [search, setSearch] = useState('')
  const groups = useMemo(() => {
    const map = new Map<string, Municipality[]>()
    for (const m of municipios) {
      if (!matchesMunicipality(m, search)) continue
      const list = map.get(m.provincia) ?? []
      list.push(m)
      map.set(m.provincia, list)
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt'))
      .map(([province, list]) => [province, list.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))] as const)
  }, [municipios, search])
  const count = groups.reduce((n, [, list]) => n + list.length, 0)
  return <div className="grid gap-2">
    <Label htmlFor="reg-mun-search">Pesquisar município ou província</Label>
    <div className="relative">
      <SearchIcon aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input id="reg-mun-search" type="search" value={search} placeholder="Ex.: Luanda" className="h-11 pl-9"
        onChange={e => { setSearch(e.target.value); if (value) onChange('') }} />
    </div>
    <Label htmlFor="reg-mun">Município</Label>
    <SelectNative id="reg-mun" value={value} onChange={e => onChange(e.target.value)} required className="min-h-11">
      <option value="">Selecionar município…</option>
      {groups.map(([province, list]) => <optgroup key={province} label={province}>
        {list.map(m => <option key={m.id} value={String(m.id)}>{m.nome}</option>)}
      </optgroup>)}
    </SelectNative>
    <p aria-live="polite" className="text-xs text-muted-foreground">
      {count ? (search ? count + ' resultados encontrados.' : 'Pesquise para reduzir a lista.') : 'Nenhum município encontrado. Experimente outro termo.'}
    </p>
  </div>
}
