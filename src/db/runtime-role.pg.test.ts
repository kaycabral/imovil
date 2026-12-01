import { pgErrorOf } from '@cbrl/pg'
import { sql } from 'drizzle-orm'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import {
  deleteViewerAccount,
  getProfile,
  getPropertyById,
  getPropertyBySlug,
  getPropertyVisibility,
  imovilDb,
  listProperties,
  seedProperty,
  seedUser,
  setPropertyStatus,
  truncateImovilTables,
  updateProfileContact,
  updateProperty,
  withViewer,
  type PropertyWrite,
} from './index'
import { imovilOwnerDb } from './owner'

// The isolation the app relies on, proven on the runtime role itself
// (`IMOVIL_DATABASE_URL` → `imovil_app`): what one user cannot see or change of
// another's rows, and what the role cannot touch at all.

const BROKER = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'

const owner = () => imovilOwnerDb.db()

function row(ownerId: string, slug: string, status: 'draft' | 'published' | 'paused') {
  return {
    ownerId,
    slug,
    status,
    kind: 'apartment' as const,
    deal: 'rental' as const,
    title: slug,
    postalCode: '69057000',
    neighborhood: 'Adrianópolis',
    city: 'Manaus',
    state: 'AM',
    price: 250_000,
    area: 60,
    rooms: 2,
    builtYear: 2015,
    description: ['x'],
    images: [],
  }
}

function write(): PropertyWrite {
  const { ownerId: _o, slug: _s, status: _st, ...rest } = row(BROKER, 'w', 'draft')
  return { ...rest, title: 'hijacked', coords: null }
}

/** SQLSTATE + full message chain of a query that must fail. */
async function failure(promise: Promise<unknown>): Promise<{ code?: string; message: string }> {
  try {
    await promise
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined
    const message = [error, cause].map((e) => (e instanceof Error ? e.message : '')).join(' | ')
    return { code: pgErrorOf(error).code, message }
  }
  throw new Error('expected the query to fail')
}

let draftId = ''
let publishedId = ''

beforeEach(async () => {
  await truncateImovilTables(owner())
  await seedUser(owner(), {
    id: BROKER,
    email: 'broker@example.com',
    phone: '92999990000',
    creci: 'C-1',
  })
  await seedUser(owner(), {
    id: OTHER,
    email: 'other@example.com',
    phone: '92888880000',
    creci: 'C-2',
  })
  draftId = await seedProperty(owner(), row(BROKER, 'broker-draft', 'draft'))
  publishedId = await seedProperty(owner(), row(OTHER, 'other-published', 'published'))
})

afterAll(async () => {
  await Promise.all([imovilDb.close(), imovilOwnerDb.close()])
})

describe('runtime role', () => {
  it('is what the app connects as: not superuser, no BYPASSRLS, owns nothing', async () => {
    const [me] = (
      await imovilDb.db().execute(sql`
        select current_user::text as name, r.rolsuper as super, r.rolbypassrls as bypass,
          (select count(*)::int from pg_class c where c.relowner = r.oid) as owned
        from pg_roles r where r.rolname = current_user`)
    ).rows
    expect(me).toEqual({ name: 'imovil_app', super: false, bypass: false, owned: 0 })
  })

  it('is subject to RLS on every app table (enabled and forced)', async () => {
    const { rows } = await owner().execute(sql`
      select relname::text as name, relrowsecurity as enabled, relforcerowsecurity as forced
      from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
      order by relname`)
    expect(rows).toEqual(
      ['changelog', 'profiles', 'properties'].map((name) => ({
        name,
        enabled: true,
        forced: true,
      })),
    )
  })

  it('cannot delete, truncate or read outside its tables', async () => {
    for (const statement of [
      sql`delete from properties`,
      sql`truncate table properties`,
      sql`select count(*) from auth.users`,
      sql`update properties set owner_id = ${OTHER}`,
      sql`update properties set slug = 'stolen'`,
      sql`update profiles set display_name = 'x'`,
      sql`insert into changelog (tag_name, name, body) values ('v9', 'v9', 'x')`,
    ]) {
      const error = await failure(withViewer(BROKER, (tx) => tx.execute(statement)))
      expect(error.code, error.message).toBe('42501')
    }
  })
})

describe('properties under RLS', () => {
  it('anonymous visitors only see published listings', async () => {
    await expect(listProperties(null)).resolves.toMatchObject([{ id: publishedId }])
    await expect(getPropertyById(draftId, null)).resolves.toBeNull()
    await expect(getPropertyBySlug('broker-draft', null)).resolves.toBeNull()
    await expect(getPropertyVisibility('broker-draft', null)).resolves.toBeNull()
  })

  it('another user cannot read a draft, even asking for it by owner', async () => {
    await expect(getPropertyById(draftId, OTHER)).resolves.toBeNull()
    await expect(listProperties(OTHER, { ownerId: BROKER })).resolves.toEqual([])
    const { rows } = await withViewer(OTHER, (tx) =>
      tx.execute(sql`select id from properties where status <> 'published'`),
    )
    expect(rows).toEqual([])
  })

  it('the owner sees their own drafts', async () => {
    await expect(getPropertyById(draftId, BROKER)).resolves.toMatchObject({ status: 'draft' })
  })

  it("another user cannot change someone else's listing, even without the owner filter", async () => {
    await updateProperty(publishedId, BROKER, write())
    await setPropertyStatus(publishedId, BROKER, 'paused')
    const { rows } = await withViewer(BROKER, (tx) =>
      tx.execute(
        sql`update properties set title = 'hijacked' where id = ${publishedId} returning id`,
      ),
    )
    expect(rows).toEqual([])
    const [stored] = (
      await owner().execute(sql`select title, status from properties where id = ${publishedId}`)
    ).rows
    expect(stored).toEqual({ title: 'other-published', status: 'published' })
  })

  it('cannot insert for another owner, nor insert already published', async () => {
    const values = (ownerId: string, status: string) => sql`
      insert into properties (owner_id, slug, status, kind, deal, title, postal_code,
        neighborhood, city, state, price, area, rooms, built_year, description, images)
      values (${ownerId}, ${`s-${status}`}, ${status}::property_status, 'apartment', 'rental',
        't', '69057000', 'n', 'Manaus', 'AM', 1, 1, 1, 2015, '{x}', '[]'::jsonb)`
    for (const statement of [values(OTHER, 'draft'), values(BROKER, 'published')]) {
      const error = await failure(withViewer(BROKER, (tx) => tx.execute(statement)))
      expect(error.code, error.message).toBe('42501')
      expect(error.message).toMatch(/row-level security/)
    }
  })

  it('an anonymous visitor cannot insert at all', async () => {
    const error = await failure(
      withViewer(null, (tx) =>
        tx.execute(sql`
          insert into properties (owner_id, slug, kind, deal, title, postal_code, neighborhood,
            city, state, price, area, rooms, built_year, description, images)
          values (${BROKER}, 'anon', 'apartment', 'rental', 't', '69057000', 'n', 'Manaus', 'AM',
            1, 1, 1, 2015, '{x}', '[]'::jsonb)`),
      ),
    )
    expect(error.code, error.message).toBe('42501')
  })

  it('keeps the viewer inside its transaction (nothing leaks to the pool)', async () => {
    await getPropertyById(draftId, BROKER)
    const { rows } = await imovilDb
      .db()
      .execute(sql`select id from properties where id = ${draftId}`)
    expect(rows).toEqual([])
  })
})

describe('profiles under RLS', () => {
  it('a user reads their own profile; others only once it backs a published listing', async () => {
    await expect(getProfile(BROKER, BROKER)).resolves.toMatchObject({ creci: 'C-1' })
    // BROKER only has a draft: not a public broker yet.
    await expect(getProfile(BROKER, OTHER)).resolves.toBeNull()
    await expect(getProfile(BROKER, null)).resolves.toBeNull()
    // OTHER has a published listing: its broker card is public.
    await expect(getProfile(OTHER, null)).resolves.toMatchObject({ creci: 'C-2' })
  })

  it("a user cannot change someone else's contact", async () => {
    const { rows } = await withViewer(BROKER, (tx) =>
      tx.execute(sql`update profiles set phone = '0' where id = ${OTHER} returning id`),
    )
    expect(rows).toEqual([])
    await expect(
      updateProfileContact(BROKER, { phone: '92911112222', creci: 'C-9' }),
    ).resolves.toBe(true)
    await expect(getProfile(OTHER, OTHER)).resolves.toMatchObject({ phone: '92888880000' })
  })
})

describe('account deletion', () => {
  it('deletes only the viewer: auth user, profile and listings cascade', async () => {
    await expect(deleteViewerAccount(BROKER)).resolves.toBe(true)
    const { rows } = await owner().execute(sql`
      select
        (select count(*)::int from auth.users where id = ${BROKER}) as users,
        (select count(*)::int from profiles where id = ${BROKER}) as profiles,
        (select count(*)::int from properties where owner_id = ${BROKER}) as properties,
        (select count(*)::int from auth.users where id = ${OTHER}) as others`)
    expect(rows).toEqual([{ users: 0, profiles: 0, properties: 0, others: 1 }])
    await expect(deleteViewerAccount(BROKER)).resolves.toBe(false)
  })

  it('refuses without a viewer and is not callable by the API roles', async () => {
    const error = await failure(imovilDb.db().execute(sql`select public.delete_viewer_account()`))
    expect(error.code, error.message).toBe('42501')
    const { rows } = await owner().execute(sql`
      select has_function_privilege('anon', 'public.delete_viewer_account()', 'execute') as anon,
        has_function_privilege('authenticated', 'public.delete_viewer_account()', 'execute') as auth`)
    expect(rows).toEqual([{ anon: false, auth: false }])
  })
})
