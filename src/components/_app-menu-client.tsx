'use client'

import { useGoogleSignIn } from '@/hooks/use-google-sign-in'
import { useSignOut } from '@/hooks/use-sign-out'
import { useUser } from '@/hooks/use-user'
import type { Features } from '@/lib/features'
import { getNavItems, isActive } from '@/lib/painel-nav'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  DropdownMenuItem,
  DropdownMenuSeparator,
  GoogleIcon,
  initials,
  Separator,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SocialButton,
  UserMenu,
} from '@cbrl/design'
import type { LucideIcon } from 'lucide-react'
import { LogOut, Menu, Plus, Settings } from 'lucide-react'
import type { Route } from 'next'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

// The settings modal lives in the painel (theme included, under "Aparência").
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

export function AppMenuClient({ features, primaryCta = DEFAULT_CTA }: Props) {
  return (
    <>
      <DesktopCluster features={features} primaryCta={primaryCta} />
      <MobileCluster features={features} primaryCta={primaryCta} />
    </>
  )
}

/** Public header on md+: the main CTA and the account (Claude's top-right cluster). */
function DesktopCluster({ features, primaryCta }: { features: Features; primaryCta: PrimaryCta }) {
  return (
    <div className="hidden items-center gap-2 md:flex">
      <Button asChild>
        <Link href={primaryCta.href}>{primaryCta.label}</Link>
      </Button>
      <AuthCluster features={features} />
    </div>
  )
}

function AuthCluster({ features }: { features: Features }) {
  const { user, loading } = useUser()
  const { signIn, loading: signingIn } = useGoogleSignIn()
  const signOut = useSignOut()

  if (loading) return null
  if (!user) {
    return (
      <Button variant="ghost" onClick={() => void signIn()} disabled={signingIn}>
        {signingIn ? 'Conectando…' : 'Entrar'}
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

function MobileCluster({ features, primaryCta }: { features: Features; primaryCta: PrimaryCta }) {
  const pathname = usePathname()
  const { user } = useUser()
  const { signIn, loading: signingIn } = useGoogleSignIn()
  const signOut = useSignOut()
  const [open, setOpen] = useState(false)
  const navItems = user ? getNavItems(features) : []
  const CtaIcon = primaryCta.icon

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Abrir menu" className="md:hidden">
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex flex-col gap-0">
        <SheetHeader>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Navegação e ações da conta.</SheetDescription>
          {user ? (
            <div className="flex items-center gap-3">
              <Avatar size="lg">
                {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.name ?? ''} />}
                <AvatarFallback>{initials(user.name, user.email)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                {user.name && <p className="text-ui truncate font-medium">{user.name}</p>}
                {user.email && (
                  <p className="text-muted-foreground truncate text-xs">{user.email}</p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-ui font-medium">Menu</p>
          )}
        </SheetHeader>
        <Separator />

        <nav aria-label="Menu" className="flex-1 overflow-y-auto p-3">
          <ul className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = isActive(pathname, item.href)
              return (
                <li key={item.href}>
                  <SheetClose asChild>
                    <Button
                      asChild
                      variant={active ? 'secondary' : 'ghost'}
                      className="w-full justify-start"
                    >
                      <Link href={item.href} aria-current={active ? 'page' : undefined}>
                        <Icon aria-hidden />
                        {item.label}
                      </Link>
                    </Button>
                  </SheetClose>
                </li>
              )
            })}
            {user && (
              <li>
                <SheetClose asChild>
                  <Button asChild variant="ghost" className="w-full justify-start">
                    <Link href={SETTINGS_HREF}>
                      <Settings aria-hidden />
                      Configurações
                    </Link>
                  </Button>
                </SheetClose>
              </li>
            )}
          </ul>
        </nav>

        <Separator />
        <div className="flex flex-col gap-2 p-4">
          {user ? (
            <>
              <SheetClose asChild>
                <Button asChild className="w-full">
                  <Link href={primaryCta.href}>
                    {CtaIcon && <CtaIcon aria-hidden />}
                    {primaryCta.label}
                  </Link>
                </Button>
              </SheetClose>
              <Button
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setOpen(false)
                  void signOut()
                }}
              >
                <LogOut aria-hidden />
                Sair
              </Button>
            </>
          ) : (
            <SocialButton
              icon={<GoogleIcon />}
              onClick={() => {
                setOpen(false)
                void signIn()
              }}
              disabled={signingIn}
            >
              {signingIn ? 'Conectando…' : 'Continuar com Google'}
            </SocialButton>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
