import { PropertyList } from '@/app/painel/imoveis/_components/property-list'
import type { LeadRow } from '@/app/painel/leads/_components/lead-list'
import { LeadList } from '@/app/painel/leads/_components/lead-list'
import type { Property } from '@/shared'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RecentPropertyList } from './recent-property-list'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))
vi.mock('./new-property-host', () => ({ useOpenNewProperty: () => vi.fn() }))
vi.mock('@/app/actions/properties', () => ({ setPropertyStatus: vi.fn() }))

const base: Property = {
  id: 'abc123',
  slug: 'apto-centro',
  ownerId: 'uid-1',
  status: 'published',
  kind: 'apartment',
  deal: 'rental',
  title: 'Apartamento no Centro',
  subtitle: 'Teste',
  postalCode: '69057070',
  street: 'Rua Teste',
  neighborhood: 'Centro',
  city: 'Manaus',
  state: 'AM',
  coords: null,
  price: 280000,
  condo: 45000,
  iptu: 8500,
  area: 60,
  rooms: 2,
  suites: 0,
  parking: 1,
  petFriendly: true,
  furnished: false,
  transitDistanceMin: 10,
  transitLabel: 'Av. Djalma Batista (linha executiva)',
  builtYear: 1998,
  description: ['Descrição'],
  details: [],
  images: [{ path: 'p/1', src: 'https://images.unsplash.com/photo-1', alt: 'capa' }],
  createdAt: '2026-04-01T00:00:00.000Z',
  updatedAt: '2026-04-01T00:00:00.000Z',
}

function property(overrides: Partial<Property>): Property {
  return { ...base, ...overrides }
}

describe('PropertyList', () => {
  it('mostra título, resumo, status e preço de cada imóvel', () => {
    render(
      <PropertyList
        properties={[
          property({}),
          property({ id: 'p2', status: 'draft', rooms: 1, deal: 'sale', images: [] }),
        ]}
        showLeads
        empty={{ title: 'Nada' }}
      />,
    )

    expect(screen.getAllByText('Apartamento no Centro')).toHaveLength(2)
    expect(screen.getByText('Centro · 60 m² · 2 quartos')).toBeInTheDocument()
    expect(screen.getByText('Centro · 60 m² · 1 quarto')).toBeInTheDocument()
    expect(screen.getByText('Publicado')).toBeInTheDocument()
    expect(screen.getByText('Rascunho')).toBeInTheDocument()
    expect(screen.getByText(/R\$\s?2\.800,00\/mês/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Ações do imóvel' })).toHaveLength(2)
  })

  it('mostra o estado vazio quando não há imóveis', () => {
    render(
      <PropertyList properties={[]} showLeads={false} empty={{ title: 'Nenhum imóvel ainda' }} />,
    )
    expect(screen.getByText('Nenhum imóvel ainda')).toBeInTheDocument()
  })
})

describe('RecentPropertyList', () => {
  it('cada linha abre o anúncio público', () => {
    render(<RecentPropertyList properties={[property({ status: 'paused' })]} />)
    expect(screen.getByRole('link', { name: /Apartamento no Centro/ })).toHaveAttribute(
      'href',
      '/imoveis/apto-centro',
    )
    expect(screen.getByText('Pausado')).toBeInTheDocument()
  })
})

const lead: LeadRow = {
  id: 'l1',
  name: 'Paulo Menezes',
  phone: '+55 92 98111-2200',
  propertySlug: 'apto-centro',
  propertyTitle: 'Apartamento no Centro',
  createdAt: '2026-04-19T14:20:00-04:00',
  status: 'visita-agendada',
  note: 'Vai visitar sábado',
}

describe('LeadList', () => {
  it('mostra o lead com status, imóvel e contatos', () => {
    render(<LeadList leads={[lead, { ...lead, id: 'l2', note: undefined, propertyTitle: null }]} />)

    expect(screen.getAllByText('Paulo Menezes')).toHaveLength(2)
    expect(screen.getAllByText('Visita agendada')).toHaveLength(2)
    expect(screen.getByText('Apartamento no Centro · “Vai visitar sábado”')).toBeInTheDocument()
    expect(screen.getByText('apto-centro')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'WhatsApp' })[0]).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me'),
    )
    expect(screen.getAllByRole('link', { name: /Ligar/ })[0]).toHaveAttribute(
      'href',
      'tel:5592981112200',
    )
  })

  it('compacto (painel) esconde os contatos', () => {
    render(<LeadList leads={[lead]} compact />)
    expect(screen.queryByRole('link', { name: 'WhatsApp' })).not.toBeInTheDocument()
  })
})
