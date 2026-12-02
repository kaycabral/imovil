import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PropertyDetailHeader } from './property-detail-header'

describe('PropertyDetailHeader', () => {
  it('shows the trail back to the listing', () => {
    render(<PropertyDetailHeader id="p1" city="Manaus" neighborhood="Centro" isOwner={false} />)

    expect(screen.getByRole('link', { name: 'Imóveis' })).toHaveAttribute('href', '/imoveis')
    expect(screen.getByText('Manaus')).toBeInTheDocument()
    expect(screen.getByText('Centro')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
  })

  it('offers the edit action to the owner', () => {
    render(<PropertyDetailHeader id="p1" city="Manaus" neighborhood="Centro" isOwner />)

    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      '/painel/imoveis/p1/editar',
    )
  })
})
