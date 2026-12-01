import type { SessionUser } from '@cbrl/supabase'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteAccount } from './account'

type StorageResult<T> = Promise<{ data: T | null; error: Error | null }>

const getServerUser = vi.fn<() => Promise<SessionUser | null>>()
const deleteViewerAccount = vi.fn<(id: string) => Promise<boolean>>()
const list =
  vi.fn<(folder: string, options: { limit: number }) => StorageResult<{ name: string }[]>>()
const remove = vi.fn<(paths: string[]) => StorageResult<unknown[]>>()
const signOut = vi.fn<(options: { scope: string }) => Promise<void>>()
const from = vi.fn<(bucket: string) => { list: typeof list; remove: typeof remove }>()
const createClient = vi.fn<() => Promise<object | null>>()
const logError = vi.fn<(message: string, fields: object) => void>()

vi.mock('@/lib/auth/server', () => ({ getServerUser: () => getServerUser() }))
vi.mock('@/lib/db', () => ({ deleteViewerAccount: (id: string) => deleteViewerAccount(id) }))
vi.mock('@cbrl/supabase/server', () => ({ createSupabaseServerClient: () => createClient() }))
vi.mock('@cbrl/log', () => ({
  logger: { error: (message: string, fields: object) => logError(message, fields) },
}))

const user: SessionUser = {
  id: 'u1',
  email: 'u1@example.com',
  name: 'Ana',
  avatarUrl: null,
  emailVerified: true,
  appMetadata: {},
}

beforeEach(() => {
  getServerUser.mockResolvedValue(user)
  deleteViewerAccount.mockResolvedValue(true)
  list.mockResolvedValue({ data: [], error: null })
  remove.mockResolvedValue({ data: [], error: null })
  signOut.mockResolvedValue()
  from.mockReturnValue({ list, remove })
  createClient.mockResolvedValue({ storage: { from }, auth: { signOut } })
})
afterEach(() => vi.resetAllMocks())

describe('deleteAccount action', () => {
  it('refuses without a session', async () => {
    getServerUser.mockResolvedValue(null)
    await expect(deleteAccount()).resolves.toEqual({
      ok: false,
      error: 'Sessão expirada — entre novamente.',
    })
    expect(deleteViewerAccount).not.toHaveBeenCalled()
  })

  it('fails when Supabase is not configured', async () => {
    createClient.mockResolvedValue(null)
    await expect(deleteAccount()).resolves.toMatchObject({ ok: false })
    expect(deleteViewerAccount).not.toHaveBeenCalled()
  })

  it("removes the user's photos, deletes the account and clears the session", async () => {
    list
      .mockResolvedValueOnce({ data: [{ name: 'a.jpg' }, { name: 'b.png' }], error: null })
      .mockResolvedValueOnce({ data: [], error: null })

    await expect(deleteAccount()).resolves.toEqual({ ok: true })

    expect(from).toHaveBeenCalledWith('property-images')
    expect(list).toHaveBeenCalledWith('u1', { limit: 1000 })
    expect(remove).toHaveBeenCalledWith(['u1/a.jpg', 'u1/b.png'])
    expect(deleteViewerAccount).toHaveBeenCalledWith('u1')
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('pages through a full folder', async () => {
    const full = Array.from({ length: 1000 }, (_, i) => ({ name: `${i}.jpg` }))
    list
      .mockResolvedValueOnce({ data: full, error: null })
      .mockResolvedValueOnce({ data: [{ name: 'last.jpg' }], error: null })

    await expect(deleteAccount()).resolves.toEqual({ ok: true })
    expect(remove).toHaveBeenCalledTimes(2)
  })

  it('keeps the account when the photos cannot be removed', async () => {
    list.mockResolvedValue({ data: [{ name: 'a.jpg' }], error: null })
    remove.mockResolvedValue({ data: null, error: new Error('denied') })

    await expect(deleteAccount()).resolves.toEqual({
      ok: false,
      error: 'Não foi possível excluir a conta. Tente novamente.',
    })
    expect(deleteViewerAccount).not.toHaveBeenCalled()
    expect(logError).toHaveBeenCalled()
  })

  it('reports a listing or database failure without signing out', async () => {
    list.mockResolvedValue({ data: null, error: new Error('down') })
    await expect(deleteAccount()).resolves.toMatchObject({ ok: false })
    list.mockResolvedValue({ data: [], error: null })
    deleteViewerAccount.mockRejectedValue(new Error('db down'))
    await expect(deleteAccount()).resolves.toMatchObject({ ok: false })
    expect(signOut).not.toHaveBeenCalled()
  })
})
