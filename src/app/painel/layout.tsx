import { Footer } from '@/components/footer'
import { getServerUser } from '@/lib/auth/server'
import { getFeatures } from '@/lib/features'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { AppSidebar } from './_components/app-sidebar'

export const metadata: Metadata = {
  title: 'Painel do corretor — Imovil',
}

// The session check, the chrome (it shows who is signed in) and every panel
// page (all per user) stream in behind Suspense.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <SignedIn>{children}</SignedIn>
    </Suspense>
  )
}

async function SignedIn({ children }: { children: React.ReactNode }) {
  // Everything below is per request (session): say so before the backend reads.
  await connection()
  const user = await getServerUser()
  if (!user) {
    const next = (await headers()).get('x-pathname') ?? '/painel'
    redirect(`/imoveis?login=1&next=${encodeURIComponent(next)}`)
  }
  const account = { name: user.name, email: user.email, avatarUrl: user.avatarUrl }
  return (
    <AppSidebar features={getFeatures()} account={account}>
      <div className="flex min-h-full flex-col">
        <div className="flex-1">{children}</div>
        <Footer />
      </div>
    </AppSidebar>
  )
}
