import { ALL, FilterMenu } from '@/app/painel/_components/filter-menu'
import { getServerUser } from '@/lib/auth/server'
import { listProperties } from '@/lib/db'
import { getFeatures } from '@/lib/features'
import { NEW_PROPERTY_HREF } from '@/lib/painel-nav'
import type { PropertyStatus } from '@/shared'
import { Main, PageHeader } from '@cbrl/design'
import { Camera, MapPin, Phone, Plus, Receipt } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'
import { PropertyList } from './property-list'

const statusFilters: { value: typeof ALL | PropertyStatus; label: string }[] = [
  { value: ALL, label: 'Todos' },
  { value: 'published', label: 'Publicados' },
  { value: 'draft', label: 'Rascunho' },
  { value: 'paused', label: 'Pausados' },
]

function isPropertyStatusFilter(value: string | undefined): value is typeof ALL | PropertyStatus {
  return value !== undefined && statusFilters.some((f) => f.value === value)
}

/**
 * "Meus imóveis": the page itself, and the backdrop of the create and edit
 * dialogs (their routes render it with the dialog on top, so the list stays
 * in place behind them).
 */
export async function PropertiesScreen({
  status,
  children,
}: {
  status?: string
  /** The dialog open over the list. */
  children?: React.ReactNode
}) {
  // Per-request page (session read looks at the clock), like the dashboard.
  await connection()
  const selected: typeof ALL | PropertyStatus = isPropertyStatusFilter(status) ? status : ALL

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

  return (
    <Main>
      <PageHeader
        title="Meus imóveis"
        actions={
          <FilterMenu
            path="/painel/imoveis"
            filters={[{ param: 'status', label: 'Status', value: selected, options }]}
          />
        }
        primaryAction={{
          label: 'Novo imóvel',
          icon: Plus,
          render: (content) => <Link href={NEW_PROPERTY_HREF}>{content}</Link>,
        }}
      />
      <PropertyList
        properties={properties}
        showLeads={features.leads}
        isFiltered={selected !== ALL}
        filteredEmpty={{
          title: 'Nenhum imóvel corresponde a esses filtros.',
          action: { label: 'Limpar filtros', href: '/painel/imoveis' },
          // Phones float the create action; clearing stays in place.
          actionPlacement: 'inline',
        }}
        empty={{
          title: 'Nenhum imóvel ainda',
          description: 'Crie o primeiro imóvel para começar a anunciar.',
          action: { label: 'Novo imóvel', href: NEW_PROPERTY_HREF },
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
        }}
      />
      {children}
    </Main>
  )
}
