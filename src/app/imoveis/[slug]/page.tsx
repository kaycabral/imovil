import { AppMenu } from '@/components/app-menu'
import { BackendUnavailable } from '@/components/backend-unavailable'
import { BrandLink } from '@/components/brand-link'
import { Footer } from '@/components/footer'
import { Header } from '@/components/header'
import { getServerUser } from '@/lib/auth/server'
import { getPropertyBySlug } from '@/lib/db'
import { getBrokerById } from '@/lib/properties/broker'
import { resolveViewerProperty } from '@/lib/properties/viewer-property'
import type { Property } from '@/shared'
import { formatBRLFromCents } from '@cbrl/br/money'
import {
  Badge,
  Banner,
  BannerDescription,
  BannerTitle,
  Button,
  Card,
  CardContent,
  Container,
  DetailHeader,
} from '@cbrl/design'
import { readBackend } from '@cbrl/next/server'
import { Bus, Car, MapPin, Package, PawPrint, Pencil } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache, Suspense } from 'react'
import { Broker } from './_components/broker'
import { Gallery } from './_components/gallery'
import { PropertyMap } from './_components/property-map'

type PageProps = { params: Promise<{ slug: string }> }

// Shared by generateMetadata + the page so one request reads the database once.
// Anonymous read: RLS returns only published listings, so drafts and paused
// ones are read again as the signed-in owner (`loadOwnProperty`).
const loadProperty = cache((slug: string) =>
  readBackend(() => getPropertyBySlug(slug, null), { label: `property ${slug}` }),
)

const loadOwnProperty = cache((slug: string, viewerId: string) =>
  readBackend(() => getPropertyBySlug(slug, viewerId), { label: `own property ${slug}` }),
)

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const result = await loadProperty(slug)
  if (!result.ok) return { title: 'Imovil' }
  const p = result.data
  if (!p) return { title: 'Imóvel não encontrado — Imovil' }
  return {
    title: `${p.title} — Imovil`,
    description: p.subtitle,
    openGraph: {
      title: p.title,
      description: p.subtitle,
      images: [{ url: p.images[0]?.src ?? '' }],
    },
  }
}

// Header and footer are the static shell; everything that depends on the slug
// or the viewer streams in behind Suspense.
export default function PropertyPage({ params }: PageProps) {
  return (
    <main className="flex flex-col">
      <Header>
        <BrandLink className="text-title font-semibold tracking-tight">Imovil</BrandLink>
        <AppMenu />
      </Header>
      <Suspense fallback={<div className="flex-1" />}>
        <PropertyContent params={params} />
      </Suspense>
      <Footer />
    </main>
  )
}

async function PropertyContent({ params }: PageProps) {
  const { slug } = await params
  const anonymous = await loadProperty(slug)
  if (!anonymous.ok) return <UnavailableContent />

  const viewer = await getServerUser()
  const result = await resolveViewerProperty(anonymous, viewer?.id ?? null, (viewerId) =>
    loadOwnProperty(slug, viewerId),
  )
  if (!result.ok) return <UnavailableContent />
  const property = result.data
  if (!property) notFound()
  const isOwner = viewer?.id === property.ownerId
  if (property.status !== 'published' && !isOwner) notFound()
  const showOwnerStatusNotice = isOwner && property.status !== 'published'

  // Broker card is optional: if the profile read fails the listing still renders.
  const ownerId = property.ownerId
  const brokerRead = await readBackend(() => getBrokerById(ownerId, viewer?.id ?? null), {
    label: 'broker',
  })
  const broker = brokerRead.ok ? brokerRead.data : null

  return (
    <>
      {showOwnerStatusNotice && <OwnerStatusBanner status={property.status} />}
      <Container asChild gutter="md" className="flex-1 py-5 md:py-8">
        <article>
          <PropertyDetailHeader property={property} isOwner={isOwner} />
          <TitleBlock property={property} />
          <Gallery images={property.images} />
          <div className="mt-10 grid gap-10 md:mt-12 md:grid-cols-[1fr_380px] md:gap-12">
            <div className="min-w-0">
              <Facts property={property} />
              <Description property={property} />
              <Details details={property.details} />
              <LocationBlock property={property} />
            </div>
            <aside className="md:sticky md:top-6 md:self-start">
              <PriceCard property={property} />
              {broker && (
                <div className="mt-4">
                  <Broker {...broker} />
                </div>
              )}
            </aside>
          </div>
        </article>
      </Container>
    </>
  )
}

function UnavailableContent() {
  return (
    <Container gutter="md" className="flex-1 py-5 md:py-8">
      <BackendUnavailable title="Não conseguimos carregar este imóvel agora" />
    </Container>
  )
}

function OwnerStatusBanner({ status }: { status: Property['status'] }) {
  const copy =
    status === 'draft'
      ? {
          title: 'Este imóvel está em rascunho.',
          body: 'Só você consegue ver esta página. Publique em "Meus imóveis" para que apareça na listagem.',
        }
      : {
          title: 'Este imóvel está pausado.',
          body: 'O anúncio não aparece na listagem pública. Reative em "Meus imóveis" quando quiser voltar.',
        }
  return (
    <div className="bg-background sticky top-0 z-40">
      <Container gutter="md" className="py-2.5">
        <Banner tone="warning">
          <BannerTitle>{copy.title}</BannerTitle>
          <BannerDescription>{copy.body}</BannerDescription>
        </Banner>
      </Container>
    </div>
  )
}

// Claude's detail-page bar: the trail back to the listing on the start side
// and, for the owner, the edit action on the end side.
function PropertyDetailHeader({ property, isOwner }: { property: Property; isOwner: boolean }) {
  return (
    <DetailHeader
      className="-mx-3"
      parents={[
        { label: 'Imóveis', render: (children) => <Link href="/imoveis">{children}</Link> },
        { label: property.city },
      ]}
      title={property.neighborhood}
      actions={
        isOwner ? (
          <Button asChild variant="outline" size="sm">
            <Link href={`/painel/imoveis/${property.id}/editar`}>
              <Pencil aria-hidden />
              Editar
            </Link>
          </Button>
        ) : undefined
      }
    />
  )
}

function TitleBlock({ property }: { property: Property }) {
  return (
    <section className="mt-2">
      <h1 className="font-display text-display md:text-hero break-words">{property.title}</h1>
      <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1.5">
          <MapPin aria-hidden className="size-3.5" />
          <span>
            {property.neighborhood}, {property.city}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Bus aria-hidden className="size-3.5" />
          {property.transitDistanceMin} min de {property.transitLabel.replace(/\s*\(.*\)\s*/, '')}
        </span>
      </div>
    </section>
  )
}

function Facts({ property }: { property: Property }) {
  const facts = [
    { label: 'Área útil', value: `${property.area} m²` },
    { label: 'Quartos', value: String(property.rooms) },
    { label: 'Banheiros', value: '1' },
    { label: 'Vaga', value: property.parking > 0 ? `${property.parking}` : 'Não' },
    { label: 'Andar', value: property.floor ? `${property.floor}º` : '—' },
    { label: 'Ano', value: `${property.builtYear}` },
  ]
  return (
    <section>
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" tone={property.petFriendly ? 'neutral' : undefined}>
          <PawPrint aria-hidden />
          {property.petFriendly ? 'Aceita pet' : 'Não aceita pet'}
        </Badge>
        <Badge variant="outline">
          <MapPin aria-hidden />
          {property.transitDistanceMin} min de {property.transitLabel.replace(/\s*\(.*\)\s*/, '')}
        </Badge>
        {property.parking > 0 && (
          <Badge variant="outline">
            <Car aria-hidden />
            {property.parking} vaga
          </Badge>
        )}
        {!property.furnished && (
          <Badge variant="outline">
            <Package aria-hidden />
            Sem mobília
          </Badge>
        )}
      </div>
      <Card className="mt-6">
        <CardContent className="grid grid-cols-3 gap-y-5 p-5 text-sm md:grid-cols-6 md:p-6">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-muted-foreground text-xs">{f.label}</dt>
              <dd className="mt-1 text-base font-semibold tabular-nums">{f.value}</dd>
            </div>
          ))}
        </CardContent>
      </Card>
    </section>
  )
}

function Description({ property }: { property: Property }) {
  return (
    <section className="mt-10">
      <h2 className="text-title font-semibold tracking-tight">Sobre o imóvel</h2>
      <div className="text-body mt-3 max-w-prose space-y-4">
        {property.description.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </section>
  )
}

function Details({ details }: { details: { label: string; value: string }[] }) {
  return (
    <section className="mt-10">
      <h2 className="text-title font-semibold tracking-tight">Ficha do imóvel</h2>
      <Card className="mt-4 py-0">
        <dl className="divide-y">
          {details.map((d) => (
            <div
              key={d.label}
              className="flex items-baseline justify-between gap-4 px-5 py-3.5 text-sm md:px-6"
            >
              <dt className="text-muted-foreground">{d.label}</dt>
              <dd className="text-right font-medium tabular-nums">{d.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </section>
  )
}

function LocationBlock({ property }: { property: Property }) {
  return (
    <section className="mt-10" id="contact">
      <h2 className="text-title font-semibold tracking-tight">Onde fica</h2>
      <p className="text-muted-foreground mt-2 text-sm">
        {property.neighborhood}, {property.city} · {property.transitLabel}
      </p>
      <div className="mt-4">
        {property.coords ? (
          <PropertyMap coords={property.coords} />
        ) : (
          <div className="bg-sunken flex aspect-[16/10] w-full items-center justify-center rounded-xl border">
            <p className="text-muted-foreground text-sm">
              Localização no mapa não disponível para este imóvel.
            </p>
          </div>
        )}
      </div>
      <p className="text-muted-foreground mt-3 text-xs">
        A área no mapa é aproximada (~300m). Endereço completo é enviado após confirmação da visita.
      </p>
    </section>
  )
}

function PriceCard({ property }: { property: Property }) {
  const isRental = property.deal === 'rental'
  const total = property.price + property.condo + property.iptu
  return (
    <Card>
      <CardContent className="p-5 md:p-6">
        <div className="flex items-baseline gap-1.5">
          <span className="text-display font-semibold tabular-nums">
            {formatBRLFromCents(property.price)}
          </span>
          {isRental && <span className="text-muted-foreground text-sm">/mês</span>}
        </div>
        <p className="text-muted-foreground mt-0.5 text-xs">{isRental ? 'Aluguel' : 'Venda'}</p>

        <dl className="mt-4 space-y-2 text-sm">
          <Row label={isRental ? 'Aluguel' : 'Valor'} value={formatBRLFromCents(property.price)} />
          <Row label="Condomínio" value={formatBRLFromCents(property.condo)} />
          <Row label="IPTU" value={formatBRLFromCents(property.iptu)} />
          {isRental && (
            <div className="flex items-baseline justify-between border-t pt-3">
              <dt className="font-semibold">Total mensal</dt>
              <dd className="text-base font-bold tabular-nums">{formatBRLFromCents(total)}</dd>
            </div>
          )}
        </dl>

        <Button className="mt-5 w-full">Agendar visita</Button>
        <p className="text-muted-foreground mt-2.5 text-center text-xs">
          Sem compromisso · resposta em até 2h em dias úteis
        </p>
      </CardContent>
    </Card>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}
