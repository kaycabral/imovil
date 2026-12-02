'use client'

import { Button, DetailHeader } from '@cbrl/design'
import { Pencil } from 'lucide-react'
import Link from 'next/link'

/**
 * Claude's detail-page bar: the trail back to the listing on the start side
 * and, for the owner, the edit action on the end side. A client component
 * because the trail's `render` callbacks cannot cross the server boundary.
 */
export function PropertyDetailHeader({
  id,
  city,
  neighborhood,
  isOwner,
}: {
  id: string
  city: string
  neighborhood: string
  isOwner: boolean
}) {
  return (
    <DetailHeader
      className="-mx-3"
      parents={[
        { label: 'Imóveis', render: (children) => <Link href="/imoveis">{children}</Link> },
        { label: city },
      ]}
      title={neighborhood}
      actions={
        isOwner ? (
          <Button asChild variant="outline" size="sm">
            <Link href={`/painel/imoveis/${id}/editar`}>
              <Pencil aria-hidden />
              Editar
            </Link>
          </Button>
        ) : undefined
      }
    />
  )
}
