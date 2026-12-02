'use client'

import { PropertyStatusBadge, propertyStatusLabel } from '@/app/painel/_components/status-badges'
import type { Property } from '@/shared'
import { formatBRLFromCents } from '@cbrl/br/money'
import { type EmptyStateProps, List, ListItemMedia } from '@cbrl/design'
import { Home } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { PropertyStatusMenu } from './property-status-menu'

export function propertySummary(p: Pick<Property, 'neighborhood' | 'area' | 'rooms'>) {
  return `${p.neighborhood} · ${p.area} m² · ${p.rooms} ${p.rooms === 1 ? 'quarto' : 'quartos'}`
}

export function propertyPrice(p: Pick<Property, 'price' | 'deal'>) {
  return `${formatBRLFromCents(p.price)}${p.deal === 'rental' ? '/mês' : ''}`
}

/** The cover photo in the list's leading tile (house glyph when there is none). */
export function PropertyCover({ p }: { p: Pick<Property, 'images'> }) {
  const cover = p.images[0]
  return (
    <ListItemMedia aria-hidden>
      {cover ? <Image src={cover.src} alt="" width={36} height={36} /> : <Home />}
    </ListItemMedia>
  )
}

/** "Meus imóveis": one DS list row per property, status menu at the end. */
export function PropertyList({
  properties,
  showLeads,
  empty,
  filteredEmpty,
  isFiltered,
}: {
  properties: readonly Property[]
  showLeads: boolean
  empty: EmptyStateProps
  /** Shown instead of `empty` while a filter is on. */
  filteredEmpty?: EmptyStateProps
  isFiltered?: boolean
}) {
  return (
    <List<Property>
      items={properties}
      getKey={(p) => p.id}
      linkComponent={Link}
      empty={empty}
      filteredEmpty={filteredEmpty}
      isFiltered={isFiltered}
      renderItem={(p) => ({
        leading: <PropertyCover p={p} />,
        title: p.title,
        // Phones hide the pill (DS): the status leads the one-line description.
        badge: <PropertyStatusBadge status={p.status} />,
        description: (
          <>
            <span className="md:hidden">{propertyStatusLabel[p.status]} · </span>
            {propertySummary(p)}
          </>
        ),
        meta: showLeads ? '0 leads' : undefined,
        trailing: propertyPrice(p),
        actions: <PropertyStatusMenu id={p.id} status={p.status} slug={p.slug} />,
        // Same as the dashboard's rows: the row opens the listing (a long press
        // on a phone previews it); the ⋯ keeps its own actions.
        href: `/imoveis/${p.slug}`,
      })}
    />
  )
}
