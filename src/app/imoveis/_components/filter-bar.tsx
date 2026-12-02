'use client'

import { propertyKindLabels } from '@/shared'
import { FilterMenu, InputGroup, InputGroupAddon, InputGroupInput, SortMenu } from '@cbrl/design'
import { Search } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useState } from 'react'

type FilterBarProps = {
  neighborhoods: string[]
  kinds: string[]
  totalCount: number
  filteredCount: number
}

type ChoiceKey = 'kind' | 'bairro' | 'rooms' | 'max' | 'pet' | 'furnished' | 'parking'

type Draft = Record<ChoiceKey | 'q' | 'sort', string>

// Widened (key PropertyKind → string) so arbitrary `kind` strings from the URL
// look up without a narrowing assertion; a miss yields `undefined`.
const kindLabels: Record<string, string | undefined> = propertyKindLabels

const DEFAULT_SORT = 'price-asc'
const SORT_OPTIONS = [
  { value: 'price-asc', label: 'Mais barato' },
  { value: 'price-desc', label: 'Mais caro' },
  { value: 'area-desc', label: 'Maior área' },
  { value: 'transit-asc', label: 'Mais perto da via principal' },
]

const CHOICE_KEYS: readonly ChoiceKey[] = [
  'kind',
  'bairro',
  'rooms',
  'max',
  'pet',
  'furnished',
  'parking',
]
const FLAG_KEYS: readonly ChoiceKey[] = ['pet', 'furnished', 'parking']

const PRICE_CAPS = ['1500', '2000', '3000', '4000', '5000']

function readDraft(params: URLSearchParams): Draft {
  const read = (key: ChoiceKey) => {
    const value = params.get(key) ?? ''
    if (FLAG_KEYS.includes(key)) return value === '1' ? '1' : ''
    return value
  }
  return {
    q: params.get('q') ?? '',
    kind: read('kind'),
    bairro: read('bairro'),
    rooms: read('rooms'),
    max: read('max'),
    pet: read('pet'),
    furnished: read('furnished'),
    parking: read('parking'),
    sort: params.get('sort') ?? DEFAULT_SORT,
  }
}

/**
 * The listing toolbar, as in Claude's collection pages: search on the start
 * side, then the count, "Filtros" (one menu holding every filter) and
 * "Ordenar". The URL is the source of truth.
 */
export function FilterBar({ neighborhoods, kinds, totalCount, filteredCount }: FilterBarProps) {
  const router = useRouter()
  const params = useSearchParams()
  const [draft, setDraft] = useState<Draft>(() => readDraft(params))

  const commit = useCallback(
    (next: Draft) => {
      setDraft(next)
      const sp = new URLSearchParams()
      if (next.q) sp.set('q', next.q)
      for (const key of CHOICE_KEYS) if (next[key]) sp.set(key, next[key])
      if (next.sort && next.sort !== DEFAULT_SORT) sp.set('sort', next.sort)
      const qs = sp.toString()
      router.push(qs ? `/imoveis?${qs}` : '/imoveis', { scroll: false })
    },
    [router],
  )

  const set = (key: keyof Draft, value: string) => commit({ ...draft, [key]: value })

  const choice = (key: ChoiceKey, label: string, options: { value: string; label: string }[]) => ({
    key,
    label,
    value: draft[key],
    options,
    onChange: (value: string) => set(key, value),
  })

  const yesOrAny = (label: string) => [
    { value: '', label: 'Tanto faz' },
    { value: '1', label },
  ]

  const filters = [
    choice('kind', 'Tipo', [
      { value: '', label: 'Todos' },
      ...kinds.map((k) => ({ value: k, label: kindLabels[k] ?? k })),
    ]),
    choice('bairro', 'Bairro', [
      { value: '', label: 'Todos' },
      ...neighborhoods.map((n) => ({ value: n, label: n })),
    ]),
    choice('rooms', 'Quartos', [
      { value: '', label: 'Qualquer' },
      { value: '1', label: '1+' },
      { value: '2', label: '2+' },
      { value: '3', label: '3+' },
    ]),
    choice('max', 'Preço até', [
      { value: '', label: 'Qualquer' },
      ...PRICE_CAPS.map((v) => ({ value: v, label: `R$ ${Number(v).toLocaleString('pt-BR')}` })),
    ]),
    choice('pet', 'Pet', yesOrAny('Aceita pet')),
    choice('furnished', 'Mobília', yesOrAny('Mobiliado')),
    choice('parking', 'Vaga', yesOrAny('Com vaga')),
  ]

  const activeCount = CHOICE_KEYS.filter((key) => draft[key] !== '').length
  const clearFilters = () => {
    const next = { ...draft }
    for (const key of CHOICE_KEYS) next[key] = ''
    commit(next)
  }

  return (
    <div className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:gap-4">
      <InputGroup className="md:max-w-md">
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          placeholder="Buscar por bairro ou palavra-chave"
          value={draft.q}
          onChange={(e) => set('q', e.target.value)}
          aria-label="Busca"
        />
      </InputGroup>
      <div className="flex items-center gap-1 md:ml-auto">
        <p className="text-muted-foreground text-ui mr-auto tabular-nums md:mr-2">
          {filteredCount === totalCount
            ? `${totalCount} imóveis`
            : `${filteredCount} de ${totalCount} imóveis`}
        </p>
        <FilterMenu filters={filters} activeCount={activeCount} onClear={clearFilters} />
        <SortMenu options={SORT_OPTIONS} value={draft.sort} onValueChange={(v) => set('sort', v)} />
      </div>
    </div>
  )
}
