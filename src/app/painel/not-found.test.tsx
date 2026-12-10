import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PainelNotFound from './not-found'

describe('painel not-found', () => {
  it('mantém o shell com um caminho de volta aos imóveis', () => {
    render(<PainelNotFound />)
    expect(screen.getByText('Página não encontrada')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver meus imóveis' })).toHaveAttribute(
      'href',
      '/painel/imoveis',
    )
  })
})
