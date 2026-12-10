import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PropertiesListLoading from './imoveis/loading'
import LeadsLoading from './leads/loading'
import DashboardOverviewLoading from './loading'

describe('painel loading states', () => {
  it.each([
    ['painel', DashboardOverviewLoading, 4 + 5],
    ['meus imóveis', PropertiesListLoading, 6],
    ['leads', LeadsLoading, 5],
  ] as const)('%s draws the DS list skeleton rows', (_, Loading, rows) => {
    render(<Loading />)
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(rows)
  })
})
