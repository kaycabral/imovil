import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ImovilBrand } from './imovil-brand'

describe('ImovilBrand', () => {
  it('links the icon and name home', () => {
    render(<ImovilBrand />)
    expect(screen.getByRole('link', { name: 'Imovil' })).toHaveAttribute('href', '/imoveis')
  })
})
