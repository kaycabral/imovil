import { getServerUser } from '@/lib/auth/server'
import { listProperties } from '@/lib/db'
import { getFeatures } from '@/lib/features'
import type { PropertyStatus } from '@/shared'
import { Main, PageHeader } from '@cbrl/design'
import { Camera, MapPin, Phone, Plus, Receipt } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'
import { ALL, FilterMenu } from '../_components/filter-menu'
import { PropertyList } from './_components/property-list'

const statusFilters: { value: typeof ALL | PropertyStatus; label: string }[] = [
  { value: ALL, label: 'Todos' },
  { value: 'published', label: 'Publicados' },
  { value: 'draft', label: 'Rascunho' },
  { value: 'paused', label: 'Pausados' },
]

type SearchParams = Promise<{ status?: string }>

function isPropertyStatusFilter(value: string | undefined): value is typeof ALL | PropertyStatus {
  return value !== undefined && statusFilters.some((f) => f.value === value)
}

export default async function PropertiesPage({ searchParams }: { searchParams: SearchParams }) {
  // Per-request page (session read looks at the clock), like the dashboard.
  await connection()
  const sp = await searchParams
  const selected: typeof ALL | PropertyStatus = isPropertyStatusFilter(sp.status) ? sp.status : ALL

  const user = await getServerUser()
  const features = getFeatures()
  const allProperties = user ? await listProperties(user.id, { ownerId: user.id }) : []
  const properties =
    selected === ALL ? allProperties : allProperties.filter((p) => p.status === selected)

  const options = statusFilters.map((f) => ({
    ...f,
    count:
      f.value === ALL
        ? allProperties.length
        : allProperties.filter((p) => p.status === f.value).length,
  }))
  const selectedLabel = statusFilters.find((f) => f.value === selected)?.label.toLowerCase()

  return (
    <Main>
      <PageHeader
        title="Meus imóveis"
        description={`${allProperties.length} imóveis no seu portfólio.`}
        actions={
          <FilterMenu
            path="/painel/imoveis"
            filters={[{ param: 'status', label: 'Status', value: selected, options }]}
          />
        }
        primaryAction={{
          label: 'Criar imóvel',
          icon: Plus,
          render: (children) => <Link href="/painel/imoveis/novo">{children}</Link>,
        }}
      />
      <PropertyList
        properties={properties}
        showLeads={features.leads}
        empty={
          selected === ALL
            ? {
                title: 'Nenhum imóvel ainda',
                description: 'Crie o primeiro imóvel para começar a anunciar.',
                action: { label: 'Criar imóvel', href: '/painel/imoveis/novo' },
                suggestionsLabel: 'Antes de começar',
                suggestions: [
                  {
                    icon: <Camera aria-hidden />,
                    title: 'Separe as fotos',
                    description: 'Fotos claras de cada cômodo, até 5 MB cada.',
                  },
                  {
                    icon: <Receipt aria-hidden />,
                    title: 'Some o custo total',
                    description: 'Aluguel, condomínio e IPTU entram no preço mostrado.',
                  },
                  {
                    icon: <MapPin aria-hidden />,
                    title: 'Confirme o endereço',
                    description: 'O bairro e a distância até a via principal aparecem no anúncio.',
                  },
                  {
                    icon: <Phone aria-hidden />,
                    title: 'Cadastre seu WhatsApp',
                    description: 'É por ele que os interessados falam com você.',
                  },
                ],
              }
            : {
                title: `Nenhum imóvel em ${selectedLabel ?? selected}`,
                description: 'Ajuste o filtro para ver outros imóveis.',
                action: { label: 'Ver todos', href: '/painel/imoveis' },
              }
        }
      />
    </Main>
  )
}
