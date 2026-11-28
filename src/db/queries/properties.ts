import { withViewer } from '@/db/db'
import { properties } from '@/db/schema'
import type { Property, PropertyCoords, PropertyStatus } from '@/shared'
import { and, desc, eq, sql, type SQL } from 'drizzle-orm'

type PropertyRow = typeof properties.$inferSelect

/** Insertable columns the app controls (id, slug, status and timestamps are owned here). */
export type PropertyWrite = Omit<
  typeof properties.$inferInsert,
  'id' | 'ownerId' | 'slug' | 'status' | 'createdAt' | 'updatedAt' | 'lat' | 'lng'
> & { coords: PropertyCoords | null }

function toCoords(row: PropertyRow): PropertyCoords | null {
  return row.lat === null || row.lng === null ? null : { lat: row.lat, lng: row.lng }
}

export function toProperty(row: PropertyRow): Property {
  const { lat: _lat, lng: _lng, floor, createdAt, updatedAt, ...rest } = row
  return {
    ...rest,
    coords: toCoords(row),
    ...(floor === null ? {} : { floor }),
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  }
}

function coordColumns(coords: PropertyCoords | null): { lat: number | null; lng: number | null } {
  return coords ? { lat: coords.lat, lng: coords.lng } : { lat: null, lng: null }
}

export type ListPropertiesOptions = {
  status?: PropertyStatus
  ownerId?: string
}

/**
 * Every read and write runs as `viewerId` (`withViewer`): RLS shows published
 * listings to everyone and drafts/paused ones only to their owner, and lets a
 * user write only their own rows. The explicit filters below stay as the
 * app-level intent; RLS is the backstop.
 */

/** Newest first. Public listing passes `status: 'published'`; the broker panel passes `ownerId`. */
export async function listProperties(
  viewerId: string | null,
  options: ListPropertiesOptions = {},
): Promise<Property[]> {
  const filters: SQL[] = []
  if (options.status) filters.push(eq(properties.status, options.status))
  if (options.ownerId) filters.push(eq(properties.ownerId, options.ownerId))
  const rows = await withViewer(viewerId, (tx) =>
    tx
      .select()
      .from(properties)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(properties.createdAt)),
  )
  return rows.map(toProperty)
}

/** Null when the slug does not exist or is not visible to `viewerId`. */
export async function getPropertyBySlug(
  slug: string,
  viewerId: string | null,
): Promise<Property | null> {
  const [row] = await withViewer(viewerId, (tx) =>
    tx.select().from(properties).where(eq(properties.slug, slug)).limit(1),
  )
  return row ? toProperty(row) : null
}

/**
 * Just enough to decide visibility before rendering (status + owner), without
 * loading the listing. Used by `proxy.ts` to answer a real 404.
 */
export async function getPropertyVisibility(
  slug: string,
  viewerId: string | null,
): Promise<{ status: PropertyStatus; ownerId: string } | null> {
  const [row] = await withViewer(viewerId, (tx) =>
    tx
      .select({ status: properties.status, ownerId: properties.ownerId })
      .from(properties)
      .where(eq(properties.slug, slug))
      .limit(1),
  )
  return row ?? null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Null for unknown or invisible ids, including malformed ones from a URL (Postgres would reject them). */
export async function getPropertyById(
  id: string,
  viewerId: string | null,
): Promise<Property | null> {
  if (!UUID.test(id)) return null
  const [row] = await withViewer(viewerId, (tx) =>
    tx.select().from(properties).where(eq(properties.id, id)).limit(1),
  )
  return row ? toProperty(row) : null
}

/** Inserts a draft owned by `ownerId`. Throws the Postgres unique violation (23505) when `slug` is taken. */
export async function insertProperty(
  ownerId: string,
  slug: string,
  input: PropertyWrite,
): Promise<{ id: string; slug: string }> {
  const { coords, ...data } = input
  const [row] = await withViewer(ownerId, (tx) =>
    tx
      .insert(properties)
      .values({ ...data, ...coordColumns(coords), ownerId, slug, status: 'draft' })
      .returning({ id: properties.id, slug: properties.slug }),
  )
  if (!row) throw new Error('insertProperty: insert returned no row')
  return row
}

/** Updates a property of `ownerId`; a property of anyone else is left untouched. */
export async function updateProperty(
  id: string,
  ownerId: string,
  input: PropertyWrite,
): Promise<void> {
  const { coords, ...data } = input
  await withViewer(ownerId, (tx) =>
    tx
      .update(properties)
      .set({ ...data, ...coordColumns(coords), updatedAt: sql`now()` })
      .where(and(eq(properties.id, id), eq(properties.ownerId, ownerId))),
  )
}

/** Sets the status of a property of `ownerId`; a property of anyone else is left untouched. */
export async function setPropertyStatus(
  id: string,
  ownerId: string,
  status: PropertyStatus,
): Promise<void> {
  await withViewer(ownerId, (tx) =>
    tx
      .update(properties)
      .set({ status, updatedAt: sql`now()` })
      .where(and(eq(properties.id, id), eq(properties.ownerId, ownerId))),
  )
}
