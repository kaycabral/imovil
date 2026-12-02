import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ListingEmpty } from './listing-empty'

const push = vi.fn<(href: string, options: { scroll: boolean }) => void>()
let search = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: (href: string, options: { scroll: boolean }) => push(href, options),
  }),
  useSearchParams: () => new URLSearchParams(search),
}))

beforeEach(() => {
  push.mockClear()
  search = ''
})

describe('ListingEmpty', () => {
  it('offers to drop each narrowing filter that is active', async () => {
    search = 'max=2000&bairro=Centro&pet=1'
    const user = userEvent.setup()
    render(<ListingEmpty />)

    expect(screen.getByText('Nenhum imóvel corresponde a esses filtros.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Tirar a palavra-chave/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Tirar o limite de preço/ }))
    expect(push).toHaveBeenCalledWith('/imoveis?bairro=Centro&pet=1', { scroll: false })
  })

  it('goes back to the full listing when the last filter is dropped', async () => {
    search = 'q=varanda'
    const user = userEvent.setup()
    render(<ListingEmpty />)

    await user.click(screen.getByRole('button', { name: /Tirar a palavra-chave/ }))
    expect(push).toHaveBeenCalledWith('/imoveis', { scroll: false })
  })

  it('shows only the clear link when no suggestion applies', () => {
    search = 'pet=1'
    render(<ListingEmpty />)

    expect(screen.getByRole('link', { name: 'Limpar filtros' })).toHaveAttribute('href', '/imoveis')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
