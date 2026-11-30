'use client'

import {
  AppBarActions,
  AppBarButton,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuDrill,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@cbrl/design'
import { ListFilter } from 'lucide-react'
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
 * The painel's filter menu, as the Claude app does it: each filter a
 * drill-in "Label / value ›" with radio options, then "Limpar filtros".
 * Phones open it from a round button in the app bar; larger screens from an
 * outline "Filtros" button. The URL stays the source of truth.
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
  const count = filters.filter((f) => f.value !== ALL).length

  function navigate(params: URLSearchParams) {
    const query = params.toString()
    router.replace(query ? `${path}?${query}` : path, { scroll: false })
  }

  function setFilter(param: string, value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value === ALL) params.delete(param)
    else params.set(param, value)
    navigate(params)
  }

  function clear() {
    const params = new URLSearchParams(searchParams.toString())
    for (const f of filters) params.delete(f.param)
    navigate(params)
  }

  const content = (
    <DropdownMenuContent align="end" className="w-72">
      {filters.map((f) => (
        <DropdownMenuDrill
          key={f.param}
          label={f.label}
          value={f.options.find((o) => o.value === f.value)?.label ?? ''}
        >
          <DropdownMenuRadioGroup value={f.value} onValueChange={(v) => setFilter(f.param, v)}>
            {f.options.map((o) => (
              <DropdownMenuRadioItem key={o.value} value={o.value}>
                {optionLabel(o)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuDrill>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem disabled={count === 0} onSelect={clear}>
        Limpar filtros
      </DropdownMenuItem>
    </DropdownMenuContent>
  )

  return (
    <>
      <AppBarActions>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <AppBarButton aria-label={count > 0 ? `Filtros (${count})` : 'Filtros'}>
              <ListFilter />
            </AppBarButton>
          </DropdownMenuTrigger>
          {content}
        </DropdownMenu>
      </AppBarActions>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="max-md:hidden">
            <ListFilter /> Filtros
            {count > 0 && <Badge>{count}</Badge>}
          </Button>
        </DropdownMenuTrigger>
        {content}
      </DropdownMenu>
    </>
  )
}
