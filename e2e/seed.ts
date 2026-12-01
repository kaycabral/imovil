import type { Database, ImovilClient, ListPropertiesOptions } from '@/db'
import * as queries from '@/db'
import { PROPERTY_IMAGES_BUCKET } from '@/lib/supabase/storage'
import { propertyCreateSchema, type PropertyCreateInput, type PropertyStatus } from '@/shared'
import { createClient } from '@supabase/supabase-js'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

let admin: ImovilClient | undefined

/**
 * Secret-key client of the LOCAL stack: bypasses RLS, so fixtures can write
 * and inspect any row. Env set by playwright.config / the seed script. Refuses
 * any non-local URL: the secret key never exists outside the local stack.
 */
export function adminClient(): ImovilClient {
  if (admin) return admin
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required')
  const host = new URL(url).hostname
  if (!LOCAL_HOSTS.has(host)) throw new Error(`refusing a non-local Supabase (host: ${host})`)
  admin = createClient<Database>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  return admin
}

export type AuthUserInput = { email: string; password: string; displayName: string }

/**
 * (Re)create a password user in the LOCAL stack. The `on_auth_user_created`
 * trigger creates its profile. Recreating keeps every run independent.
 */
export async function recreateAuthUser(input: AuthUserInput): Promise<string> {
  const auth = adminClient().auth.admin
  const { data: list, error: listError } = await auth.listUsers({ page: 1, perPage: 1000 })
  if (listError) throw listError
  const existing = list.users.find((u) => u.email === input.email)
  if (existing) {
    const { error } = await auth.deleteUser(existing.id)
    if (error) throw error
  }
  const { data, error } = await auth.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.displayName },
  })
  if (error) throw error
  return data.user.id
}

export async function seedProfile(
  userId: string,
  data: { phone?: string; creci?: string } = {},
): Promise<void> {
  const saved = await queries.updateProfileContact(adminClient(), userId, {
    phone: data.phone ?? '92999990000',
    creci: data.creci ?? 'CRECI-E2E-123',
  })
  if (!saved) throw new Error(`seedProfile: no profile for ${userId}`)
}

const defaultInput: PropertyCreateInput = propertyCreateSchema.parse({
  kind: 'apartment',
  deal: 'rental',
  title: 'Apartamento de teste',
  postalCode: '69000000',
  street: 'Rua de Teste',
  neighborhood: 'Centro',
  city: 'Manaus',
  state: 'AM',
  price: 2000,
  area: 60,
  rooms: 2,
  builtYear: 2020,
  description: ['Descrição de teste gerada pelo seed E2E.'],
  images: [
    { path: 'e2e/test.jpg', src: 'https://picsum.photos/seed/imovil-e2e/1200/800', alt: 'Foto' },
  ],
})

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8)
}

export type SeedPropertyInput = {
  ownerId: string
  status?: PropertyStatus
  coords?: { lat: number; lng: number } | null
  overrides?: Partial<PropertyCreateInput>
}

export type SeededProperty = { id: string; slug: string }

export async function seedProperty(input: SeedPropertyInput): Promise<SeededProperty> {
  // Parse catches drift between seed defaults and PropertyCreateInput shape —
  // any schema change in `@/shared` that breaks the seed fails loudly here.
  const { floor, ...data } = propertyCreateSchema.parse({ ...defaultInput, ...input.overrides })
  const coords = input.coords === undefined ? { lat: -3.1, lng: -60.02 } : input.coords
  const slug = `${slugify(data.title) || 'imovel'}-${randomSuffix()}`
  const db = adminClient()
  const created = await queries.insertProperty(db, input.ownerId, slug, {
    ...data,
    floor: floor ?? null,
    coords,
  })
  const status = input.status ?? 'draft'
  if (status !== 'draft') {
    await queries.setPropertyStatus(db, created.id, input.ownerId, status)
  }
  return created
}

/** Puts a tiny image in the user's photo folder (as an upload would). */
export async function seedPropertyImage(userId: string): Promise<void> {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  )
  const { error } = await adminClient()
    .storage.from(PROPERTY_IMAGES_BUCKET)
    .upload(`${userId}/e2e.png`, png, { contentType: 'image/png', upsert: true })
  if (error) throw error
}

async function countRows(table: 'profiles' | 'properties', column: string, userId: string) {
  const { count, error } = await adminClient()
    .from(table)
    .select('*', { count: 'exact', head: true })
    .eq(column, userId)
  if (error) throw error
  return count ?? 0
}

/** What is left of a user: auth row, profile, listings and photos. */
export async function userFootprint(userId: string) {
  const db = adminClient()
  const { data: user, error: userError } = await db.auth.admin.getUserById(userId)
  const missing = userError?.status === 404
  if (userError && !missing) throw userError
  const { data, error } = await db.storage.from(PROPERTY_IMAGES_BUCKET).list(userId)
  if (error) throw error
  return {
    users: !missing && user.user ? 1 : 0,
    profiles: await countRows('profiles', 'id', userId),
    properties: await countRows('properties', 'owner_id', userId),
    images: data.length,
  }
}

/** Stored state as the database has it (RLS bypassed), for assertions. */
export function getProfile(id: string) {
  return queries.getProfile(adminClient(), id)
}

export function getPropertyById(id: string) {
  return queries.getPropertyById(adminClient(), id)
}

export function listProperties(options?: ListPropertiesOptions) {
  return queries.listProperties(adminClient(), options)
}
