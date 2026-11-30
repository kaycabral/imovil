'use server'

import { getServerUser } from '@/lib/auth/server'
import { getProfile, updateProfileContact } from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

export type UpdateBrokerProfileResult = { ok: true } | { ok: false; error: string }

/**
 * Saves the broker contact (phone + CRECI) shown on listings. Runs on the
 * server for the signed-in user only — the browser never writes the database.
 */
const PHONE_ERROR = 'Informe um celular válido com DDD.'

const brokerProfileSchema = z.object({
  phone: z
    .string(PHONE_ERROR)
    .trim()
    .max(32, PHONE_ERROR)
    .refine((v) => /^\d{10,11}$/.test(v.replace(/\D/g, '')), PHONE_ERROR),
  creci: z
    .string('Informe seu CRECI.')
    .trim()
    .min(1, 'Informe seu CRECI.')
    .max(20, 'CRECI deve ter no máximo 20 caracteres.'),
})

export async function updateBrokerProfile(input: unknown): Promise<UpdateBrokerProfileResult> {
  const user = await getServerUser()
  if (!user) return { ok: false, error: 'Sessão expirada — entre novamente.' }

  const parsed = brokerProfileSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { phone, creci } = parsed.data

  const saved = await updateProfileContact(user.id, { phone, creci })
  if (!saved) return { ok: false, error: 'Perfil não encontrado — entre novamente.' }

  revalidatePath('/painel')
  return { ok: true }
}

export type BrokerContact = { phone: string; creci: string }
export type LoadBrokerContactResult =
  { ok: true; data: BrokerContact } | { ok: false; error: string }

/**
 * Reads the signed-in broker's contact for the settings modal (the URL
 * fragment that opens it never reaches the server).
 */
export async function loadBrokerContact(): Promise<LoadBrokerContactResult> {
  const user = await getServerUser()
  if (!user) return { ok: false, error: 'Sessão expirada — entre novamente.' }
  const profile = await getProfile(user.id, user.id)
  return { ok: true, data: { phone: profile?.phone ?? '', creci: profile?.creci ?? '' } }
}
