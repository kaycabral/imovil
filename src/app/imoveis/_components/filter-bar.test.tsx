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

beforeEach(() => {
  push.mockClear()
  search = ''
})

describe('FilterBar', () => {
  it('writes the search and toggles to the URL', async () => {
    const user = userEvent.setup()
    renderBar()

    await user.click(screen.getByRole('button', { name: 'Aceita pet' }))
    expect(push).toHaveBeenLastCalledWith('/imoveis?pet=1', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Mobiliado' }))
    await user.click(screen.getByRole('button', { name: 'Com vaga' }))
    expect(push).toHaveBeenLastCalledWith('/imoveis?pet=1&furnished=1&parking=1', {
      scroll: false,
    })

    await user.type(screen.getByLabelText('Busca'), 'x')
    expect(push).toHaveBeenLastCalledWith('/imoveis?q=x&pet=1&furnished=1&parking=1', {
      scroll: false,
    })
  })

  it('reads every filter from the URL and clears them', async () => {
    const user = userEvent.setup()
    search =
      'q=casa&kind=apartment&bairro=Centro&rooms=2&max=3000&pet=1&furnished=1&parking=1&sort=price-desc'
    renderBar()

    expect(screen.getByLabelText('Busca')).toHaveValue('casa')
    expect(screen.getByRole('button', { name: 'Aceita pet' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(push).toHaveBeenLastCalledWith('/imoveis', { scroll: false })
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull()
  })

  it('shows no clear button without filters', () => {
    renderBar()
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull()
  })
})
