import type { PropertyStatus } from '@/shared'
import { Badge } from '@cbrl/design'
import { leadStatusLabel, type LeadStatus } from '../_data/leads'

type BadgeVariant = 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'info'

const propertyVariant: Record<PropertyStatus, BadgeVariant> = {
  published: 'success',
  draft: 'secondary',
  paused: 'warning',
}

export const propertyStatusLabel: Record<PropertyStatus, string> = {
  published: 'Publicado',
  draft: 'Rascunho',
  paused: 'Pausado',
}

const leadVariant: Record<LeadStatus, BadgeVariant> = {
  novo: 'info',
  'em-contato': 'secondary',
  'visita-agendada': 'default',
  fechado: 'success',
  descartado: 'outline',
}

export function PropertyStatusBadge({ status }: { status: PropertyStatus }) {
  return <Badge variant={propertyVariant[status]}>{propertyStatusLabel[status]}</Badge>
}

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  return <Badge variant={leadVariant[status]}>{leadStatusLabel[status]}</Badge>
}
