import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ListSkeleton } from './list-skeleton'
import { MetricCard } from './metric-card'

describe('MetricCard', () => {
  it('mostra rótulo, valor e dica', () => {
    render(<MetricCard label="Rascunhos" value={3} hint="na região" />)
    expect(screen.getByText('Rascunhos')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('na região')).toBeInTheDocument()
  })

  it.each([
    ['up', '↑ subiu'],
    ['down', '↓ caiu'],
    ['flat', '→ igual'],
  ] as const)('tendência %s ganha a seta certa', (direction, text) => {
    render(<MetricCard label="Leads" value="10%" trend={{ direction, label: text.slice(2) }} />)
    expect(screen.getByText(text)).toBeInTheDocument()
  })
})

describe('ListSkeleton', () => {
  it('desenha as linhas de carregamento da lista do DS', () => {
    render(<ListSkeleton count={2} />)
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(2)
  })
})
