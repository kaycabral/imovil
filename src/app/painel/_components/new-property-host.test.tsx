import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NewPropertyHost, NewPropertyLink, useOpenNewProperty } from './new-property-host'

const load =
  vi.fn<
    () => Promise<
      | { ok: true; data: { id: string; phone: string | null; creci: string | null } }
      | { ok: false; error: string }
    >
  >()
vi.mock('@/app/actions/profile', () => ({ loadPropertyFormProfile: () => load() }))
const toastError = vi.fn<(m: string) => void>()
vi.mock('sonner', () => ({ toast: { error: (m: string) => toastError(m) } }))
vi.mock('@/app/painel/imoveis/_components/property-form', () => ({
  PropertyForm: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Novo imóvel">
      <button type="button" onClick={onClose}>
        Fechar
      </button>
    </div>
  ),
}))

function Opener() {
  const open = useOpenNewProperty()
  return (
    <button type="button" onClick={open}>
      Abrir
    </button>
  )
}

beforeEach(() => {
  load.mockReset()
  toastError.mockReset()
})

describe('NewPropertyHost', () => {
  it('opens the dialog in place and closes it', async () => {
    load.mockResolvedValue({ ok: true, data: { id: 'u1', phone: null, creci: null } })
    render(
      <NewPropertyHost>
        <Opener />
      </NewPropertyHost>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    expect(await screen.findByRole('dialog', { name: 'Novo imóvel' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says why when the profile cannot load', async () => {
    load.mockResolvedValue({ ok: false, error: 'Sessão expirada.' })
    render(
      <NewPropertyHost>
        <Opener />
      </NewPropertyHost>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Sessão expirada.'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('the link opens the dialog instead of navigating, keeping the href', async () => {
    load.mockResolvedValue({ ok: true, data: { id: 'u1', phone: null, creci: null } })
    render(
      <NewPropertyHost>
        <NewPropertyLink>Novo imóvel</NewPropertyLink>
      </NewPropertyHost>,
    )
    const link = screen.getByRole('link', { name: 'Novo imóvel' })
    expect(link).toHaveAttribute('href', '/painel/imoveis/novo')
    await userEvent.click(link)
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})
