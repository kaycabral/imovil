'use client'

import { EmptyState, type EmptyStateSuggestion } from '@cbrl/design'
import { Search, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'

// Filters worth loosening first, in the order a renter usually gives up on them.
const LOOSEN: readonly { key: string; title: string; description: string }[] = [
  { key: 'max', title: 'Tirar o limite de preço', description: 'Ver imóveis de qualquer valor' },
  { key: 'bairro', title: 'Qualquer bairro', description: 'Buscar na cidade inteira' },
  { key: 'rooms', title: 'Qualquer número de quartos', description: 'Incluir kitnets e studios' },
  { key: 'q', title: 'Tirar a palavra-chave', description: 'Manter só os filtros' },
]

/**
 * Listing with no match: each active filter that usually narrows too much
 * becomes a one-click suggestion to drop it, as in Claude's empty pages.
 */
export function ListingEmpty() {
  const router = useRouter()
  const params = useSearchParams()

  const without = (key: string) => {
    const next = new URLSearchParams(params)
    next.delete(key)
    const qs = next.toString()
    router.push(qs ? `/imoveis?${qs}` : '/imoveis', { scroll: false })
  }

  const suggestions: EmptyStateSuggestion[] = LOOSEN.filter(({ key }) => params.has(key)).map(
    ({ key, title, description }) => ({
      title,
      description,
      icon: <X aria-hidden />,
      onSelect: () => without(key),
    }),
  )

  return (
    <EmptyState
      className="mt-10"
      variant="plain"
      icon={<Search />}
      title="Nenhum imóvel com esses filtros"
      description="Tenta afrouxar algum filtro ou limpar tudo e começar de novo."
      actionSlot={<Link href="/imoveis">Limpar filtros</Link>}
      suggestions={suggestions.length > 0 ? suggestions : undefined}
      suggestionsLabel="Sugestões para ampliar a busca"
    />
  )
}
