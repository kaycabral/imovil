import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppMenuClient } from './_app-menu-client'

const signOut = vi.fn()
const signIn = vi.fn()
let user: { name: string; email: string; avatarUrl: string | null } | null = null

vi.mock('next/navigation', () => ({ usePathname: () => '/painel/imoveis' }))
vi.mock('@/hooks/use-user', () => ({ useUser: () => ({ user, loading: false }) }))
vi.mock('@/hooks/use-sign-out', () => ({ useSignOut: () => signOut }))
vi.mock('@/hooks/use-google-sign-in', () => ({
  useGoogleSignIn: () => ({ signIn, loading: false }),
}))

const features = { leads: true }

async function openSheet() {
  await userEvent.click(screen.getByRole('button', { name: 'Abrir menu' }))
  return screen.getByRole('dialog')
}

describe('AppMenuClient mobile sheet', () => {
  beforeEach(() => {
    signOut.mockReset()
    signIn.mockReset()
    user = null
  })

  it('lists the painel pages as link rows, marking the current one', async () => {
    user = { name: 'Ana Souza', email: 'ana@example.com', avatarUrl: null }
    render(<AppMenuClient features={features} />)
    const sheet = await openSheet()
    const nav = within(sheet).getByRole('navigation', { name: 'Menu' })

    expect(within(nav).getByRole('link', { name: 'Meus imóveis' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(nav).getByRole('link', { name: 'Painel' })).not.toHaveAttribute('aria-current')
    expect(within(nav).getByRole('link', { name: 'Leads' })).toHaveAttribute(
      'href',
      '/painel/leads',
    )
    expect(within(nav).getByRole('link', { name: 'Configurações' })).toBeVisible()
    expect(within(sheet).getByRole('link', { name: 'Criar imóvel' })).toHaveAttribute(
      'href',
      '/painel/imoveis/novo',
    )
  })

  it('signs out from the destructive row', async () => {
    user = { name: 'Ana Souza', email: 'ana@example.com', avatarUrl: null }
    render(<AppMenuClient features={features} />)
    const sheet = await openSheet()

    await userEvent.click(within(sheet).getByRole('button', { name: 'Sair' }))
    expect(signOut).toHaveBeenCalledOnce()
  })

  it('offers only Google sign-in when signed out', async () => {
    render(<AppMenuClient features={features} />)
    const sheet = await openSheet()

    expect(within(sheet).queryByRole('navigation')).toBeNull()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Continuar com Google' }))
    expect(signIn).toHaveBeenCalledOnce()
  })
})
