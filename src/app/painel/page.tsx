import { getServerUser } from '@/lib/auth/server'
import { getPropertyBySlug, listProperties } from '@/lib/db'
import { getFeatures } from '@/lib/features'
import { Button, Main, PageHeader, StatCard } from '@cbrl/design'
import type { Route } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { RecentPropertyList } from './_components/recent-property-list'
import { countByStatus, listLeads } from './_data/leads'
import { LeadList } from './leads/_components/lead-list'

export default async function DashboardOverviewPage() {
  // Per-request page: the session read below looks at the clock (token
  // expiry). Under cacheComponents the page prerenders apart from the
  // layout, so it opts into request time itself (Next's "Dynamic" fix for
  // "unstable value Date.now() while prerendering").
  await connection()
  const user = await getServerUser()
  const features = getFeatures()
  // `name` rides the DecodedIdToken index signature (`[key: string]: any`),
  // so narrow it at the read boundary before splitting.
  const userName = typeof user?.name === 'string' ? user.name : null
  const firstName = userName?.split(/\s+/)[0] ?? user?.email?.split('@')[0] ?? null
  const greeting = firstName ? `Olá, ${firstName}.` : 'Olá.'

  const properties = user ? await listProperties(user.id, { ownerId: user.id }) : []
  const recentProperties = properties.slice(0, 4)

  return (
    <Main>
      <PageHeader
        title="Painel"
        description={`${greeting} Aqui está o resumo do seu portfólio hoje.`}
      />
      {features.leads ? (
        <LeadsAwareDashboard
          viewerId={user?.id ?? null}
          properties={properties}
          recentProperties={recentProperties}
        />
      ) : (
        <PropertiesOnlyDashboard properties={properties} recentProperties={recentProperties} />
      )}
    </Main>
  )
}

type Property = Awaited<ReturnType<typeof listProperties>>[number]

function SectionHeader({ title, href }: { title: string; href: Route }) {
  return (
    <div className="mb-2 flex items-center justify-between">
      <h2 className="text-title font-semibold tracking-tight">{title}</h2>
      <Button asChild variant="link" size="sm">
        <Link href={href}>Ver todos</Link>
      </Button>
    </div>
  )
}

function PropertiesOnlyDashboard({
  properties,
  recentProperties,
}: {
  properties: Property[]
  recentProperties: Property[]
}) {
  return (
    <>
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard label="Imóveis publicados" value={properties.length} hint="na região de Manaus" />
        <StatCard label="Rascunhos" value={properties.filter((p) => p.status === 'draft').length} />
      </section>
      <section>
        <SectionHeader title="Últimos imóveis" href="/painel/imoveis" />
        <RecentPropertyList properties={recentProperties} />
      </section>
    </>
  )
}

async function LeadsAwareDashboard({
  viewerId,
  properties,
  recentProperties,
}: {
  viewerId: string | null
  properties: Property[]
  recentProperties: Property[]
}) {
  const leads = listLeads()
  const recentLeads = await Promise.all(
    leads.slice(0, 5).map(async (l) => ({
      ...l,
      propertyTitle: (await getPropertyBySlug(l.propertySlug, viewerId))?.title ?? null,
    })),
  )
  const counts = countByStatus()
  const totalLeads = leads.length
  const conversion = totalLeads ? Math.round((counts.fechado / totalLeads) * 100) : 0

  return (
    <>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Imóveis publicados" value={properties.length} hint="na região de Manaus" />
        <StatCard
          label="Leads novos"
          value={counts.novo}
          trend={{ direction: 'up', label: '+2 nas últimas 24h', tone: 'positive' }}
        />
        <StatCard
          label="Visitas agendadas"
          value={counts['visita-agendada']}
          hint="próximos 7 dias"
        />
        <StatCard
          label="Conversão"
          value={`${conversion}%`}
          trend={{
            direction: conversion >= 10 ? 'up' : 'flat',
            tone: conversion >= 10 ? 'positive' : 'neutral',
            label: `${counts.fechado} fechados / ${totalLeads} leads`,
          }}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section>
          <SectionHeader title="Últimos imóveis" href="/painel/imoveis" />
          <RecentPropertyList properties={recentProperties} />
        </section>

        <section>
          <SectionHeader title="Leads recentes" href="/painel/leads" />
          <LeadList
            leads={recentLeads}
            compact
            empty={{
              title: 'Nenhum lead ainda',
              description: 'Quem se interessar pelos seus imóveis aparece aqui.',
            }}
          />
        </section>
      </div>
    </>
  )
}
