'use client'

import { PropertyStatusBadge, propertyStatusLabel } from '@/app/painel/_components/status-badges'
import type { Property } from '@/shared'
import { formatBRLFromCents } from '@cbrl/br/money'
import { type EmptyStateProps, List, ListItemMedia } from '@cbrl/design'
import { Home } from 'lucide-react'
import Image from 'next/image'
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
      {cover ? (
        <Image
          src={cover.src}
          alt=""
          width={36}
          height={36}
          className="size-full rounded-lg object-cover"
        />
      ) : (
        <Home />
      )}
    </ListItemMedia>
  )
}

/** "Meus imóveis": one DS list row per property, status menu at the end. */
export function PropertyList({
  properties,
  showLeads,
  empty,
}: {
  properties: readonly Property[]
  showLeads: boolean
  empty: EmptyStateProps
}) {
  return (
    <List<Property>
      items={properties}
      getKey={(p) => p.id}
      empty={empty}
      renderItem={(p) => ({
        leading: <PropertyCover p={p} />,
        title: p.title,
        // Phones: no room for the pill; the status leads the one-line description.
        badge: (
          <span className="max-md:hidden">
            <PropertyStatusBadge status={p.status} />
          </span>
        ),
        description: (
          <>
            <span className="md:hidden">{propertyStatusLabel[p.status]} · </span>
            {propertySummary(p)}
          </>
        ),
        meta: showLeads ? '0 leads' : undefined,
        trailing: propertyPrice(p),
        actions: <PropertyStatusMenu id={p.id} status={p.status} slug={p.slug} />,
      })}
    />
  )
}
