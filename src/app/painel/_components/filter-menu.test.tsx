import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ALL, FilterMenu, type FilterConfig } from './filter-menu'

const replace = vi.fn<(href: string, options: { scroll: boolean }) => void>()
let search = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: (href: string, options: { scroll: boolean }) => replace(href, options),
  }),
  useSearchParams: () => new URLSearchParams(search),
}))

function statusFilter(value: string): FilterConfig {
  return {
    param: 'status',
    label: 'Status',
    value,
    options: [
      { value: ALL, label: 'Todos', count: 3 },
      { value: 'published', label: 'Publicados', count: 2 },
      { value: 'draft', label: 'Rascunho' },
    ],
  }
}

beforeEach(() => {
  replace.mockClear()
  search = ''
})

describe('FilterMenu', () => {
  it('mostra cada filtro como "Label / valor" e escreve a escolha na URL', async () => {
    const user = userEvent.setup()
    render(<FilterMenu path="/painel/imoveis" filters={[statusFilter(ALL)]} />)

    await user.click(screen.getByRole('button', { name: /Filtros/ }))
    await user.click(await screen.findByRole('menuitem', { name: /Status/ }))
    await user.click(await screen.findByRole('menuitemradio', { name: 'Publicados (2)' }))

    expect(replace).toHaveBeenCalledWith('/painel/imoveis?status=published', { scroll: false })
  })

  it('"Todos" tira o parâmetro e mantém os outros', async () => {
    const user = userEvent.setup()
    search = 'status=draft&page=2'
    render(<FilterMenu path="/painel/leads" filters={[statusFilter('draft')]} />)

    await user.click(screen.getByRole('button', { name: /Filtros/ }))
    await user.click(await screen.findByRole('menuitem', { name: /Status/ }))
    await user.click(await screen.findByRole('menuitemradio', { name: 'Todos (3)' }))

    expect(replace).toHaveBeenCalledWith('/painel/leads?page=2', { scroll: false })
  })

  it('"Limpar filtros" volta para a página sem filtros e fica desabilitado sem filtro', async () => {
    const user = userEvent.setup()
    search = 'status=draft'
    const { unmount } = render(
      <FilterMenu path="/painel/imoveis" filters={[statusFilter('draft')]} />,
    )

    await user.click(screen.getByRole('button', { name: /Filtros/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'Limpar filtros' }))
    expect(replace).toHaveBeenCalledWith('/painel/imoveis', { scroll: false })
    unmount()

    render(<FilterMenu path="/painel/imoveis" filters={[statusFilter(ALL)]} />)
    await user.click(screen.getByRole('button', { name: /Filtros/ }))
    expect(await screen.findByRole('menuitem', { name: 'Limpar filtros' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })
})
