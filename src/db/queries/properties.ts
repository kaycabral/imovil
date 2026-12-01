import type { Property, PropertyCoords, PropertyStatus } from '@/shared'
import { propertyDetailSchema, propertyImageSchema } from '@/shared'
import { z } from 'zod'
import type { ImovilClient, Tables } from '../client'

type PropertyRow = Tables<'properties'>

/** Fields the app writes (id, owner, slug, status and timestamps are owned here or by the database). */
export type PropertyWrite = Omit<
  Property,
  'id' | 'slug' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt' | 'coords' | 'floor'
> & { coords: PropertyCoords | null; floor?: number | null }

/** `jsonb` columns are validated at the boundary: the database types them as plain JSON. */
const detailsSchema = z.array(propertyDetailSchema)
const imagesSchema = z.array(propertyImageSchema)

export function toProperty(row: PropertyRow): Property {
  return {
    id: row.id,
    slug: row.slug,
    ownerId: row.owner_id,
    status: row.status,
    kind: row.kind,
    deal: row.deal,
    title: row.title,
    subtitle: row.subtitle,
    postalCode: row.postal_code,
    street: row.street,
    neighborhood: row.neighborhood,
    city: row.city,
    state: row.state,
    coords: row.lat === null || row.lng === null ? null : { lat: row.lat, lng: row.lng },
    price: row.price,
    condo: row.condo,
    iptu: row.iptu,
    area: row.area,
    rooms: row.rooms,
    suites: row.suites,
    parking: row.parking,
    ...(row.floor === null ? {} : { floor: row.floor }),
    petFriendly: row.pet_friendly,
    furnished: row.furnished,
    transitDistanceMin: row.transit_distance_min,
    transitLabel: row.transit_label,
    builtYear: row.built_year,
    description: row.description,
    details: detailsSchema.parse(row.details),
    images: imagesSchema.parse(row.images),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function toColumns(input: PropertyWrite) {
  return {
    kind: input.kind,
    deal: input.deal,
    title: input.title,
    subtitle: input.subtitle,
    postal_code: input.postalCode,
    street: input.street,
    neighborhood: input.neighborhood,
    city: input.city,
    state: input.state,
    lat: input.coords?.lat ?? null,
    lng: input.coords?.lng ?? null,
    price: input.price,
    condo: input.condo,
    iptu: input.iptu,
    area: input.area,
    rooms: input.rooms,
    suites: input.suites,
    parking: input.parking,
    floor: input.floor ?? null,
    pet_friendly: input.petFriendly,
    furnished: input.furnished,
    transit_distance_min: input.transitDistanceMin,
    transit_label: input.transitLabel,
    built_year: input.builtYear,
    description: input.description,
    details: input.details,
    images: input.images,
  }
}

export type ListPropertiesOptions = {
  status?: PropertyStatus
  ownerId?: string
}

/**
 * RLS shows published listings to everyone and drafts/paused ones only to
 * their owner, and lets a user write only their own rows. The explicit filters
 * below state the app-level intent; RLS is the backstop.
 */

/** Newest first. Public listing passes `status: 'published'`; the broker panel passes `ownerId`. */
export async function listProperties(
  db: ImovilClient,
  options: ListPropertiesOptions = {},
): Promise<Property[]> {
  let query = db.from('properties').select('*')
  if (options.status) query = query.eq('status', options.status)
  if (options.ownerId) query = query.eq('owner_id', options.ownerId)
  const { data, error } = await query.order('created_at', { ascending: false })
  if (error) throw error
  return data.map(toProperty)
}

/** Null when the slug does not exist or is not visible. */
export async function getPropertyBySlug(db: ImovilClient, slug: string): Promise<Property | null> {
  const { data, error } = await db.from('properties').select('*').eq('slug', slug).maybeSingle()
  if (error) throw error
  return data ? toProperty(data) : null
}

/**
 * Just enough to decide visibility before rendering (status + owner), without
 * loading the listing. Used by `proxy.ts` to answer a real 404.
 */
export async function getPropertyVisibility(
  db: ImovilClient,
  slug: string,
): Promise<{ status: PropertyStatus; ownerId: string } | null> {
  const { data, error } = await db
    .from('properties')
    .select('status, owner_id')
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw error
  return data ? { status: data.status, ownerId: data.owner_id } : null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Null for unknown or invisible ids, including malformed ones from a URL (Postgres would reject them). */
export async function getPropertyById(db: ImovilClient, id: string): Promise<Property | null> {
  if (!UUID.test(id)) return null
  const { data, error } = await db.from('properties').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data ? toProperty(data) : null
}

/**
 * Inserts a draft owned by `ownerId`, which RLS requires to be the session
 * user. Throws the unique violation (23505) when `slug` is taken.
 */
export async function insertProperty(
  db: ImovilClient,
  ownerId: string,
  slug: string,
  input: PropertyWrite,
): Promise<{ id: string; slug: string }> {
  const { data, error } = await db
    .from('properties')
    .insert({ ...toColumns(input), owner_id: ownerId, slug, status: 'draft' })
    .select('id, slug')
    .single()
  if (error) throw error
  return data
}

/** Updates a property of `ownerId`; a property of anyone else is left untouched. */
export async function updateProperty(
  db: ImovilClient,
  id: string,
  ownerId: string,
  input: PropertyWrite,
): Promise<void> {
  const { error } = await db
    .from('properties')
    .update(toColumns(input))
    .eq('id', id)
    .eq('owner_id', ownerId)
  if (error) throw error
}

/** Sets the status of a property of `ownerId`; a property of anyone else is left untouched. */
export async function setPropertyStatus(
  db: ImovilClient,
  id: string,
  ownerId: string,
  status: PropertyStatus,
): Promise<void> {
  const { error } = await db
    .from('properties')
    .update({ status })
    .eq('id', id)
    .eq('owner_id', ownerId)
  if (error) throw error
}
