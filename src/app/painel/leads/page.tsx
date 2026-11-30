import { getServerUser } from '@/lib/auth/server'
import { getPropertyBySlug } from '@/lib/db'
import { getFeatures } from '@/lib/features'
import { Main, PageHeader } from '@cbrl/design'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { ALL, FilterMenu } from '../_components/filter-menu'
import { countByStatus, leadStatusLabel, listLeads, type LeadStatus } from '../_data/leads'
import { LeadList } from './_components/lead-list'

const statusOrder: LeadStatus[] = ['novo', 'em-contato', 'visita-agendada', 'fechado', 'descartado']

function isLeadStatus(value: string | undefined): value is LeadStatus {
  return value !== undefined && (statusOrder as string[]).includes(value)
}

type SearchParams = Promise<{ status?: string }>

export default async function LeadsListPage({ searchParams }: { searchParams: SearchParams }) {
  const features = getFeatures()
  if (!features.leads) notFound()

  // Per-request page (session read looks at the clock), like the dashboard.
  await connection()
  const sp = await searchParams
  const selected: typeof ALL | LeadStatus = isLeadStatus(sp.status) ? sp.status : ALL

  const allLeads = listLeads()
  const leads = selected === ALL ? allLeads : allLeads.filter((l) => l.status === selected)
  const counts = countByStatus()
  const viewerId = (await getServerUser())?.id ?? null
  const rows = await Promise.all(
    leads.map(async (l) => ({
      ...l,
      propertyTitle: (await getPropertyBySlug(l.propertySlug, viewerId))?.title ?? null,
    })),
  )
  const options = [
    { value: ALL, label: 'Todos', count: allLeads.length },
    ...statusOrder.map((s) => ({ value: s, label: leadStatusLabel[s], count: counts[s] })),
  ]

  return (
    <Main>
      <PageHeader
        title="Leads"
        description="Interessados nos seus imóveis. Atualize status conforme conversa avança."
        actions={
          <FilterMenu
            path="/painel/leads"
            filters={[{ param: 'status', label: 'Status', value: selected, options }]}
          />
        }
      />
      <LeadList
        leads={rows}
        empty={
          selected === ALL
            ? {
                title: 'Nenhum lead ainda',
                description:
                  'Assim que algum cliente entrar em contato pelos imóveis, aparece aqui.',
              }
            : {
                title: 'Nenhum lead nesse status',
                description: 'Ajuste o filtro para ver outros leads.',
                action: { label: 'Ver todos', href: '/painel/leads' },
              }
        }
      />
    </Main>
  )
}
