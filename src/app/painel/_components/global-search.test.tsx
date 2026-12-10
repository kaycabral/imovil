import type { MyPropertySummary } from '@/app/actions/properties'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LayoutDashboard } from 'lucide-react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GlobalSearch } from './global-search'

const routerPush = vi.fn<(href: string) => void>()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (href: string) => routerPush(href) }),
}))
const loadMyProperties = vi.fn<() => Promise<MyPropertySummary[]>>()
vi.mock('@/app/actions/properties', () => ({ loadMyProperties: () => loadMyProperties() }))
const openSettings = vi.fn<(section: string) => void>()
vi.mock('./settings-modal', () => ({ openSettings: (s: string) => openSettings(s) }))

const pages = [
  { href: '/painel' as const, label: 'Painel', shortLabel: 'Início', icon: LayoutDashboard },
]

function renderSearch() {
  const onOpenChange = vi.fn<(open: boolean) => void>()
  render(<GlobalSearch open onOpenChange={onOpenChange} pages={pages} />)
  return onOpenChange
}

beforeEach(() => {
  loadMyProperties.mockResolvedValue([
    { id: 'p1', title: 'Casa nas Flores', neighborhood: 'Flores', status: 'draft' },
  ])
})
afterEach(() => vi.resetAllMocks())

describe('GlobalSearch', () => {
  it('lista os imóveis com bairro e status', async () => {
    renderSearch()
    const option = await screen.findByRole('option', { name: /Casa nas Flores/ })
    expect(option).toHaveTextContent('Flores · Rascunho')
  })

  it('"Novo imóvel" abre o dialog de criação e fecha a busca', async () => {
    const onOpenChange = renderSearch()
    await userEvent.click(await screen.findByRole('option', { name: /Novo imóvel/ }))
    expect(routerPush).toHaveBeenCalledWith('/painel/imoveis/novo')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('"Configurações" abre as configurações na conta', async () => {
    renderSearch()
    await userEvent.click(await screen.findByRole('option', { name: /Configurações/ }))
    expect(openSettings).toHaveBeenCalledWith('conta')
  })

  it('páginas navegam pelo href', async () => {
    renderSearch()
    await userEvent.click(await screen.findByRole('option', { name: 'Painel' }))
    expect(routerPush).toHaveBeenCalledWith('/painel')
  })

  it('sem imóveis quando a busca falha, mas mantém ações e páginas', async () => {
    loadMyProperties.mockRejectedValue(new Error('offline'))
    renderSearch()
    expect(await screen.findByRole('option', { name: /Novo imóvel/ })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Imóveis' })).toBeNull()
  })
})
