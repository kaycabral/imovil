import type { LoadBrokerContactResult } from '@/app/actions/profile'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppSidebar } from './app-sidebar'

const signOut = vi.fn<() => Promise<void>>()
vi.mock('@/hooks/use-sign-out', () => ({ useSignOut: () => signOut }))
vi.mock('next/navigation', () => ({ usePathname: () => '/painel' }))

const loadBrokerContact = vi.fn<() => Promise<LoadBrokerContactResult>>()
vi.mock('@/app/actions/profile', () => ({
  loadBrokerContact: () => loadBrokerContact(),
  updateBrokerProfile: vi.fn(),
}))

const account = { name: 'Juliana Prado', email: 'juliana@example.com', avatarUrl: null }

function renderShell() {
  render(
    <AppSidebar features={{ leads: false }} account={account}>
      <p>conteúdo</p>
    </AppSidebar>,
  )
}

function goTo(hash: string) {
  act(() => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

beforeEach(() => {
  signOut.mockResolvedValue()
  window.history.replaceState(null, '', '/painel')
})
afterEach(() => vi.resetAllMocks())

describe('AppSidebar', () => {
  it('leva "Publicar imóvel" na barra lateral', () => {
    renderShell()
    expect(screen.getByRole('link', { name: 'Publicar imóvel' })).toHaveAttribute(
      'href',
      '/painel/imoveis/novo',
    )
  })

  it('Ctrl+, abre as configurações na conta', async () => {
    renderShell()
    await userEvent.keyboard('{Control>},{/Control}')
    expect(window.location.hash).toBe('#configuracoes/conta')
  })

  it('o menu da conta tem Configurações com atalho e Sair', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getAllByRole('button', { name: 'Abrir menu da conta' })[0]!)

    const settings = await screen.findByRole('menuitem', { name: /Configurações/ })
    expect(settings).toHaveAttribute('aria-keyshortcuts', 'Control+Comma')
    expect(settings).toHaveAttribute('href', '#configuracoes/conta')

    await user.click(screen.getByRole('menuitem', { name: 'Sair' }))
    expect(signOut).toHaveBeenCalledTimes(1)
  })

  it('a seção Contato carrega o contato do corretor', async () => {
    loadBrokerContact.mockResolvedValue({
      ok: true,
      data: { phone: '(92) 99999-0000', creci: 'CRECI-AM 1' },
    })
    renderShell()
    goTo('#configuracoes/contato')

    expect(await screen.findByLabelText('Celular')).toHaveValue('(92) 99999-0000')
    expect(screen.getByLabelText('CRECI')).toHaveValue('CRECI-AM 1')
  })

  it('a seção Contato mostra o erro e tenta de novo', async () => {
    const user = userEvent.setup()
    loadBrokerContact.mockResolvedValueOnce({ ok: false, error: 'Falhou.' })
    loadBrokerContact.mockResolvedValueOnce({ ok: true, data: { phone: '', creci: '' } })
    renderShell()
    goTo('#configuracoes/contato')

    await user.click(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByLabelText('CRECI')).toBeInTheDocument()
    expect(loadBrokerContact).toHaveBeenCalledTimes(2)
  })
})
