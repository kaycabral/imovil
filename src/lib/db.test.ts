// @vitest-environment node
import type { PropertyWrite } from '@/db'
import type { SessionUser } from '@cbrl/supabase'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const anonClient = { kind: 'anon', from: vi.fn() }
  const sessionClient = { kind: 'session' }
  return {
    anonClient,
    sessionClient,
    config: vi.fn<() => { url: string; key: string } | null>(),
    createClient: vi.fn(
      (_url: string, _key: string, _options: { accessToken: () => Promise<string | null> }) =>
        anonClient,
    ),
    createServerClient: vi.fn<() => Promise<object | null>>(),
    getServerUser: vi.fn<() => Promise<SessionUser | null>>(),
    connection: vi.fn(() => Promise.resolve()),
    queries: {
      listReleases: vi.fn(),
      getProfile: vi.fn(),
      updateProfileContact: vi.fn(),
      deleteOwnAccount: vi.fn(),
      listProperties: vi.fn(),
      getPropertyBySlug: vi.fn(),
      getPropertyById: vi.fn(),
      insertProperty: vi.fn(),
      updateProperty: vi.fn(),
      setPropertyStatus: vi.fn(),
    },
  }
})

vi.mock('server-only', () => ({}))
vi.mock('next/server', () => ({ connection: () => mocks.connection() }))
vi.mock('@/db', () => mocks.queries)
vi.mock('@/lib/auth/server', () => ({ getServerUser: () => mocks.getServerUser() }))
vi.mock('@cbrl/supabase', () => ({ supabasePublicConfig: () => mocks.config() }))
vi.mock('@cbrl/supabase/server', () => ({
  createSupabaseServerClient: () => mocks.createServerClient(),
}))
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.createClient }))

function user(id: string): SessionUser {
  return {
    id,
    email: `${id}@example.com`,
    name: null,
    avatarUrl: null,
    emailVerified: true,
    appMetadata: {},
  }
}

async function load() {
  vi.resetModules()
  return import('./db')
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.config.mockReturnValue({ url: 'https://abc.supabase.co', key: 'sb_publishable_x' })
  mocks.createServerClient.mockResolvedValue(mocks.sessionClient)
  mocks.getServerUser.mockResolvedValue(user('u1'))
})

describe('anonymous reads', () => {
  it('use one cookie-less client without an auth module', async () => {
    const db = await load()
    await db.listReleases(5)
    await db.getPropertyBySlug('casa', null)

    expect(mocks.createClient).toHaveBeenCalledTimes(1)
    const [url, key, options] = mocks.createClient.mock.calls[0] ?? []
    expect([url, key]).toEqual(['https://abc.supabase.co', 'sb_publishable_x'])
    await expect(options?.accessToken()).resolves.toBeNull()
    expect(mocks.queries.listReleases).toHaveBeenCalledWith(mocks.anonClient, 5)
    expect(mocks.queries.getPropertyBySlug).toHaveBeenCalledWith(mocks.anonClient, 'casa')
    expect(mocks.getServerUser).not.toHaveBeenCalled()
    expect(mocks.connection).toHaveBeenCalledTimes(2)
  })

  it('fail when Supabase is not configured', async () => {
    mocks.config.mockReturnValue(null)
    const db = await load()

    await expect(db.listReleases(5)).rejects.toThrow(/not configured/)
  })
})

describe('reads and writes as a viewer', () => {
  it('run on the session client when the viewer is the session user', async () => {
    const db = await load()
    const input: PropertyWrite = {
      kind: 'house',
      deal: 'sale',
      title: 't',
      subtitle: '',
      postalCode: '69000000',
      street: '',
      neighborhood: 'n',
      city: 'c',
      state: 'AM',
      coords: null,
      price: 1,
      condo: 0,
      iptu: 0,
      area: 1,
      rooms: 1,
      suites: 0,
      parking: 0,
      petFriendly: false,
      furnished: false,
      transitDistanceMin: 0,
      transitLabel: '',
      builtYear: 2000,
      description: ['d'],
      details: [],
      images: [],
    }
    await db.listProperties('u1', { ownerId: 'u1' })
    await db.getPropertyById('p1', 'u1')
    await db.getProfile('u1', 'u1')
    await db.updateProfileContact('u1', { phone: '1', creci: '2' })
    await db.insertProperty('u1', 'slug', input)
    await db.updateProperty('p1', 'u1', input)
    await db.setPropertyStatus('p1', 'u1', 'paused')
    await db.deleteViewerAccount('u1')

    const s = mocks.sessionClient
    expect(mocks.queries.listProperties).toHaveBeenCalledWith(s, { ownerId: 'u1' })
    expect(mocks.queries.getPropertyById).toHaveBeenCalledWith(s, 'p1')
    expect(mocks.queries.getProfile).toHaveBeenCalledWith(s, 'u1')
    expect(mocks.queries.updateProfileContact).toHaveBeenCalledWith(s, 'u1', {
      phone: '1',
      creci: '2',
    })
    expect(mocks.queries.insertProperty).toHaveBeenCalledWith(s, 'u1', 'slug', input)
    expect(mocks.queries.updateProperty).toHaveBeenCalledWith(s, 'p1', 'u1', input)
    expect(mocks.queries.setPropertyStatus).toHaveBeenCalledWith(s, 'p1', 'u1', 'paused')
    expect(mocks.queries.deleteOwnAccount).toHaveBeenCalledWith(s)
  })

  it('refuse a viewer that is not the session user', async () => {
    mocks.getServerUser.mockResolvedValue(user('someone-else'))
    const db = await load()

    await expect(db.getPropertyById('p1', 'u1')).rejects.toThrow(/not the session user/)
    expect(mocks.queries.getPropertyById).not.toHaveBeenCalled()
  })

  it('refuse a viewer when nobody is signed in', async () => {
    mocks.getServerUser.mockResolvedValue(null)
    const db = await load()

    await expect(db.deleteViewerAccount('u1')).rejects.toThrow(/not the session user/)
    expect(mocks.queries.deleteOwnAccount).not.toHaveBeenCalled()
  })

  it('fail when the session client is unavailable', async () => {
    mocks.createServerClient.mockResolvedValue(null)
    const db = await load()

    await expect(db.getProfile('u1', 'u1')).rejects.toThrow(/not configured/)
  })
})

describe('pingDatabase', () => {
  function headQuery(result: { error: Error | null }) {
    const limit = vi.fn(() => Promise.resolve(result))
    const select = vi.fn(() => ({ limit }))
    mocks.anonClient.from.mockReturnValue({ select })
    return { select, limit }
  }

  it('sends one anonymous HEAD request', async () => {
    const { select, limit } = headQuery({ error: null })
    const db = await load()

    await expect(db.pingDatabase()).resolves.toBeUndefined()
    expect(mocks.anonClient.from).toHaveBeenCalledWith('changelog')
    expect(select).toHaveBeenCalledWith('tag_name', { head: true })
    expect(limit).toHaveBeenCalledWith(1)
  })

  it('throws the Data API error', async () => {
    headQuery({ error: new Error('down') })
    const db = await load()

    await expect(db.pingDatabase()).rejects.toThrow('down')
  })
})
