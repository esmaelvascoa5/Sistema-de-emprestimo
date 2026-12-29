'use client'

import * as React from 'react'
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronRight as ChevronRightRow,
  SearchIcon,
  XIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { EmptyState } from '@/components/empty-state'

export type Column<T> = {
  key: string
  header: string
  render?: (row: T) => React.ReactNode
  sortValue?: (row: T) => string | number | null | undefined
  align?: 'left' | 'right' | 'center'
  className?: string
  headerClassName?: string
}

export type TableFilter<T> = {
  key: string
  label: string
  options: { value: string; label: string }[]
  match: (row: T, value: string) => boolean
}

type DataTableProps<T> = {
  rows: T[]
  columns: Column<T>[]
  getRowId: (row: T) => string | number
  searchKeys?: (keyof T)[]
  searchPlaceholder?: string
  filters?: TableFilter<T>[]
  pageSize?: number
  onRowClick?: (row: T) => void
  rowActionLabel?: string
  emptyTitle?: string
  emptyDescription?: string
  initialSearch?: string
  toolbarEnd?: React.ReactNode
  dense?: boolean
}

export function DataTable<T>({
  rows,
  columns,
  getRowId,
  searchKeys,
  searchPlaceholder = 'Procurar…',
  filters,
  pageSize = 10,
  onRowClick,
  rowActionLabel = 'Ver detalhes',
  emptyTitle = 'Sem registos',
  emptyDescription = 'Não existem registos que correspondam aos critérios atuais.',
  initialSearch = '',
  toolbarEnd,
  dense = false,
}: DataTableProps<T>) {
  const [search, setSearch] = React.useState(initialSearch)
  const [filterValues, setFilterValues] = React.useState<Record<string, string>>({})
  const [sortKey, setSortKey] = React.useState<string | null>(null)
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('desc')
  const [page, setPage] = React.useState(0)

  const filtered = React.useMemo(() => {
    const term = search.trim().toLowerCase()
    let result = rows
    if (term && searchKeys?.length) {
      result = result.filter((row) =>
        searchKeys.some((key) => String(row[key] ?? '').toLowerCase().includes(term)),
      )
    }
    if (filters?.length) {
      for (const f of filters) {
        const value = filterValues[f.key]
        if (value) result = result.filter((row) => f.match(row, value))
      }
    }
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey)
      const getter = col?.sortValue
      if (getter) {
        result = [...result].sort((a, b) => {
          const av = getter(a)
          const bv = getter(b)
          if (av === bv) return 0
          if (av === null || av === undefined) return 1
          if (bv === null || bv === undefined) return -1
          const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), 'pt')
          return sortDir === 'asc' ? cmp : -cmp
        })
      }
    }
    return result
  }, [rows, search, searchKeys, filters, filterValues, sortKey, sortDir, columns])

  React.useEffect(() => {
    setPage(0)
  }, [search, filterValues, sortKey, sortDir])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages - 1)
  const start = currentPage * pageSize
  const visible = filtered.slice(start, start + pageSize)

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const hasActiveFilters = search.trim() !== '' || Object.values(filterValues).some(Boolean)

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-col gap-3 border-b border-border p-3 lg:flex-row lg:items-center">
        {searchKeys && searchKeys.length > 0 && (
          <div className="relative w-full lg:max-w-xs">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-8 w-full rounded-lg border border-border bg-background pr-8 pl-8 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpar pesquisa"
                className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {filters?.map((f) => (
            <select
              key={f.key}
              aria-label={f.label}
              value={filterValues[f.key] ?? ''}
              onChange={(e) => setFilterValues((v) => ({ ...v, [f.key]: e.target.value }))}
              className={cn(
                'h-8 rounded-lg border border-border bg-background px-2 text-xs outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40',
                filterValues[f.key] ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              <option value="">{f.label}: todos</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ))}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('')
                setFilterValues({})
              }}
            >
              Limpar filtros
            </Button>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          {toolbarEnd}
          <span className="tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'registo' : 'registos'}
          </span>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {columns.map((col) => {
                  const sortable = Boolean(col.sortValue)
                  const active = sortKey === col.key
                  return (
                    <TableHead
                      key={col.key}
                      className={cn(
                        'h-9 text-[11px] font-medium tracking-wide whitespace-nowrap text-muted-foreground uppercase',
                        col.align === 'right' && 'text-right',
                        col.align === 'center' && 'text-center',
                        col.headerClassName,
                      )}
                    >
                      {sortable ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          className={cn(
                            'inline-flex items-center gap-1 transition-colors hover:text-foreground',
                            col.align === 'right' && 'flex-row-reverse',
                            active && 'text-foreground',
                          )}
                          aria-label={`Ordenar por ${col.header}`}
                        >
                          {col.header}
                          {active ? (
                            sortDir === 'asc' ? (
                              <ArrowUpIcon className="size-3" />
                            ) : (
                              <ArrowDownIcon className="size-3" />
                            )
                          ) : (
                            <ArrowUpDownIcon className="size-3 opacity-50" />
                          )}
                        </button>
                      ) : (
                        col.header
                      )}
                    </TableHead>
                  )
                })}
                {onRowClick && <TableHead className="w-8" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((row) => (
                <TableRow
                  key={getRowId(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(onRowClick && 'cursor-pointer', dense && 'h-11')}
                >
                  {columns.map((col) => (
                    <TableCell
                      key={col.key}
                      className={cn(
                        'align-middle',
                        col.align === 'right' && 'text-right',
                        col.align === 'center' && 'text-center',
                        col.className,
                      )}
                    >
                      {col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? '—')}
                    </TableCell>
                  ))}
                  {onRowClick && (
                    <TableCell className="w-8 pr-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onRowClick(row)
                        }}
                        aria-label={rowActionLabel}
                        className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <ChevronRightRow className="size-4" />
                      </button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {filtered.length > pageSize && (
        <div className="flex items-center justify-between border-t border-border px-3 py-2.5 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {start + 1}–{Math.min(start + pageSize, filtered.length)} de {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={currentPage === 0}
              aria-label="Página anterior"
            >
              <ChevronLeftIcon className="size-3.5" />
            </Button>
            <span className="px-2 tabular-nums">
              {currentPage + 1} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={currentPage >= totalPages - 1}
              aria-label="Página seguinte"
            >
              <ChevronRightIcon className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
