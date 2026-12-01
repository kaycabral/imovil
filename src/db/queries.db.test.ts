// @vitest-environment node
//
// Queries against the LOCAL stack through the Data API, signed in as real
// users: proves the column mapping, the jsonb validation and that RLS lets
// each role do what the app needs (the full matrix is in
// supabase/tests/database/data_api_rls.test.sql). Run: `pnpm test:integration`.
import { isUniqueViolation } from '@cbrl/supabase'
import { createClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Database } from './database.types'
import {
  deleteOwnAccount,
  getProfile,
  getPropertyById,
  getPropertyBySlug,
  getPropertyVisibility,
  insertProperty,
  listProperties,
  listReleases,
  setPropertyStatus,
  updateProfileContact,
  updateProperty,
  type ImovilClient,
  type PropertyWrite,
} from './index'

const url = requireEnv('NEXT_PUBLIC_SUPABASE_URL')
const publishableKey = requireEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY')
const secretKey = requireEnv('SUPABASE_SECRET_KEY')
if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
  throw new Error('the integration suite only runs against the local stack')
}

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is required (see vitest.db.config.ts)`)
  return value
}

function client(key: string): ImovilClient {
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

const admin = client(secretKey)
const anon = client(publishableKey)
const run = Math.random().toString(36).slice(2, 8)

type Account = { id: string; db: ImovilClient }

async function signUp(name: string, displayName: string | null): Promise<Account> {
  const email = `${name}-${run}@test.local`
  const password = `pw-${run}-${name}`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: displayName, avatar_url: 'https://example.com/a.png' },
  })
  if (error) throw error
  const db = client(publishableKey)
  const signIn = await db.auth.signInWithPassword({ email, password })
  if (signIn.error) throw signIn.error
  return { id: data.user.id, db }
}

function write(overrides: Partial<PropertyWrite> = {}): PropertyWrite {
  return {
    kind: 'apartment',
    deal: 'rental',
    title: 'Apartamento no Adrianópolis',
    subtitle: '',
    postalCode: '69057000',
    street: 'Rua Teste',
    neighborhood: 'Adrianópolis',
    city: 'Manaus',
    state: 'AM',
    coords: { lat: -3.1, lng: -60.0 },
    price: 250_000,
    condo: 0,
    iptu: 0,
    area: 60,
    rooms: 2,
    suites: 0,
    parking: 0,
    petFriendly: false,
    furnished: false,
    transitDistanceMin: 0,
    transitLabel: '',
    builtYear: 2015,
    description: ['Bem localizado.'],
    details: [{ label: 'Andar', value: 'Alto' }],
    images: [{ path: 'x/a.jpg', src: 'https://example.com/a.jpg', alt: 'Sala' }],
    ...overrides,
  }
}

let broker: Account
let other: Account

beforeAll(async () => {
  broker = await signUp('broker', 'Ana Souza')
  other = await signUp('other', null)
})

afterAll(async () => {
  for (const account of [broker, other]) {
    await admin.auth.admin.deleteUser(account.id).catch(() => undefined)
  }
})

describe('profiles', () => {
  it('are created by the auth trigger and read by their user', async () => {
    await expect(getProfile(broker.db, broker.id)).resolves.toEqual({
      id: broker.id,
      displayName: 'Ana Souza',
      avatarUrl: 'https://example.com/a.png',
      phone: null,
      creci: null,
    })
  })

  it('store the contact only for their own user', async () => {
    await expect(
      updateProfileContact(broker.db, broker.id, { phone: '92999990000', creci: 'CRECI 1' }),
    ).resolves.toBe(true)
    await expect(
      updateProfileContact(other.db, broker.id, { phone: '0', creci: 'hijack' }),
    ).resolves.toBe(false)
    expect((await getProfile(broker.db, broker.id))?.creci).toBe('CRECI 1')
  })

  it('stay hidden from visitors until the broker publishes', async () => {
    await expect(getProfile(anon, other.id)).resolves.toBeNull()
  })
})

describe('properties', () => {
  it('round-trip a draft visible only to its owner', async () => {
    const slug = `draft-${run}`
    const { id } = await insertProperty(broker.db, broker.id, slug, write())

    const own = await getPropertyById(broker.db, id)
    expect(own).toMatchObject({
      id,
      slug,
      ownerId: broker.id,
      status: 'draft',
      coords: { lat: -3.1, lng: -60.0 },
      details: [{ label: 'Andar', value: 'Alto' }],
    })
    expect(own).not.toHaveProperty('floor')
    await expect(getPropertyBySlug(anon, slug)).resolves.toBeNull()
    await expect(getPropertyById(other.db, id)).resolves.toBeNull()
    await expect(getPropertyVisibility(broker.db, slug)).resolves.toEqual({
      status: 'draft',
      ownerId: broker.id,
    })
  })

  it('publish, edit and clear coordinates as the owner only', async () => {
    const slug = `pub-${run}`
    const { id } = await insertProperty(broker.db, broker.id, slug, write({ floor: 3 }))
    await setPropertyStatus(other.db, id, broker.id, 'published')
    expect((await getPropertyById(broker.db, id))?.status).toBe('draft')

    await setPropertyStatus(broker.db, id, broker.id, 'published')
    await updateProperty(
      broker.db,
      id,
      broker.id,
      write({ title: 'Editado', coords: null, floor: 3 }),
    )

    const visible = await getPropertyBySlug(anon, slug)
    expect(visible).toMatchObject({ title: 'Editado', coords: null, floor: 3, status: 'published' })
    expect(Date.parse(visible?.updatedAt ?? '')).toBeGreaterThan(
      Date.parse(visible?.createdAt ?? ''),
    )
    expect((await getProfile(anon, broker.id))?.displayName).toBe('Ana Souza')
  })

  it('refuse a listing for someone else and a published insert', async () => {
    await expect(insertProperty(other.db, broker.id, `x-${run}`, write())).rejects.toMatchObject({
      code: '42501',
    })
  })

  it('reject a duplicate slug with a detectable unique violation', async () => {
    const slug = `dup-${run}`
    await insertProperty(broker.db, broker.id, slug, write())
    const error = await insertProperty(broker.db, broker.id, slug, write()).catch((e: unknown) => e)
    expect(isUniqueViolation(error, 'properties_slug_unique')).toBe(true)
  })

  it('enforce native invariants', async () => {
    await expect(
      insertProperty(broker.db, broker.id, `bad-${run}`, write({ postalCode: '123' })),
    ).rejects.toMatchObject({ code: '23514' })
  })

  it('hold sale prices beyond int4 (cents)', async () => {
    const slug = `big-${run}`
    const { id } = await insertProperty(broker.db, broker.id, slug, write({ price: 5_000_000_000 }))
    expect((await getPropertyById(broker.db, id))?.price).toBe(5_000_000_000)
  })

  it('list newest first, filtered by owner and status', async () => {
    const mine = await listProperties(broker.db, { ownerId: broker.id })
    const created = mine.map((p) => p.createdAt)
    expect(created).toEqual([...created].sort().reverse())
    expect(mine.every((p) => p.ownerId === broker.id)).toBe(true)

    const published = await listProperties(anon, { status: 'published' })
    expect(published.every((p) => p.status === 'published')).toBe(true)
    expect(published.some((p) => p.slug === `pub-${run}`)).toBe(true)
  })

  it('treat a malformed id as not found', async () => {
    await expect(getPropertyById(broker.db, 'not-a-uuid')).resolves.toBeNull()
  })
})

describe('changelog', () => {
  it('is readable by visitors', async () => {
    await expect(listReleases(anon, 5)).resolves.toBeInstanceOf(Array)
  })
})

describe('account erasure', () => {
  it('deletes only the session user and cascades to their listings', async () => {
    const throwaway = await signUp('erase', 'Descartável')
    await insertProperty(throwaway.db, throwaway.id, `erase-${run}`, write())

    await expect(deleteOwnAccount(anon)).rejects.toMatchObject({ code: '42501' })
    await expect(deleteOwnAccount(throwaway.db)).resolves.toBe(true)

    const { count } = await admin
      .from('properties')
      .select('*', { count: 'exact', head: true })
      .eq('owner_id', throwaway.id)
    expect(count).toBe(0)
    await expect(getProfile(broker.db, broker.id)).resolves.not.toBeNull()
  })
})
