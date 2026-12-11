import type { LoadBrokerContactResult } from '@/app/actions/profile'
import { SidebarProvider } from '@cbrl/design'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppSidebar, DrawerAccount } from './app-sidebar'

const signOut = vi.fn<() => Promise<void>>()
vi.mock('@/hooks/use-sign-out', () => ({ useSignOut: () => signOut }))
const routerPush = vi.fn<(href: string) => void>()
vi.mock('next/navigation', () => ({
  usePathname: () => '/painel',
  useRouter: () => ({ push: (href: string) => routerPush(href), refresh: vi.fn() }),
}))

const loadMyProperties =
  vi.fn<() => Promise<{ id: string; title: string; neighborhood: string; status: 'published' }[]>>()
vi.mock('@/app/actions/properties', () => ({ loadMyProperties: () => loadMyProperties() }))

const loadBrokerContact = vi.fn<() => Promise<LoadBrokerContactResult>>()
const loadPropertyFormProfile = vi.fn<() => Promise<{ ok: false; error: string }>>()
vi.mock('@/app/actions/profile', () => ({
  loadBrokerContact: () => loadBrokerContact(),
  loadPropertyFormProfile: () => loadPropertyFormProfile(),
  updateBrokerProfile: () => Promise.resolve({ ok: true }),
}))

const deleteAccount = vi.fn<() => Promise<{ ok: true } | { ok: false; error: string }>>()
vi.mock('@/app/actions/account', () => ({ deleteAccount: () => deleteAccount() }))
const clearAllDrafts = vi.fn<() => void>()
vi.mock('@/app/painel/imoveis/_hooks/property-draft-storage', () => ({
  clearAllDrafts: () => clearAllDrafts(),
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
  loadBrokerContact.mockResolvedValue({ ok: true, data: { phone: '', creci: '' } })
  loadMyProperties.mockResolvedValue([
    { id: 'p1', title: 'Casa nas Flores', neighborhood: 'Flores', status: 'published' },
  ])
  window.history.replaceState(null, '', '/painel')
})
afterEach(() => vi.resetAllMocks())

describe('AppSidebar', () => {
  it('o "+" de Novo imóvel abre o dialog na página atual, sem navegar', async () => {
    loadPropertyFormProfile.mockResolvedValue({ ok: false, error: 'Sessão expirada.' })
    renderShell()
    await userEvent.click(screen.getByRole('button', { name: 'Novo imóvel' }))
    expect(loadPropertyFormProfile).toHaveBeenCalledOnce()
    expect(routerPush).not.toHaveBeenCalled()
  })

  it('Ctrl+K abre a busca com os imóveis do corretor; escolher um abre o editor', async () => {
    renderShell()
    await userEvent.keyboard('{Control>}k{/Control}')
    const option = await screen.findByRole('option', { name: /Casa nas Flores/ })
    await userEvent.click(option)
    expect(routerPush).toHaveBeenCalledWith('/painel/imoveis/p1/editar')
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

  it('o Perfil traz o contato do corretor nas linhas da conta', async () => {
    loadBrokerContact.mockResolvedValue({
      ok: true,
      data: { phone: '(92) 99999-0000', creci: 'CRECI-AM 1' },
    })
    renderShell()
    goTo('#configuracoes/conta')

    expect(await screen.findByLabelText('Celular')).toHaveValue('(92) 99999-0000')
    expect(screen.getByLabelText('CRECI')).toHaveValue('CRECI-AM 1')
  })

  it('o link antigo da seção Contato abre a conta', async () => {
    loadBrokerContact.mockResolvedValue({ ok: true, data: { phone: '', creci: '' } })
    loadMyProperties.mockResolvedValue([
      { id: 'p1', title: 'Casa nas Flores', neighborhood: 'Flores', status: 'published' },
    ])
    renderShell()
    goTo('#configuracoes/contato')

    expect(await screen.findByLabelText('CRECI')).toBeInTheDocument()
    expect(window.location.hash).toBe('#configuracoes/conta')
  })

  it('o Perfil mostra o erro do contato e tenta de novo', async () => {
    const user = userEvent.setup()
    loadBrokerContact.mockResolvedValueOnce({ ok: false, error: 'Falhou.' })
    loadBrokerContact.mockResolvedValueOnce({ ok: true, data: { phone: '', creci: '' } })
    renderShell()
    goTo('#configuracoes/conta')

    await user.click(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByLabelText('CRECI')).toBeInTheDocument()
    expect(loadBrokerContact).toHaveBeenCalledTimes(2)
  })

  it('excluir conta pede confirmação e mostra o erro da action', async () => {
    const user = userEvent.setup()
    loadBrokerContact.mockResolvedValue({ ok: true, data: { phone: '', creci: '' } })
    loadMyProperties.mockResolvedValue([
      { id: 'p1', title: 'Casa nas Flores', neighborhood: 'Flores', status: 'published' },
    ])
    deleteAccount.mockResolvedValue({ ok: false, error: 'Não deu.' })
    renderShell()
    goTo('#configuracoes/conta')

    await user.click(await screen.findByRole('button', { name: 'Excluir conta' }))
    const confirm = await screen.findByRole('alertdialog')
    await user.click(within(confirm).getByRole('button', { name: 'Excluir conta' }))

    expect(deleteAccount).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Não deu.')).toBeInTheDocument()
    expect(clearAllDrafts).not.toHaveBeenCalled()
  })
})

describe('DrawerAccount', () => {
  it('mostra nome e e-mail e abre Configurações › Conta', async () => {
    render(
      <SidebarProvider>
        <DrawerAccount account={{ ...account, avatarUrl: 'https://example.com/a.png' }} />
      </SidebarProvider>,
    )
    const card = screen.getByRole('button', { name: 'Configurações — Juliana Prado' })
    expect(card).toHaveTextContent('juliana@example.com')
    await userEvent.click(card)
    expect(window.location.hash).toBe('#configuracoes/conta')
  })

  it('cai no e-mail, ou em "Conta", sem nome', () => {
    const { unmount } = render(
      <SidebarProvider>
        <DrawerAccount account={{ name: null, email: 'ana@example.com', avatarUrl: null }} />
      </SidebarProvider>,
    )
    expect(screen.getByRole('button', { name: 'Configurações — ana@example.com' })).toBeVisible()
    unmount()
    render(
      <SidebarProvider>
        <DrawerAccount account={{ name: null, email: null, avatarUrl: null }} />
      </SidebarProvider>,
    )
    expect(screen.getByRole('button', { name: 'Configurações — Conta' })).toBeVisible()
  })
})
