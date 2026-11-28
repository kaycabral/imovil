import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

afterEach(() => vi.unstubAllEnvs())

describe('_test/nominatim stub', () => {
  it('404 sem ENABLE_TEST_AUTH', async () => {
    vi.stubEnv('ENABLE_TEST_AUTH', '')
    expect((await GET()).status).toBe(404)
  })

  it('404 em produção na Vercel mesmo com ENABLE_TEST_AUTH', async () => {
    vi.stubEnv('ENABLE_TEST_AUTH', 'true')
    vi.stubEnv('VERCEL_ENV', 'production')
    expect((await GET()).status).toBe(404)
  })

  it('responde coordenadas com ENABLE_TEST_AUTH fora de produção', async () => {
    vi.stubEnv('ENABLE_TEST_AUTH', 'true')
    vi.stubEnv('VERCEL_ENV', 'preview')
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([{ lat: '-3.10', lon: '-60.02' }])
  })
})
