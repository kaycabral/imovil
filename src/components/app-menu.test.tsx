import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AppMenu } from './app-menu'

vi.mock('next/navigation', () => ({ usePathname: () => '/imoveis/casa-centro' }))

describe('AppMenu', () => {
  it('shows only "Entrar", to the login and back to the page', () => {
    render(<AppMenu />)
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/login?next=%2Fimoveis%2Fcasa-centro',
    )
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
