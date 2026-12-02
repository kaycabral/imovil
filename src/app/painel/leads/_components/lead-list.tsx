'use client'

import { LeadStatusBadge } from '@/app/painel/_components/status-badges'
import { leadStatusLabel, type Lead } from '@/app/painel/_data/leads'
import { whatsappUrl } from '@cbrl/br/phone'
import { Avatar, AvatarFallback, Button, initials, List, type EmptyStateProps } from '@cbrl/design'

/** A lead plus the title of the property it asked about (`null` when unknown). */
export type LeadRow = Lead & { propertyTitle: string | null }

function formatDate(iso: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

/**
 * Leads as DS list rows: initials avatar, name + status, the property of
 * interest as the description, the date as meta. `compact` (dashboard) drops
 * the contact buttons.
 */
export function LeadList({
  leads,
  empty,
  filteredEmpty,
  isFiltered,
  compact = false,
}: {
  leads: readonly LeadRow[]
  empty?: EmptyStateProps
  /** Shown instead of `empty` while a filter is on. */
  filteredEmpty?: EmptyStateProps
  isFiltered?: boolean
  compact?: boolean
}) {
  return (
    <List<LeadRow>
      items={leads}
      getKey={(l) => l.id}
      empty={empty}
      filteredEmpty={filteredEmpty}
      isFiltered={isFiltered}
      renderItem={(lead) => {
        const waHref = whatsappUrl(lead.phone, `Olá ${lead.name.split(' ')[0]}, tudo bem?`)
        return {
          leading: (
            <Avatar>
              <AvatarFallback>{initials(lead.name)}</AvatarFallback>
            </Avatar>
          ),
          title: lead.name,
          badge: <LeadStatusBadge status={lead.status} />,
          // Phones hide the pill (DS): the status leads the description.
          description: (
            <>
              <span className="md:hidden">{leadStatusLabel[lead.status]} · </span>
              {lead.note
                ? `${lead.propertyTitle ?? lead.propertySlug} · “${lead.note}”`
                : (lead.propertyTitle ?? lead.propertySlug)}
            </>
          ),
          meta: compact ? undefined : formatDate(lead.createdAt),
          actions: compact ? undefined : (
            <>
              {waHref && (
                <Button asChild variant="outline" size="sm">
                  <a href={waHref} target="_blank" rel="noreferrer">
                    WhatsApp
                  </a>
                </Button>
              )}
              <Button asChild variant="outline" size="sm">
                <a href={`tel:${lead.phone.replace(/\D/g, '')}`} aria-label={`Ligar ${lead.phone}`}>
                  Ligar
                </a>
              </Button>
            </>
          ),
        }
      }}
    />
  )
}
