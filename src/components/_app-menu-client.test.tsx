import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppMenuClient } from './_app-menu-client'

const signOut = vi.fn()
let user: { name: string; email: string; avatarUrl: string | null } | null = null

vi.mock('next/navigation', () => ({ usePathname: () => '/imoveis/casa-centro' }))
vi.mock('@/hooks/use-user', () => ({ useUser: () => ({ user, loading: false }) }))
vi.mock('@/hooks/use-sign-out', () => ({ useSignOut: () => signOut }))

const features = { leads: true }

describe('AppMenuClient', () => {
  beforeEach(() => {
    signOut.mockReset()
    user = null
  })

  it('sends a signed-out visitor to the login, back to the page they were on', () => {
    render(<AppMenuClient features={features} />)
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/login?next=%2Fimoveis%2Fcasa-centro',
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the main CTA on every width', () => {
    render(<AppMenuClient features={features} />)
    for (const link of screen.getAllByRole('link', { name: 'Criar imóvel' })) {
      expect(link).toHaveAttribute('href', '/painel/imoveis/novo')
    }
  })

  it('lists the painel pages and settings in the account menu', async () => {
    user = { name: 'Ana Souza', email: 'ana@example.com', avatarUrl: null }
    render(<AppMenuClient features={features} />)
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menu da conta' }))

    expect(screen.getByRole('menuitem', { name: 'Meus imóveis' })).toHaveAttribute(
      'href',
      '/painel/imoveis',
    )
    expect(screen.getByRole('menuitem', { name: 'Leads' })).toHaveAttribute('href', '/painel/leads')
    expect(screen.getByRole('menuitem', { name: 'Configurações' })).toBeVisible()
  })

  it('signs out from the account menu', async () => {
    user = { name: 'Ana Souza', email: 'ana@example.com', avatarUrl: null }
    render(<AppMenuClient features={features} />)
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menu da conta' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sair' }))
    expect(signOut).toHaveBeenCalledOnce()
  })
})
