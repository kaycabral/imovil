import { NextRequest, NextResponse } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  lookup: vi.fn(),
  claims: vi.fn(),
  warn: vi.fn(),
}))

vi.mock('@cbrl/log', () => ({ logger: { warn: mocks.warn } }))
vi.mock('@/db/queries/properties', () => ({ getPropertyVisibility: mocks.lookup }))
vi.mock('@cbrl/supabase/proxy', () => ({
  refreshSession: async (_request: NextRequest, options: { onError?: (e: unknown) => void }) => {
    const response = NextResponse.next()
    response.cookies.set('sb-token', 'rotated')
    const claims: unknown = await mocks.claims()
    if (claims instanceof Error) {
      options.onError?.(claims)
      return { response, claims: null }
    }
    return { response, claims }
  },
}))
vi.mock('@cbrl/supabase', () => ({
  supabasePublicConfig: () => ({ url: 'http://supabase.test', key: 'anon' }),
}))
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({}) }))

const { proxy } = await import('./proxy')

const request = (path: string) => new NextRequest(new URL(path, 'http://imovil.test'))

describe('proxy', () => {
  beforeEach(() => {
    mocks.lookup.mockReset()
    mocks.claims.mockReset().mockResolvedValue(null)
  })

  it('only refreshes the session outside property pages', async () => {
    const response = await proxy(request('/painel'))
    expect(response.status).toBe(200)
    expect(mocks.lookup).not.toHaveBeenCalled()
  })

  it('answers 404 for an unknown slug, keeping rotated cookies', async () => {
    mocks.lookup.mockResolvedValue(null)
    const response = await proxy(request('/imoveis/nao-existe'))
    expect(response.status).toBe(404)
    expect(response.headers.get('x-middleware-rewrite')).toContain('/_not-found')
    expect(response.cookies.get('sb-token')?.value).toBe('rotated')
  })

  it('lets a published property through', async () => {
    mocks.lookup.mockResolvedValue({ status: 'published', ownerId: 'u1' })
    expect((await proxy(request('/imoveis/casa'))).status).toBe(200)
  })

  it('shows a draft only to its owner', async () => {
    mocks.lookup.mockResolvedValue({ status: 'draft', ownerId: 'u1' })
    expect((await proxy(request('/imoveis/casa'))).status).toBe(404)
    mocks.claims.mockResolvedValue({ sub: 'u1' })
    expect((await proxy(request('/imoveis/casa'))).status).toBe(200)
  })
})

describe('proxy — login visit', () => {
  const withCookie = (path: string) =>
    new NextRequest(new URL(path, 'http://imovil.test'), {
      headers: { cookie: 'sb-imovil-auth-token=stale; sb-imovil-auth-token-code-verifier=v' },
    })
  const signedIn = (path: string) => {
    mocks.claims.mockResolvedValue({ sub: 'u1' })
    return withCookie(path)
  }

  beforeEach(() => mocks.claims.mockReset().mockResolvedValue(null))

  it('sends a verified session on to an app next', async () => {
    const response = await proxy(signedIn('/login?next=%2Fpainel%2Fimoveis'))
    expect(response.headers.get('location')).toBe('http://imovil.test/painel/imoveis')
    expect(response.cookies.get('sb-token')?.value).toBe('rotated')
  })

  it('sends "Entrar" from a public page into the painel, not back to the page', async () => {
    const response = await proxy(signedIn('/login?next=%2Fimoveis'))
    expect(response.headers.get('location')).toBe('http://imovil.test/painel')
  })

  it('falls back to the painel when next is off-site', async () => {
    const response = await proxy(signedIn('/login?next=https%3A%2F%2Fevil.test'))
    expect(response.headers.get('location')).toBe('http://imovil.test/painel')
  })

  it('shows the login to a visitor without a session', async () => {
    const response = await proxy(request('/login?next=%2Fpainel'))
    expect(response.headers.get('location')).toBeNull()
  })

  it('shows the login for an auth cookie that does not verify, and clears it', async () => {
    const response = await proxy(withCookie('/login?next=%2Fimoveis'))
    expect(response.headers.get('location')).toBeNull()
    expect(response.status).toBe(200)
    const cleared = response.cookies.get('sb-imovil-auth-token')
    expect(cleared?.value).toBe('')
    expect(response.cookies.get('sb-imovil-auth-token-code-verifier')).toBeUndefined()
  })

  it('keeps the cookie when the refresh itself failed', async () => {
    mocks.claims.mockResolvedValue(new Error('timeout'))
    const response = await proxy(withCookie('/login'))
    expect(response.headers.get('location')).toBeNull()
    expect(response.cookies.get('sb-imovil-auth-token')).toBeUndefined()
    expect(mocks.warn).toHaveBeenCalled()
  })
})
