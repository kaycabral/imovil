'use client'

import { FilterMenu as DesignFilterMenu } from '@cbrl/design'
import { useRouter, useSearchParams } from 'next/navigation'

/** The value of an option that clears its filter (the URL param is dropped). */
export const ALL = 'todos'

export type FilterOption = { value: string; label: string; count?: number }

export type FilterConfig = {
  /** URL search param the filter writes. */
  param: string
  label: string
  /** Current value (`ALL` when unfiltered). */
  value: string
  /** Every option, the `ALL` one first. */
  options: readonly FilterOption[]
}

function optionLabel({ label, count }: FilterOption) {
  return count === undefined ? label : `${label} (${count})`
}

/**
 * The DS `FilterMenu` bound to the URL (the source of truth): each choice
 * writes its search param, `ALL` drops it.
 */
export function FilterMenu({
  path,
  filters,
}: {
  /** The page the filters belong to. */
  path: '/painel/imoveis' | '/painel/leads'
  filters: readonly FilterConfig[]
}) {
  const router = useRouter()
  const searchParams = useSearchParams()

  function navigate(params: URLSearchParams) {
    const query = params.toString()
    router.replace(query ? `${path}?${query}` : path, { scroll: false })
  }

  function setFilter(param: string, value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value === '' || value === ALL) params.delete(param)
    else params.set(param, value)
    navigate(params)
  }

  function clear() {
    const params = new URLSearchParams(searchParams.toString())
    for (const f of filters) params.delete(f.param)
    navigate(params)
  }

  return (
    <DesignFilterMenu
      // Few filters with few options each: Claude's "Agendados" flat sections.
      layout="flat"
      activeCount={filters.filter((f) => f.value !== ALL).length}
      onClear={clear}
      filters={filters.map((f) => ({
        key: f.param,
        label: f.label,
        value: f.value === ALL ? '' : f.value,
        options: f.options.map((o) => ({
          value: o.value === ALL ? '' : o.value,
          label: optionLabel(o),
        })),
        onChange: (value: string) => setFilter(f.param, value),
      }))}
    />
  )
}
