// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { imovilDb } from './db'

const LOCAL_URL = 'postgresql://imovil_app:imovil_app@127.0.0.1:54322/postgres'

describe('imovilDb', () => {
  afterEach(async () => {
    await imovilDb.close()
    vi.unstubAllEnvs()
  })

  it('reuses one client until the pool is closed', async () => {
    vi.stubEnv('IMOVIL_DATABASE_URL', LOCAL_URL)
    const first = imovilDb.db()
    expect(imovilDb.db()).toBe(first)
    await imovilDb.close()
    expect(imovilDb.db()).not.toBe(first)
  })

  it('opens a pool for a Supabase pooler url carrying sslmode', () => {
    vi.stubEnv(
      'IMOVIL_DATABASE_URL',
      'postgresql://u:p@aws-0-sa-east-1.pooler.supabase.com:6543/postgres?sslmode=require',
    )
    expect(() => imovilDb.db()).not.toThrow()
  })

  it('fails fast when IMOVIL_DATABASE_URL is unset', () => {
    vi.stubEnv('IMOVIL_DATABASE_URL', '')
    expect(() => imovilDb.db()).toThrow(/IMOVIL_DATABASE_URL/)
  })
})
