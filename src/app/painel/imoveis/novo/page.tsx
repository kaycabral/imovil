import { getServerUser } from '@/lib/auth/server'
import { getProfile } from '@/lib/db'
import type { Metadata } from 'next'
import { connection } from 'next/server'
import { PropertiesScreen } from '../_components/properties-screen'
import { PropertyForm, type PropertyFormProfile } from '../_components/property-form'

export const metadata: Metadata = {
  title: 'Novo imóvel — Imovil',
}

export default async function NewPropertyPage() {
  // Per-request page (session read looks at the clock), like the list behind it.
  await connection()
  const user = await getServerUser()
  const stored = user ? await getProfile(user.id, user.id) : null
  const profile: PropertyFormProfile = {
    id: user?.id ?? '',
    phone: stored?.phone ?? null,
    creci: stored?.creci ?? null,
  }

  return (
    <PropertiesScreen>
      <PropertyForm profile={profile} />
    </PropertiesScreen>
  )
}
