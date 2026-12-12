import type { SessionUser } from '@cbrl/supabase'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadBrokerContact, loadPropertyFormProfile, updateBrokerProfile } from './profile'

const getServerUser = vi.fn<() => Promise<SessionUser | null>>()
const updateProfileContact =
  vi.fn<(id: string, contact: { phone: string; creci: string }) => Promise<boolean>>()
const revalidatePath = vi.fn<(path: string) => void>()
const getProfile =
  vi.fn<(viewerId: string, id: string) => Promise<{ phone?: string; creci?: string } | null>>()

vi.mock('@/lib/auth/server', () => ({
  getServerUser: () => getServerUser(),
}))
vi.mock('@/lib/db', () => ({
  updateProfileContact: (id: string, contact: { phone: string; creci: string }) =>
    updateProfileContact(id, contact),
  getProfile: (viewerId: string, id: string) => getProfile(viewerId, id),
}))
vi.mock('next/cache', () => ({
  revalidatePath: (path: string) => revalidatePath(path),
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
  updateProfileContact.mockResolvedValue(true)
})
afterEach(() => vi.resetAllMocks())

describe('updateBrokerProfile action', () => {
  it('recusa sem sessão', async () => {
    getServerUser.mockResolvedValue(null)

    const result = await updateBrokerProfile({ phone: '(92) 99999-0000', creci: 'CRECI-1' })

    expect(result).toEqual({ ok: false, error: 'Sessão expirada — entre novamente.' })
    expect(updateProfileContact).not.toHaveBeenCalled()
  })

  it('recusa celular com menos de 10 dígitos', async () => {
    const result = await updateBrokerProfile({ phone: '(92) 9999', creci: 'CRECI-1' })

    expect(result).toEqual({ ok: false, error: 'Informe um celular válido com DDD.' })
    expect(updateProfileContact).not.toHaveBeenCalled()
  })

  it('recusa CRECI em branco', async () => {
    const result = await updateBrokerProfile({ phone: '(92) 99999-0000', creci: '   ' })

    expect(result).toEqual({ ok: false, error: 'Informe seu CRECI.' })
    expect(updateProfileContact).not.toHaveBeenCalled()
  })

  it('recusa celular com mais de 11 dígitos', async () => {
    const result = await updateBrokerProfile({ phone: '(92) 99999-00000', creci: 'CRECI-1' })
    expect(result).toEqual({ ok: false, error: 'Informe um celular válido com DDD.' })
    expect(updateProfileContact).not.toHaveBeenCalled()
  })

  it('recusa CRECI com mais de 20 caracteres', async () => {
    const result = await updateBrokerProfile({ phone: '(92) 99999-0000', creci: 'X'.repeat(21) })
    expect(result.ok).toBe(false)
    expect(updateProfileContact).not.toHaveBeenCalled()
  })

  it('recusa payload malformado', async () => {
    for (const input of [null, 'x', { phone: 123, creci: 'A' }, {}]) {
      const result = await updateBrokerProfile(input)
      expect(result.ok).toBe(false)
    }
    expect(updateProfileContact).not.toHaveBeenCalled()
  })

  it('retorna erro quando o perfil não existe', async () => {
    updateProfileContact.mockResolvedValue(false)

    const result = await updateBrokerProfile({ phone: '(92) 99999-0000', creci: 'CRECI-1' })

    expect(result).toEqual({ ok: false, error: 'Perfil não encontrado — entre novamente.' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('salva phone + creci com trim pro usuário da sessão e revalida o perfil', async () => {
    const result = await updateBrokerProfile({
      phone: ' (92) 99999-0000 ',
      creci: '  CRECI-AM 1234-F  ',
    })

    expect(result).toEqual({ ok: true })
    expect(updateProfileContact).toHaveBeenCalledWith('u1', {
      phone: '(92) 99999-0000',
      creci: 'CRECI-AM 1234-F',
    })
    expect(revalidatePath).toHaveBeenCalledWith('/painel')
  })
})

describe('loadBrokerContact action', () => {
  it('recusa sem sessão', async () => {
    getServerUser.mockResolvedValue(null)
    expect(await loadBrokerContact()).toEqual({
      ok: false,
      error: 'Sessão expirada — entre novamente.',
    })
  })

  it('lê o contato do corretor logado, vazio quando ainda não preenchido', async () => {
    getProfile.mockResolvedValueOnce({ phone: '5592999990000', creci: 'CRECI-1' })
    expect(await loadBrokerContact()).toEqual({
      ok: true,
      data: { phone: '5592999990000', creci: 'CRECI-1' },
    })
    expect(getProfile).toHaveBeenCalledWith('u1', 'u1')

    getProfile.mockResolvedValueOnce(null)
    expect(await loadBrokerContact()).toEqual({ ok: true, data: { phone: '', creci: '' } })
  })
})

describe('loadPropertyFormProfile action', () => {
  it('refuses without a session', async () => {
    getServerUser.mockResolvedValue(null)
    expect(await loadPropertyFormProfile()).toEqual({
      ok: false,
      error: 'Sessão expirada — entre novamente.',
    })
  })

  it('returns the id and the stored contact, null when missing', async () => {
    getServerUser.mockResolvedValue(user)
    getProfile.mockResolvedValue({ phone: '92999990000' })
    expect(await loadPropertyFormProfile()).toEqual({
      ok: true,
      data: { id: 'u1', phone: '92999990000', creci: null },
    })
  })
})

describe('loadPropertyFormProfile action', () => {
  it('returns the user id with phone and CRECI', async () => {
    getServerUser.mockResolvedValue(user)
    getProfile.mockResolvedValue({ phone: '92999990000' })
    expect(await loadPropertyFormProfile()).toEqual({
      ok: true,
      data: { id: 'u1', phone: '92999990000', creci: null },
    })
  })

  it('fails without a session', async () => {
    getServerUser.mockResolvedValue(null)
    expect(await loadPropertyFormProfile()).toEqual({
      ok: false,
      error: 'Sessão expirada — entre novamente.',
    })
  })
})
