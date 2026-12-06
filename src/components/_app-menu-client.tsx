'use client'

import { useSignOut } from '@/hooks/use-sign-out'
import { useUser } from '@/hooks/use-user'
import type { Features } from '@/lib/features'
import { getNavItems } from '@/lib/painel-nav'
import { Button, DropdownMenuItem, DropdownMenuSeparator, UserMenu } from '@cbrl/design'
import type { LucideIcon } from 'lucide-react'
import { LogOut, Plus, Settings } from 'lucide-react'
import type { Route } from 'next'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const SETTINGS_HREF = '/painel#configuracoes/conta' as Route

type PrimaryCta = {
  label: string
  href: Route
  icon?: LucideIcon
}

type Props = {
  features: Features
  primaryCta?: PrimaryCta
}

const DEFAULT_CTA: PrimaryCta = {
  label: 'Criar imóvel',
  href: '/painel/imoveis/novo',
  icon: Plus,
}

/**
 * Public header cluster, the same at every width (Claude's top-right cluster):
 * the main CTA and the account menu, or "Entrar" to the login when signed out.
 */
export function AppMenuClient({ features, primaryCta = DEFAULT_CTA }: Props) {
  const CtaIcon = primaryCta.icon
  return (
    <div className="flex items-center gap-2">
      <Button asChild className="hidden md:inline-flex">
        <Link href={primaryCta.href}>{primaryCta.label}</Link>
      </Button>
      <Button asChild size="icon" variant="ghost" className="md:hidden">
        <Link href={primaryCta.href} aria-label={primaryCta.label}>
          {CtaIcon ? <CtaIcon aria-hidden /> : null}
        </Link>
      </Button>
      <AccountCluster features={features} />
    </div>
  )
}

function AccountCluster({ features }: { features: Features }) {
  const pathname = usePathname()
  const { user, loading } = useUser()
  const signOut = useSignOut()

  if (loading) return null
  if (!user) {
    const login = `/login?next=${encodeURIComponent(pathname)}` as Route
    return (
      <Button asChild variant="ghost">
        <Link href={login}>Entrar</Link>
      </Button>
    )
  }

  return (
    <UserMenu
      name={user.name}
      secondary={user.email}
      avatarUrl={user.avatarUrl}
      triggerLabel="Abrir menu da conta"
      align="end"
    >
      {getNavItems(features).map((item) => {
        const Icon = item.icon
        return (
          <DropdownMenuItem key={item.href} asChild>
            <Link href={item.href}>
              <Icon aria-hidden />
              {item.label}
            </Link>
          </DropdownMenuItem>
        )
      })}
      <DropdownMenuItem asChild>
        <Link href={SETTINGS_HREF}>
          <Settings aria-hidden />
          Configurações
        </Link>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => void signOut()}>
        <LogOut aria-hidden />
        Sair
      </DropdownMenuItem>
    </UserMenu>
  )
}
