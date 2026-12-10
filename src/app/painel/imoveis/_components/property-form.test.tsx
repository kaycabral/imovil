import type { UpdateBrokerProfileResult } from '@/app/actions/profile'
import type { CreatePropertyResult, UpdatePropertyResult } from '@/app/actions/properties'
import type { PropertyCreateInput } from '@/shared'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PROPERTY_FORM_DEFAULTS } from '../_data/property-form-schema'
import { PropertyForm, type PropertyFormProfile } from './property-form'

function parseDraft(raw: string): { values: { title: string } } {
  const value: unknown = JSON.parse(raw)
  if (
    typeof value === 'object' &&
    value !== null &&
    'values' in value &&
    typeof value.values === 'object' &&
    value.values !== null &&
    'title' in value.values &&
    typeof value.values.title === 'string'
  ) {
    return { values: { title: value.values.title } }
  }
  throw new Error('invalid draft shape')
}

const routerPush = vi.fn<(href: string) => void>()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (href: string) => routerPush(href), refresh: vi.fn() }),
}))

type Contact = { phone: string; creci: string }
type StorageError = { message: string } | null

const updateBrokerProfile = vi.fn<(input: Contact) => Promise<UpdateBrokerProfileResult>>()
vi.mock('@/app/actions/profile', () => ({
  updateBrokerProfile: (input: Contact) => updateBrokerProfile(input),
}))

// Fake Supabase browser client: just the Auth/Storage surface the form uses.
let sessionUserId: string | null = 'uid-1'
const getSession = vi.fn(() =>
  Promise.resolve({
    data: { session: sessionUserId ? { user: { id: sessionUserId } } : null },
  }),
)
const upload = vi
  .fn<
    (path: string, file: File, options: { contentType: string }) => Promise<{ error: StorageError }>
  >()
  .mockResolvedValue({ error: null })
const getPublicUrl = vi.fn((path: string) => ({
  data: { publicUrl: `https://storage.example.com/${path}` },
}))
const remove = vi
  .fn<(paths: string[]) => Promise<{ error: StorageError }>>()
  .mockResolvedValue({ error: null })
const storageFrom = vi.fn((_bucket: string) => ({ upload, getPublicUrl, remove }))
vi.mock('@cbrl/supabase/client', () => ({
  getSupabaseBrowserClient: () => ({
    auth: { getSession: () => getSession() },
    storage: { from: (bucket: string) => storageFrom(bucket) },
  }),
}))

const createProperty = vi
  .fn<(input: PropertyCreateInput) => Promise<CreatePropertyResult>>()
  .mockResolvedValue({ ok: true, id: 'abc', slug: 'test' })
const updateProperty = vi
  .fn<(propertyId: string, input: PropertyCreateInput) => Promise<UpdatePropertyResult>>()
  .mockResolvedValue({ ok: true, slug: 'test' })
vi.mock('@/app/actions/properties', () => ({
  createProperty: (input: PropertyCreateInput) => createProperty(input),
  updateProperty: (propertyId: string, input: PropertyCreateInput) =>
    updateProperty(propertyId, input),
}))

const toastSuccess = vi.fn<(...args: unknown[]) => void>()
const toastError = vi.fn<(...args: unknown[]) => void>()
vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}))

const profileWithPhone: PropertyFormProfile = {
  id: 'uid-1',
  phone: '(92) 99999-0000',
  creci: 'CRECI-AM 1234-F',
}
const profileNoPhone: PropertyFormProfile = {
  id: 'uid-1',
  phone: null,
  creci: null,
}

type User = ReturnType<typeof userEvent.setup>

/** Walks the create steps with "Continuar" until the last one (Fotos). */
async function toLastStep(user: User) {
  for (const step of [2, 3, 4]) {
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByText(`Passo ${step} de 4`)
  }
}

/** Fills the "Anúncio" step and moves on to "Endereço". */
async function toAddressStep(user: User) {
  await user.type(screen.getByLabelText(/Título/), 'Apartamento teste')
  await user.type(screen.getByLabelText('Descrição'), 'Descrição.')
  await user.click(screen.getByRole('button', { name: 'Continuar' }))
  await screen.findByText('Passo 2 de 4')
}

beforeEach(() => {
  window.localStorage.clear()
  sessionUserId = 'uid-1'
  getSession.mockClear()
  upload.mockClear()
  upload.mockResolvedValue({ error: null })
  getPublicUrl.mockClear()
  remove.mockClear()
  remove.mockResolvedValue({ error: null })
  storageFrom.mockClear()
  updateBrokerProfile.mockReset()
  updateBrokerProfile.mockResolvedValue({ ok: true })
  createProperty.mockClear()
  updateProperty.mockClear()
  toastSuccess.mockClear()
  toastError.mockClear()
  createProperty.mockResolvedValue({ ok: true, id: 'abc', slug: 'test' })
  updateProperty.mockResolvedValue({ ok: true, slug: 'test' })
  // Mock global fetch used pelo lookup de CEP.
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          postalCode: '69057070',
          state: 'AM',
          city: 'Manaus',
          neighborhood: 'Adrianópolis',
          street: 'Rua Teste',
        }),
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('PropertyForm — structure', () => {
  it('renderiza as sections principais sem a seção de corretor', () => {
    render(<PropertyForm profile={profileWithPhone} />)
    expect(screen.getByText('Anúncio')).toBeInTheDocument()
    expect(screen.getByText('Endereço')).toBeInTheDocument()
    expect(screen.getByText('Valores')).toBeInTheDocument()
    expect(screen.getByText('Fotos')).toBeInTheDocument()
    expect(screen.queryByText('Corretor responsável')).not.toBeInTheDocument()
  })

  it('usa o label "Valor do aluguel" por padrão e troca para "Valor de venda" ao trocar modalidade', async () => {
    const user = userEvent.setup()
    render(<PropertyForm profile={profileWithPhone} />)

    expect(screen.getByText('Valor do aluguel')).toBeInTheDocument()

    // Radix Select é flaky em jsdom — abrimos o combobox de "Modalidade" e
    // selecionamos "Venda" via click no option visível.
    const dealCombobox = screen.getAllByRole('combobox')[0]!
    await user.click(dealCombobox)
    const saleOption = await screen.findByRole('option', { name: 'Venda' })
    await user.click(saleOption)

    await waitFor(() => {
      expect(screen.getByText('Valor de venda')).toBeInTheDocument()
    })
  })
})

describe('PropertyForm — CEP autofill', () => {
  it('dispara lookup quando o CEP chega em 8 dígitos e mostra o resumo', async () => {
    const user = userEvent.setup()
    render(<PropertyForm profile={profileWithPhone} />)

    await toAddressStep(user)
    await user.type(screen.getByLabelText(/CEP/), '69057070')

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('/api/postal-code/69057070')
    })
    await waitFor(() => {
      expect(screen.getByText('Rua Teste')).toBeInTheDocument()
    })
    expect(screen.getByText(/Adrianópolis.*Manaus.*AM/)).toBeInTheDocument()
  })

  it('mostra aviso destrutivo quando o CEP não retorna bairro', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            postalCode: '12345678',
            state: 'AM',
            city: 'Manaus',
            neighborhood: '',
            street: '',
          }),
      }),
    )

    render(<PropertyForm profile={profileWithPhone} />)
    await toAddressStep(user)
    await user.type(screen.getByLabelText(/CEP/), '12345678')

    await waitFor(() => {
      expect(screen.getByText(/Esse CEP não tem bairro cadastrado/)).toBeInTheDocument()
    })
  })
})

describe('PropertyForm — MoneyField', () => {
  it('bloqueia teclas não numéricas e deixa passar dígitos, navegação e atalhos', () => {
    render(<PropertyForm profile={profileWithPhone} />)
    const valueInput = screen.getByLabelText('Valor do aluguel')
    expect(fireEvent.keyDown(valueInput, { key: 'a' })).toBe(false)
    expect(fireEvent.keyDown(valueInput, { key: '5' })).toBe(true)
    expect(fireEvent.keyDown(valueInput, { key: 'Backspace' })).toBe(true)
    expect(fireEvent.keyDown(valueInput, { key: 'v', ctrlKey: true })).toBe(true)
  })

  it('formata input como "R$ X.XXX,XX" (cents-first)', () => {
    render(<PropertyForm profile={profileWithPhone} />)

    // Label→input wiring: usuário acha pelo label, não por placeholder ou CSS.
    const valueInput = screen.getByLabelText('Valor do aluguel')
    fireEvent.change(valueInput, { target: { value: '280050' } })

    expect(valueInput).toHaveValue('2.800,50')
  })

  it('remove caracteres não-numéricos (onChange sanitiza)', () => {
    render(<PropertyForm profile={profileWithPhone} />)

    const valueInput = screen.getByLabelText('Valor do aluguel')
    fireEvent.change(valueInput, { target: { value: '28,50abc' } })

    // "28", "5", "0" → 2850 cents → "28,50"
    expect(valueInput).toHaveValue('28,50')
  })

  it('desloca dígitos a partir dos centavos sobre um valor já formatado', () => {
    render(<PropertyForm profile={profileWithPhone} />)

    const valueInput = screen.getByLabelText('Valor do aluguel')
    fireEvent.change(valueInput, { target: { value: '1.234,56' } })
    fireEvent.change(valueInput, { target: { value: '1.234,567' } })

    expect(valueInput).toHaveValue('12.345,67')
  })

  it('esvazia o campo quando todos os dígitos são apagados', () => {
    render(<PropertyForm profile={profileWithPhone} />)

    const valueInput = screen.getByLabelText('Valor do aluguel')
    fireEvent.change(valueInput, { target: { value: '5' } })
    expect(valueInput).toHaveValue('0,05')
    fireEvent.change(valueInput, { target: { value: '0,0' } })

    expect(valueInput).toHaveValue('')
  })
})

describe('PropertyForm — validation gates', () => {
  it('bloqueia submit quando nenhuma imagem foi enviada (mesmo com form totalmente preenchido)', async () => {
    const user = userEvent.setup()
    // Rascunho completo, exceto imagens
    window.localStorage.setItem(
      'property-form:draft:uid-1',
      JSON.stringify({
        values: {
          kind: 'apartment',
          deal: 'rental',
          title: 'Apartamento test',
          subtitle: '',
          postalCode: '69057070',
          street: 'Rua',
          neighborhood: 'Bairro',
          state: 'AM',
          city: 'Manaus',
          price: 280000,
          condo: 0,
          iptu: 0,
          area: 50,
          rooms: 2,
          suites: 0,
          parking: 0,
          petFriendly: false,
          furnished: false,
          transitDistanceMin: 0,
          transitLabel: '',
          builtYear: 2020,
          descriptionText: 'Descrição qualquer.',
        },
        images: [],
        postalCodeInput: '69057070',
        postalCodeResult: {
          postalCode: '69057070',
          state: 'AM',
          city: 'Manaus',
          neighborhood: 'Bairro',
          street: 'Rua',
        },
        savedAt: Date.now(),
      }),
    )

    render(<PropertyForm profile={profileWithPhone} />)
    await waitFor(() => expect(screen.getByLabelText(/Título/)).toHaveValue('Apartamento test'))

    await toLastStep(user)
    await user.click(screen.getByRole('button', { name: /Salvar como rascunho/i }))

    expect(await screen.findByText('Envie ao menos 1 imagem.')).toBeInTheDocument()
    expect(createProperty).not.toHaveBeenCalled()
  })
})

describe('PropertyForm — persistência em localStorage', () => {
  it('salva o rascunho em localStorage a cada mudança', async () => {
    const user = userEvent.setup()
    render(<PropertyForm profile={profileWithPhone} />)

    await user.type(screen.getByLabelText(/Título/), 'Meu imóvel')

    await waitFor(() => {
      const raw = window.localStorage.getItem('property-form:draft:uid-1')
      expect(raw).toBeTruthy()
      const parsed = parseDraft(raw!)
      expect(parsed.values.title).toBe('Meu imóvel')
    })
  })

  it('restaura o rascunho do localStorage na montagem', async () => {
    window.localStorage.setItem(
      'property-form:draft:uid-1',
      JSON.stringify({
        values: {
          kind: 'studio',
          deal: 'sale',
          title: 'Título salvo',
          subtitle: '',
          postalCode: '',
          street: '',
          neighborhood: '',
          state: '',
          city: '',
          price: 150000,
          condo: 0,
          iptu: 0,
          area: 40,
          rooms: 1,
          suites: 0,
          parking: 0,
          petFriendly: false,
          furnished: false,
          transitDistanceMin: 0,
          transitLabel: '',
          builtYear: 2026,
          descriptionText: 'Desc',
        },
        images: [],
        postalCodeInput: '',
        postalCodeResult: null,
        savedAt: Date.now(),
      }),
    )

    render(<PropertyForm profile={profileWithPhone} />)
    await waitFor(() => {
      expect(screen.getByLabelText(/Título/)).toHaveValue('Título salvo')
    })
  })

  it('descartar ao fechar apaga o rascunho e as imagens do Storage', async () => {
    routerPush.mockClear()
    window.localStorage.setItem(
      'property-form:draft:uid-1',
      JSON.stringify({
        values: {
          kind: 'apartment',
          deal: 'rental',
          title: 'Título a limpar',
          subtitle: '',
          postalCode: '',
          street: '',
          neighborhood: '',
          state: '',
          city: '',
          price: 0,
          condo: 0,
          iptu: 0,
          area: 0,
          rooms: 1,
          suites: 0,
          parking: 0,
          petFriendly: false,
          furnished: false,
          transitDistanceMin: 0,
          transitLabel: '',
          builtYear: 2026,
          descriptionText: '',
        },
        images: [
          { path: 'properties/uid-1/x/a.jpg', src: 'https://fake/a.jpg', alt: 'a' },
          { path: 'properties/uid-1/x/b.jpg', src: 'https://fake/b.jpg', alt: 'b' },
        ],
        postalCodeInput: '',
        postalCodeResult: null,
        savedAt: Date.now(),
      }),
    )

    const user = userEvent.setup()
    render(<PropertyForm profile={profileWithPhone} />)

    await waitFor(() => {
      expect(screen.getByLabelText(/Título/)).toHaveValue('Título a limpar')
    })

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await screen.findByRole('alertdialog', { name: 'Descartar rascunho?' })
    await user.click(screen.getByRole('button', { name: 'Descartar' }))

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith('/painel/imoveis'))
    expect(storageFrom).toHaveBeenCalledWith('property-images')
    expect(remove).toHaveBeenCalledWith(['properties/uid-1/x/a.jpg', 'properties/uid-1/x/b.jpg'])
    await waitFor(() => {
      expect(window.localStorage.getItem('property-form:draft:uid-1')).toBeNull()
    })
  })
})

describe('PropertyForm — phone dialog', () => {
  it('abre o dialog de telefone no submit quando profile.phone está vazio', async () => {
    const user = userEvent.setup()
    // pré-popula um rascunho com imagem (pra não ser bloqueado pelo "envie ao menos 1 imagem")
    window.localStorage.setItem(
      'property-form:draft:uid-1',
      JSON.stringify({
        values: {
          kind: 'apartment',
          deal: 'rental',
          title: 'Válido suficiente',
          subtitle: '',
          postalCode: '69057070',
          street: 'Rua',
          neighborhood: 'Bairro',
          state: 'AM',
          city: 'Manaus',
          price: 280000,
          condo: 0,
          iptu: 0,
          area: 50,
          rooms: 2,
          suites: 0,
          parking: 0,
          petFriendly: false,
          furnished: false,
          transitDistanceMin: 0,
          transitLabel: '',
          builtYear: 2020,
          descriptionText: 'Descrição qualquer.',
        },
        images: [{ path: 'x/y.jpg', src: 'https://fake/a.jpg', alt: 'a' }],
        postalCodeInput: '69057070',
        postalCodeResult: {
          postalCode: '69057070',
          state: 'AM',
          city: 'Manaus',
          neighborhood: 'Bairro',
          street: 'Rua',
        },
        savedAt: Date.now(),
      }),
    )

    render(<PropertyForm profile={profileNoPhone} />)
    await waitFor(() => expect(screen.getByLabelText(/Título/)).toHaveValue('Válido suficiente'))

    await toLastStep(user)
    await user.click(screen.getByRole('button', { name: /Salvar como rascunho/i }))

    expect(await screen.findByText(/Quase lá — precisamos do seu contato/)).toBeInTheDocument()
    expect(createProperty).not.toHaveBeenCalled()
  })

  it('pula o dialog e chama createProperty quando phone já existe', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(
      'property-form:draft:uid-1',
      JSON.stringify({
        values: {
          kind: 'apartment',
          deal: 'rental',
          title: 'Título ok',
          subtitle: '',
          postalCode: '69057070',
          street: 'Rua',
          neighborhood: 'Bairro',
          state: 'AM',
          city: 'Manaus',
          price: 280000,
          condo: 0,
          iptu: 0,
          area: 50,
          rooms: 2,
          suites: 0,
          parking: 0,
          petFriendly: false,
          furnished: false,
          transitDistanceMin: 0,
          transitLabel: '',
          builtYear: 2020,
          descriptionText: 'Descrição qualquer.',
        },
        images: [{ path: 'x/y.jpg', src: 'https://fake/a.jpg', alt: 'a' }],
        postalCodeInput: '69057070',
        postalCodeResult: {
          postalCode: '69057070',
          state: 'AM',
          city: 'Manaus',
          neighborhood: 'Bairro',
          street: 'Rua',
        },
        savedAt: Date.now(),
      }),
    )

    render(<PropertyForm profile={profileWithPhone} />)
    await waitFor(() => expect(screen.getByLabelText(/Título/)).toHaveValue('Título ok'))

    await toLastStep(user)
    await user.click(screen.getByRole('button', { name: /Salvar como rascunho/i }))

    expect(screen.queryByText(/Quase lá/)).not.toBeInTheDocument()
    await waitFor(() => expect(createProperty).toHaveBeenCalledTimes(1))

    const [payload] = createProperty.mock.calls[0]!
    expect(payload).toMatchObject({
      kind: 'apartment',
      deal: 'rental',
      price: 280000,
      postalCode: '69057070',
      neighborhood: 'Bairro',
      city: 'Manaus',
      state: 'AM',
      images: expect.arrayContaining([expect.objectContaining({ path: 'x/y.jpg' })]),
    })
    // a descrição precisa virar array de parágrafos
    expect(payload.description).toEqual(['Descrição qualquer.'])
  })
})

describe('PropertyForm — submit happy path', () => {
  const readyDraft = JSON.stringify({
    values: {
      kind: 'apartment',
      deal: 'rental',
      title: 'Título ok',
      subtitle: '',
      postalCode: '69057070',
      street: 'Rua',
      neighborhood: 'Bairro',
      state: 'AM',
      city: 'Manaus',
      price: 280000,
      condo: 0,
      iptu: 0,
      area: 50,
      rooms: 2,
      suites: 0,
      parking: 0,
      petFriendly: false,
      furnished: false,
      transitDistanceMin: 0,
      transitLabel: '',
      builtYear: 2020,
      descriptionText: 'Descrição.',
    },
    images: [{ path: 'x/y.jpg', src: 'https://fake/a.jpg', alt: 'a' }],
    postalCodeInput: '69057070',
    postalCodeResult: {
      postalCode: '69057070',
      state: 'AM',
      city: 'Manaus',
      neighborhood: 'Bairro',
      street: 'Rua',
    },
    savedAt: Date.now(),
  })

  it('sucesso: chama createProperty, mostra toast, limpa localStorage', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem('property-form:draft:uid-1', readyDraft)

    render(<PropertyForm profile={profileWithPhone} />)
    await waitFor(() => expect(screen.getByLabelText(/Título/)).toHaveValue('Título ok'))

    await toLastStep(user)
    await user.click(screen.getByRole('button', { name: /Salvar como rascunho/i }))

    await waitFor(() => expect(createProperty).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Imóvel criado como rascunho.'))
    await waitFor(() => expect(window.localStorage.getItem('property-form:draft:uid-1')).toBeNull())
  })

  it('erro do server: mostra toast.error e mantém o rascunho', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem('property-form:draft:uid-1', readyDraft)
    createProperty.mockResolvedValueOnce({ ok: false, error: 'Falha no servidor' })

    render(<PropertyForm profile={profileWithPhone} />)
    await waitFor(() => expect(screen.getByLabelText(/Título/)).toHaveValue('Título ok'))

    await toLastStep(user)
    await user.click(screen.getByRole('button', { name: /Salvar como rascunho/i }))

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Falha no servidor'))
    expect(toastSuccess).not.toHaveBeenCalled()
    // rascunho permanece
    expect(window.localStorage.getItem('property-form:draft:uid-1')).not.toBeNull()
  })
})

describe('BrokerContactDialog — validação', () => {
  function draftWithoutBrokerInfo() {
    return JSON.stringify({
      values: {
        kind: 'apartment',
        deal: 'rental',
        title: 'Título ok',
        subtitle: '',
        postalCode: '69057070',
        street: 'Rua',
        neighborhood: 'Bairro',
        state: 'AM',
        city: 'Manaus',
        price: 280000,
        condo: 0,
        iptu: 0,
        area: 50,
        rooms: 2,
        suites: 0,
        parking: 0,
        petFriendly: false,
        furnished: false,
        transitDistanceMin: 0,
        transitLabel: '',
        builtYear: 2020,
        descriptionText: 'Descrição.',
      },
      images: [{ path: 'x/y.jpg', src: 'https://fake/a.jpg', alt: 'a' }],
      postalCodeInput: '69057070',
      postalCodeResult: {
        postalCode: '69057070',
        state: 'AM',
        city: 'Manaus',
        neighborhood: 'Bairro',
        street: 'Rua',
      },
      savedAt: Date.now(),
    })
  }

  it('bloqueia com celular inválido', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem('property-form:draft:uid-1', draftWithoutBrokerInfo())

    render(<PropertyForm profile={profileNoPhone} />)
    await waitFor(() => expect(screen.getByLabelText(/Título/)).toHaveValue('Título ok'))
    await toLastStep(user)
    await user.click(screen.getByRole('button', { name: /Salvar como rascunho/i }))

    await screen.findByText(/Quase lá/)
    await user.type(screen.getByLabelText('Celular'), '9291')
    await user.type(screen.getByLabelText('CRECI'), 'CRECI-AM 1')
    await user.click(screen.getByRole('button', { name: /Salvar e continuar/i }))

    expect(await screen.findByText(/celular válido/i)).toBeInTheDocument()
    expect(updateBrokerProfile).not.toHaveBeenCalled()
    expect(createProperty).not.toHaveBeenCalled()
  })

  it('bloqueia com CRECI vazio', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem('property-form:draft:uid-1', draftWithoutBrokerInfo())

    render(<PropertyForm profile={profileNoPhone} />)
    await waitFor(() => expect(screen.getByLabelText(/Título/)).toHaveValue('Título ok'))
    await toLastStep(user)
    await user.click(screen.getByRole('button', { name: /Salvar como rascunho/i }))

    await screen.findByText(/Quase lá/)
    await user.type(screen.getByLabelText('Celular'), '(92) 99999-0000')
    // CRECI em branco
    await user.click(screen.getByRole('button', { name: /Salvar e continuar/i }))

    expect(await screen.findByText(/Informe seu CRECI/)).toBeInTheDocument()
    expect(updateBrokerProfile).not.toHaveBeenCalled()
    expect(createProperty).not.toHaveBeenCalled()
  })

  it('salva contato e segue com createProperty quando tudo válido', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem('property-form:draft:uid-1', draftWithoutBrokerInfo())

    render(<PropertyForm profile={profileNoPhone} />)
    await waitFor(() => expect(screen.getByLabelText(/Título/)).toHaveValue('Título ok'))
    await toLastStep(user)
    await user.click(screen.getByRole('button', { name: /Salvar como rascunho/i }))

    await screen.findByText(/Quase lá/)
    await user.type(screen.getByLabelText('Celular'), '(92) 99999-0000')
    await user.type(screen.getByLabelText('CRECI'), 'CRECI-AM 1234')
    await user.click(screen.getByRole('button', { name: /Salvar e continuar/i }))

    await waitFor(() =>
      expect(updateBrokerProfile).toHaveBeenCalledWith({
        phone: '(92) 99999-0000',
        creci: 'CRECI-AM 1234',
      }),
    )
    await waitFor(() => expect(createProperty).toHaveBeenCalledTimes(1))
  })
  it('mostra o erro do servidor e não cria o imóvel quando salvar o contato falha', async () => {
    const user = userEvent.setup()
    updateBrokerProfile.mockResolvedValueOnce({ ok: false, error: 'Informe seu CRECI.' })
    window.localStorage.setItem('property-form:draft:uid-1', draftWithoutBrokerInfo())

    render(<PropertyForm profile={profileNoPhone} />)
    await waitFor(() => expect(screen.getByLabelText(/Título/)).toHaveValue('Título ok'))
    await toLastStep(user)
    await user.click(screen.getByRole('button', { name: /Salvar como rascunho/i }))

    await screen.findByText(/Quase lá/)
    await user.type(screen.getByLabelText('Celular'), '(92) 99999-0000')
    await user.type(screen.getByLabelText('CRECI'), 'CRECI-AM 1234')
    await user.click(screen.getByRole('button', { name: /Salvar e continuar/i }))

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Informe seu CRECI.'))
    expect(createProperty).not.toHaveBeenCalled()
    expect(screen.getByText(/Quase lá/)).toBeInTheDocument()
  })
})

describe('PropertyForm — edit mode', () => {
  function buildInitial() {
    return {
      values: {
        kind: 'apartment' as const,
        deal: 'rental' as const,
        title: 'Já existia',
        subtitle: '',
        postalCode: '69057070',
        street: 'Rua',
        neighborhood: 'Bairro',
        state: 'AM',
        city: 'Manaus',
        price: 280000,
        condo: 0,
        iptu: 0,
        area: 50,
        rooms: 2,
        suites: 0,
        parking: 0,
        petFriendly: false,
        furnished: false,
        transitDistanceMin: 0,
        transitLabel: '',
        builtYear: 2020,
        descriptionText: 'Descrição restaurada.',
      },
      images: [{ path: 'p/1', src: 'https://x/y.jpg', alt: 'a' }],
      postalCodeInput: '69057-070',
      postalCodeResult: {
        postalCode: '69057070',
        state: 'AM',
        city: 'Manaus',
        neighborhood: 'Bairro',
        street: 'Rua',
      },
    }
  }

  it('pré-popula com initial e mostra "Salvar alterações" em vez de rascunho', () => {
    render(
      <PropertyForm
        profile={profileWithPhone}
        mode="edit"
        propertyId="p42"
        initial={buildInitial()}
      />,
    )
    expect(screen.getByLabelText(/Título/)).toHaveValue('Já existia')
    expect(screen.getByRole('button', { name: /Salvar alterações/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Salvar como rascunho/i })).not.toBeInTheDocument()
  })

  it('fecha direto, sem perguntar, quando nada mudou em edit', async () => {
    const user = userEvent.setup()
    routerPush.mockClear()
    render(
      <PropertyForm
        profile={profileWithPhone}
        mode="edit"
        propertyId="p42"
        initial={buildInitial()}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(routerPush).toHaveBeenCalledWith('/painel/imoveis')
  })

  it('no submit chama updateProperty(propertyId, payload) em vez de createProperty', async () => {
    const user = userEvent.setup()
    render(
      <PropertyForm
        profile={profileWithPhone}
        mode="edit"
        propertyId="p42"
        initial={buildInitial()}
      />,
    )

    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }))

    await waitFor(() => expect(updateProperty).toHaveBeenCalledTimes(1))
    expect(createProperty).not.toHaveBeenCalled()
    const [id, payload] = updateProperty.mock.calls[0]!
    expect(id).toBe('p42')
    expect(payload).toMatchObject({ title: 'Já existia', kind: 'apartment' })
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Alterações salvas.'))
  })

  it('não toca em localStorage em edit', async () => {
    const user = userEvent.setup()
    render(
      <PropertyForm
        profile={profileWithPhone}
        mode="edit"
        propertyId="p42"
        initial={buildInitial()}
      />,
    )

    await user.clear(screen.getByLabelText(/Título/))
    await user.type(screen.getByLabelText(/Título/), 'Título novo')

    expect(window.localStorage.getItem('property-form:draft:uid-1')).toBeNull()
  })
})

describe('PropertyForm — CEP lookup errors', () => {
  it('toast.error quando a rota /api/postal-code falha', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: () => Promise.resolve({ error: 'Falha na consulta do endereço.' }),
        savedAt: Date.now(),
      }),
    )
    render(<PropertyForm profile={profileWithPhone} />)

    await toAddressStep(user)
    await user.type(screen.getByLabelText(/CEP/), '69057070')

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Falha na consulta do endereço.'))
  })
})

describe('PropertyForm — image upload', () => {
  it('sobe os arquivos para o Storage e adiciona ao grid', async () => {
    const user = userEvent.setup()
    render(<PropertyForm profile={profileWithPhone} />)

    const file = new File(['fake'], 'foto.jpg', { type: 'image/jpeg' })
    const input = screen.getAllByRole('textbox', { hidden: true }).concat([])
    // fallback: pega input file diretamente
    const fileInput = screen.getByLabelText('Fotos do imóvel') as HTMLInputElement

    await act(async () => {
      await user.upload(fileInput, file)
    })

    await waitFor(() => {
      expect(upload).toHaveBeenCalledTimes(1)
    })
    const [path, uploadedFile, options] = upload.mock.calls[0]!
    // Storage policies only allow writes under the signed-in user's folder.
    expect(path).toMatch(/^uid-1\/.+-foto\.jpg$/)
    expect(uploadedFile).toBe(file)
    expect(options).toEqual({ contentType: 'image/jpeg' })
    expect(storageFrom).toHaveBeenCalledWith('property-images')
    expect(getPublicUrl).toHaveBeenCalledWith(path)
    await waitFor(() => {
      expect(screen.getByAltText('foto.jpg')).toBeInTheDocument()
    })

    // silencia warning do parametro não usado
    void input
  })

  // user.upload respeita o atributo accept="image/*" e filtra arquivos; pra testar o
  // validador interno, bypassamos com fireEvent.change direto. jsdom não tem
  // `DataTransfer`, então definimos `input.files` direto — `handleFiles` só lê
  // `.length` + `Array.from(files)`, ambos compatíveis com um array.
  function fireFileChange(input: HTMLElement, files: File[]) {
    Object.defineProperty(input, 'files', { configurable: true, value: files })
    fireEvent.change(input)
  }

  it('rejeita arquivo que não é imagem com toast.error', async () => {
    render(<PropertyForm profile={profileWithPhone} />)

    const notAnImage = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' })
    const fileInput = screen.getByLabelText('Fotos do imóvel') as HTMLInputElement

    act(() => {
      fireFileChange(fileInput, [notAnImage])
    })

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(expect.stringContaining('não é uma imagem')),
    )
    expect(upload).not.toHaveBeenCalled()
  })

  it('rejeita arquivo acima de 5 MB com toast.error', async () => {
    render(<PropertyForm profile={profileWithPhone} />)

    const bigFile = new File(['x'], 'big.jpg', { type: 'image/jpeg' })
    Object.defineProperty(bigFile, 'size', { value: 6 * 1024 * 1024 })
    const fileInput = screen.getByLabelText('Fotos do imóvel') as HTMLInputElement

    act(() => {
      fireFileChange(fileInput, [bigFile])
    })

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(expect.stringContaining('máximo 5 MB')),
    )
    expect(upload).not.toHaveBeenCalled()
  })

  it('faz rollback (remove) quando um upload no meio de uma rajada falha', async () => {
    const user = userEvent.setup()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    upload
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: new Error('network fail') })

    render(<PropertyForm profile={profileWithPhone} />)

    const file1 = new File(['a'], 'ok.jpg', { type: 'image/jpeg' })
    const file2 = new File(['b'], 'fail.jpg', { type: 'image/jpeg' })
    const fileInput = screen.getByLabelText('Fotos do imóvel') as HTMLInputElement

    await act(async () => {
      await user.upload(fileInput, [file1, file2])
    })

    await waitFor(() => {
      expect(upload).toHaveBeenCalledTimes(2)
    })
    // o primeiro foi uploaded com sucesso; o segundo falhou; rollback deve apagar o primeiro
    const firstPath = upload.mock.calls[0]![0]
    await waitFor(() => {
      expect(remove).toHaveBeenCalledWith([firstPath])
    })
    expect(toastError).toHaveBeenCalledWith('network fail')
    expect(screen.queryByAltText('ok.jpg')).not.toBeInTheDocument()
    consoleError.mockRestore()
  })

  it('pede login de novo quando não há sessão e não sobe nada', async () => {
    sessionUserId = null
    render(<PropertyForm profile={profileWithPhone} />)

    const file = new File(['a'], 'foto.jpg', { type: 'image/jpeg' })
    const fileInput = screen.getByLabelText('Fotos do imóvel')
    fireFileChange(fileInput, [file])

    expect(await screen.findByText('Sessão expirada — entre novamente.')).toBeInTheDocument()
    expect(upload).not.toHaveBeenCalled()
  })

  it('remove a imagem do Storage e do grid ao clicar em remover', async () => {
    const user = userEvent.setup()
    render(
      <PropertyForm
        profile={profileWithPhone}
        mode="edit"
        propertyId="p42"
        initial={{
          values: {
            ...PROPERTY_FORM_DEFAULTS,
            title: 'Com foto',
          },
          images: [{ path: 'uid-1/a.jpg', src: 'https://fake/a.jpg', alt: 'a.jpg' }],
          postalCodeInput: '',
          postalCodeResult: null,
        }}
      />,
    )

    expect(screen.getByAltText('a.jpg')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remover imagem' }))

    await waitFor(() => expect(screen.queryByAltText('a.jpg')).not.toBeInTheDocument())
    expect(remove).toHaveBeenCalledWith(['uid-1/a.jpg'])
  })
})

describe('PropertyForm — phone sheet', () => {
  // The DS CreateDialog reads the viewport itself, so set a phone width too.
  const desktopWidth = window.innerWidth
  beforeEach(() => {
    window.innerWidth = 390
    routerPush.mockClear()
  })
  afterEach(() => {
    window.innerWidth = desktopWidth
  })

  it('mostra a barra do sheet com ✕, título e → no lugar do rodapé', () => {
    render(<PropertyForm profile={profileWithPhone} />)

    const dialog = screen.getByRole('dialog', { name: 'Novo imóvel' })
    expect(dialog).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeInTheDocument()
  })

  it('✕ volta para a lista de imóveis', async () => {
    const user = userEvent.setup()
    render(<PropertyForm profile={profileWithPhone} />)

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(routerPush).toHaveBeenCalledWith('/painel/imoveis')
  })
})
