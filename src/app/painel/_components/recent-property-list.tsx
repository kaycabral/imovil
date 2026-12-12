'use client'

import {
  PropertyCover,
  propertyPrice,
  propertySummary,
} from '@/app/painel/imoveis/_components/property-list'
import type { Property } from '@/shared'
import { List } from '@cbrl/design'
import Link from 'next/link'
import { useOpenNewProperty } from './new-property-host'
import { PropertyStatusBadge } from './status-badges'

/** Dashboard: the latest properties as DS list rows, each opening its public page. */
export function RecentPropertyList({ properties }: { properties: readonly Property[] }) {
  const openNewProperty = useOpenNewProperty()
  return (
    <List<Property>
      items={properties}
      getKey={(p) => p.id}
      linkComponent={Link}
      empty={{
        title: 'Nenhum imóvel ainda',
        description: 'Crie o primeiro imóvel para começar a anunciar.',
        action: { label: 'Novo imóvel', onClick: openNewProperty },
      }}
      renderItem={(p) => ({
        leading: <PropertyCover p={p} />,
        title: p.title,
        badge: <PropertyStatusBadge status={p.status} />,
        description: propertySummary(p),
        trailing: propertyPrice(p),
        href: `/imoveis/${p.slug}`,
      })}
    />
  )
}
