import type { Property } from '@/shared'
import { describe, expect, it, vi } from 'vitest'
import { resolveViewerProperty } from './viewer-property'

function makeProperty(overrides: Partial<Property> = {}): Property {
  return {
    id: 'id',
    slug: 'slug',
    ownerId: 'owner-1',
    status: 'draft',
    kind: 'apartment',
    deal: 'rental',
    title: 'Apartamento teste',
    subtitle: '',
    postalCode: '00000000',
    street: '',
    neighborhood: 'Adrianópolis',
    city: 'Manaus',
    state: 'AM',
    price: 280000,
    condo: 0,
    iptu: 0,
    area: 50,
    rooms: 2,
    suites: 0,
    parking: 0,
    petFriendly: false,
    furnished: false,
    transitDistanceMin: 10,
    transitLabel: 'Av.',
    builtYear: 2020,
    description: ['x'],
    details: [],
    images: [{ path: 'p', src: 'https://x/y', alt: 'a' }],
    coords: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

const property = makeProperty()

describe('resolveViewerProperty', () => {
  it('keeps a published listing found anonymously, without a second read', async () => {
    const readAsViewer = vi.fn()
    const result = await resolveViewerProperty(
      { ok: true, data: property },
      'owner-1',
      readAsViewer,
    )
    expect(result).toEqual({ ok: true, data: property })
    expect(readAsViewer).not.toHaveBeenCalled()
  })

  it('reads again as the signed-in viewer when the anonymous read finds nothing', async () => {
    const readAsViewer = vi.fn().mockResolvedValue({ ok: true, data: property })
    const result = await resolveViewerProperty({ ok: true, data: null }, 'owner-1', readAsViewer)
    expect(readAsViewer).toHaveBeenCalledWith('owner-1')
    expect(result).toEqual({ ok: true, data: property })
  })

  it('returns not found to an anonymous visitor', async () => {
    const readAsViewer = vi.fn()
    const result = await resolveViewerProperty({ ok: true, data: null }, null, readAsViewer)
    expect(result).toEqual({ ok: true, data: null })
    expect(readAsViewer).not.toHaveBeenCalled()
  })

  it('keeps a backend failure instead of retrying as the viewer', async () => {
    const readAsViewer = vi.fn()
    const result = await resolveViewerProperty({ ok: false }, 'owner-1', readAsViewer)
    expect(result).toEqual({ ok: false })
    expect(readAsViewer).not.toHaveBeenCalled()
  })

  it('surfaces a failure of the viewer read', async () => {
    const readAsViewer = vi.fn().mockResolvedValue({ ok: false })
    const result = await resolveViewerProperty({ ok: true, data: null }, 'owner-1', readAsViewer)
    expect(result).toEqual({ ok: false })
  })
})
