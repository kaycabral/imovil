'use client'

import { Button } from '@cbrl/design'
import type { Route } from 'next'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense } from 'react'

/**
 * The public pages' app bar action: only "Entrar", to the login and back to
 * this page (as Oilio and Fluxi). A signed-in visitor goes through the login
 * straight on.
 */
export function AppMenu() {
  // The path is only known at request time: stream it in after prerendering.
  return (
    <Suspense fallback={null}>
      <LoginButton />
    </Suspense>
  )
}

function LoginButton() {
  const pathname = usePathname()
  const login = `/login?next=${encodeURIComponent(pathname)}` as Route
  return (
    <Button asChild size="sm">
      <Link href={login}>Entrar</Link>
    </Button>
  )
}
