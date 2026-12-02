import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FilterBar } from './filter-bar'

const push = vi.fn<(href: string, options: { scroll: boolean }) => void>()
let search = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: (href: string, options: { scroll: boolean }) => push(href, options),
  }),
  useSearchParams: () => new URLSearchParams(search),
}))

function renderBar() {
  render(
    <FilterBar
      neighborhoods={['Adrianópolis', 'Centro']}
      kinds={['apartment', 'unknown-kind']}
      totalCount={10}
      filteredCount={4}
    />,
  )
}

async function pick(user: ReturnType<typeof userEvent.setup>, filter: RegExp, option: string) {
  await user.click(screen.getByRole('button', { name: /Filtros/ }))
  await user.click(await screen.findByRole('menuitem', { name: filter }))
  // Radix submenus don't take jsdom pointer clicks on their items: use the keyboard.
  ;(await screen.findByRole('menuitemradio', { name: option })).focus()
  await user.keyboard('{Enter}')
  // Picking keeps the menu open (DS): close it before the next pick.
  await user.keyboard('{Escape}')
  await user.keyboard('{Escape}')
}

beforeEach(() => {
  push.mockClear()
  search = ''
})

describe('FilterBar', () => {
  it('writes the filters, the sort and the search to the URL', async () => {
    const user = userEvent.setup()
    renderBar()

    await pick(user, /Pet/, 'Aceita pet')
    expect(push).toHaveBeenLastCalledWith('/imoveis?pet=1', { scroll: false })
    await pick(user, /Tipo/, 'unknown-kind')
    expect(push).toHaveBeenLastCalledWith('/imoveis?kind=unknown-kind&pet=1', { scroll: false })

    await user.click(screen.getByRole('button', { name: 'Mais barato' }))
    await user.click(await screen.findByRole('menuitemradio', { name: 'Mais caro' }))
    expect(push).toHaveBeenLastCalledWith('/imoveis?kind=unknown-kind&pet=1&sort=price-desc', {
      scroll: false,
    })

    await user.type(screen.getByRole('searchbox', { name: 'Busca' }), 'x{Enter}')
    expect(push).toHaveBeenLastCalledWith('/imoveis?q=x&kind=unknown-kind&pet=1&sort=price-desc', {
      scroll: false,
    })
    expect(screen.getByText('4 de 10 imóveis')).toBeInTheDocument()
  })

  it('reads every filter from the URL and clears them, keeping the search', async () => {
    const user = userEvent.setup()
    search =
      'q=casa&kind=apartment&bairro=Centro&rooms=2&max=3000&pet=1&furnished=1&parking=1&sort=price-desc'
    renderBar()

    expect(screen.getByRole('searchbox', { name: 'Busca' })).toHaveValue('casa')
    await user.click(screen.getByRole('button', { name: 'Filtros (7)' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Limpar filtros' }))
    expect(push).toHaveBeenLastCalledWith('/imoveis?q=casa&sort=price-desc', { scroll: false })
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeInTheDocument()
  })
})
