// Server-side data access for the app, through the Supabase Data API.
//
// `server-only` fails the build if this module ever lands in a client bundle.
// The app holds no database credential and no secret key: queries run as
// `anon` or as the session user, and RLS decides the rows (ADR 0002).

import 'server-only'

import type { Database, ImovilClient, ListPropertiesOptions, PropertyWrite } from '@/db'
import * as queries from '@/db'
import { getServerUser } from '@/lib/auth/server'
import type { PropertyStatus } from '@/shared'
import { supabasePublicConfig } from '@cbrl/supabase'
import { createSupabaseServerClient } from '@cbrl/supabase/server'
import { createClient } from '@supabase/supabase-js'
import { connection } from 'next/server'

export type { ListPropertiesOptions, Profile, PropertyWrite, Release } from '@/db'

let anonymous: ImovilClient | undefined

/**
 * Anonymous client: no cookies and no session, so reads through it are the
 * same for every visitor and safe inside cached components.
 */
function anonDb(): ImovilClient {
  if (anonymous) return anonymous
  const config = supabasePublicConfig()
  if (!config) throw new Error('Supabase is not configured')
  anonymous = createClient<Database>(config.url, config.key, {
    // No auth module at all: requests carry only the publishable key, and
    // concurrent reads never wait on the session lock of a shared client.
    accessToken: () => Promise.resolve(null),
  })
  return anonymous
}

/**
 * Anonymous reads are per request, never part of a prerender or a partial
 * prefetch: an uncached `fetch` there would never resolve and leave the read
 * hanging until its timeout. The session client already depends on the
 * request through `cookies()`.
 */
async function requestAnonDb(): Promise<ImovilClient> {
  await connection()
  return anonDb()
}

/**
 * The client that reads as `viewerId`: anonymous for `null`, otherwise the
 * session client of this request. The identity RLS sees always comes from the
 * verified JWT in the cookies; `viewerId` only states the caller's intent and
 * must match it, so a mix-up fails instead of reading as someone else.
 */
async function viewerDb(viewerId: string | null): Promise<ImovilClient> {
  if (viewerId === null) return requestAnonDb()
  const user = await getServerUser()
  if (user?.id !== viewerId) throw new Error('viewerDb: viewer is not the session user')
  const db = await createSupabaseServerClient<Database>()
  if (!db) throw new Error('Supabase is not configured')
  return db
}

/** Health probe: one anonymous HEAD request to the Data API. */
export async function pingDatabase(): Promise<void> {
  const db = await requestAnonDb()
  const { error } = await db.from('changelog').select('tag_name', { head: true }).limit(1)
  if (error) throw error
}

export async function listReleases(limit: number) {
  return queries.listReleases(await requestAnonDb(), limit)
}

export async function getProfile(id: string, viewerId: string | null) {
  return queries.getProfile(await viewerDb(viewerId), id)
}

export async function updateProfileContact(id: string, contact: { phone: string; creci: string }) {
  return queries.updateProfileContact(await viewerDb(id), id, contact)
}

/** Erases the account of the session user `viewerId` (LGPD). */
export async function deleteViewerAccount(viewerId: string) {
  return queries.deleteOwnAccount(await viewerDb(viewerId))
}

export async function listProperties(viewerId: string | null, options?: ListPropertiesOptions) {
  return queries.listProperties(await viewerDb(viewerId), options)
}

export async function getPropertyBySlug(slug: string, viewerId: string | null) {
  return queries.getPropertyBySlug(await viewerDb(viewerId), slug)
}

export async function getPropertyById(id: string, viewerId: string | null) {
  return queries.getPropertyById(await viewerDb(viewerId), id)
}

export async function insertProperty(ownerId: string, slug: string, input: PropertyWrite) {
  return queries.insertProperty(await viewerDb(ownerId), ownerId, slug, input)
}

export async function updateProperty(id: string, ownerId: string, input: PropertyWrite) {
  return queries.updateProperty(await viewerDb(ownerId), id, ownerId, input)
}

export async function setPropertyStatus(id: string, ownerId: string, status: PropertyStatus) {
  return queries.setPropertyStatus(await viewerDb(ownerId), id, ownerId, status)
}
