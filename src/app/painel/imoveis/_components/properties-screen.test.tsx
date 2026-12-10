import type { Property } from '@/shared'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PropertiesScreen } from './properties-screen'

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/lib/auth/server', () => ({ getServerUser: () => Promise.resolve({ id: 'u1' }) }))
vi.mock('@/lib/features', () => ({ getFeatures: () => ({ leads: false }) }))
vi.mock('@/app/actions/properties', () => ({ setPropertyStatus: vi.fn() }))

function property(id: string, status: Property['status']): Property {
  return {
    id,
    slug: `imovel-${id}`,
    ownerId: 'u1',
    status,
    kind: 'apartment',
    deal: 'rental',
    title: `Imóvel ${id}`,
    subtitle: '',
    postalCode: '69057070',
    street: 'Rua',
    neighborhood: 'Flores',
    city: 'Manaus',
    state: 'AM',
    price: 100000,
    condo: 0,
    iptu: 0,
    area: 50,
    rooms: 2,
    suites: 0,
    parking: 0,
    petFriendly: false,
    furnished: false,
    transitDistanceMin: 0,
    transitLabel: '',
    builtYear: 2020,
    description: ['Desc.'],
    details: [],
    images: [],
    coords: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

const listProperties = vi.fn<() => Promise<Property[]>>()
vi.mock('@/lib/db', () => ({ listProperties: () => listProperties() }))

describe('PropertiesScreen', () => {
  it('filtra por status e deixa o dialog por cima da lista', async () => {
    listProperties.mockResolvedValue([property('a', 'published'), property('b', 'draft')])
    render(await PropertiesScreen({ status: 'draft', children: <p>dialog</p> }))
    expect(screen.getByText('Imóvel b')).toBeInTheDocument()
    expect(screen.queryByText('Imóvel a')).toBeNull()
    expect(screen.getByText('dialog')).toBeInTheDocument()
  })

  it('sem imóveis mostra o estado vazio com "Novo imóvel"', async () => {
    listProperties.mockResolvedValue([])
    render(await PropertiesScreen({ status: 'qualquer' }))
    expect(screen.getByText('Nenhum imóvel ainda')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Novo imóvel/ }).length).toBeGreaterThan(0)
  })
})
