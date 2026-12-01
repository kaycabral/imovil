import type { UpdateBrokerProfileResult } from '@/app/actions/profile'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProfileRows } from './profile-rows'

type Contact = { phone: FormDataEntryValue | null; creci: FormDataEntryValue | null }

const updateBrokerProfile = vi.fn<(input: Contact) => Promise<UpdateBrokerProfileResult>>(() =>
  Promise.resolve({ ok: true }),
)
vi.mock('@/app/actions/profile', () => ({
  updateBrokerProfile: (input: Contact) => updateBrokerProfile(input),
}))

function renderWith(initial = { phone: '(92) 99999-0000', creci: 'CRECI-AM 1' }) {
  render(<ProfileRows initialValues={initial} />)
}

afterEach(() => {
  vi.resetAllMocks()
})

describe('ProfileRows', () => {
  it('pre-fills the saved values', () => {
    renderWith()
    expect(screen.getByLabelText('Celular')).toHaveValue('(92) 99999-0000')
    expect(screen.getByLabelText('CRECI')).toHaveValue('CRECI-AM 1')
  })

  it('masks the phone and saves on blur (desktop)', async () => {
    const user = userEvent.setup()
    renderWith()

    await user.clear(screen.getByLabelText('Celular'))
    await user.type(screen.getByLabelText('Celular'), '92988887777')
    await user.tab()

    await waitFor(() =>
      expect(updateBrokerProfile).toHaveBeenCalledWith({
        phone: '(92) 98888-7777',
        creci: 'CRECI-AM 1',
      }),
    )
  })

  it('sends nothing when nothing changed', async () => {
    const user = userEvent.setup()
    renderWith()
    await user.click(screen.getByLabelText('CRECI'))
    await user.tab()
    expect(updateBrokerProfile).not.toHaveBeenCalled()
  })

  it("shows the server's error", async () => {
    const user = userEvent.setup()
    updateBrokerProfile.mockResolvedValueOnce({ ok: false, error: 'Informe seu CRECI.' })
    renderWith()

    await user.type(screen.getByLabelText('CRECI'), 'X')
    await user.tab()

    expect(await screen.findByText('Informe seu CRECI.')).toBeInTheDocument()
  })

  it('shows a generic error when the action rejects', async () => {
    const user = userEvent.setup()
    updateBrokerProfile.mockRejectedValueOnce(new Error('network'))
    renderWith()

    await user.type(screen.getByLabelText('CRECI'), 'X')
    await user.tab()

    expect(await screen.findByText(/Não foi possível salvar/)).toBeInTheDocument()
  })
})
