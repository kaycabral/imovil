'use client'

import { BrandLink } from '@/components/brand-link'
import { useSignOut } from '@/hooks/use-sign-out'
import type { Features } from '@/lib/features'
import { getNavItems } from '@/lib/painel-nav'
import {
  AppShell,
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  initials,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  UserMenu,
  useSidebar,
  type NavSection,
  type SettingsAccount,
} from '@cbrl/design'
import { ChevronsUpDown, LogOut, Plus, Settings } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { settingsHash, SettingsModal } from './settings-modal'

/**
 * Chrome of the painel, the Claude-app layout from `@cbrl/design`: on desktop
 * a fixed toolbar on the top left (sidebar toggle with Ctrl/⌘+B, back,
 * forward); collapsed, the sidebar is hidden and peeks over the content when
 * hovering the toggle or the left edge. The account menu sits at the bottom of
 * the sidebar (and as an avatar in the header on mobile) with "Configurações"
 * (Ctrl/⌘+,) and "Sair". Settings open in a modal routed by the URL fragment.
 */
export function AppSidebar({
  features,
  account,
  children,
}: {
  features: Features
  account: SettingsAccount
  children: React.ReactNode
}) {
  const pathname = usePathname()
  useSettingsShortcut()

  const sections: NavSection[] = [
    {
      label: '',
      items: getNavItems(features).map((item) => ({
        href: item.href,
        label: item.label,
        icon: item.icon,
        match: item.href === '/painel' ? 'exact' : 'prefix',
      })),
    },
  ]

  return (
    <AppShell
      brand={
        <BrandLink className="text-base font-bold tracking-tight">
          Imovil
          <span className="text-muted-foreground ml-1.5 text-xs font-medium">/ painel</span>
        </BrandLink>
      }
      sections={sections}
      pathname={pathname}
      navLabel="Painel"
      renderNavLink={(item, { onNavigate, children: content }) => (
        <Link href={{ pathname: item.href }} onClick={onNavigate}>
          {content}
        </Link>
      )}
      footer={
        <SidebarMenu>
          <SidebarMenuItem>
            <AccountMenu account={account} wide />
          </SidebarMenuItem>
        </SidebarMenu>
      }
      account={<AccountMenu account={account} />}
      // Nothing in the header: on desktop the app bar goes away (offcanvas).
      sidebarAction={<PublishAction />}
    >
      {children}
      <SettingsModal account={account} />
    </AppShell>
  )
}

/** The primary action under the brand, like the Claude app's "new chat". */
function PublishAction() {
  const { setOpenMobile } = useSidebar()
  return (
    <Button asChild className="w-full justify-start">
      <Link href="/painel/imoveis/novo" onClick={() => setOpenMobile(false)}>
        <Plus aria-hidden />
        Publicar imóvel
      </Link>
    </Button>
  )
}

function AccountMenu({ account, wide = false }: { account: SettingsAccount; wide?: boolean }) {
  const signOut = useSignOut()
  return (
    <UserMenu
      name={account.name}
      secondary={account.email}
      avatarUrl={account.avatarUrl}
      triggerLabel="Abrir menu da conta"
      align={wide ? 'start' : 'end'}
      trigger={
        wide ? (
          <SidebarMenuButton size="lg" aria-label="Abrir menu da conta">
            <Avatar>
              {account.avatarUrl ? (
                <AvatarImage src={account.avatarUrl} alt={account.name ?? ''} />
              ) : null}
              <AvatarFallback>{initials(account.name, account.email)}</AvatarFallback>
            </Avatar>
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate text-sm font-medium">{account.name ?? account.email}</span>
              {account.name && account.email ? (
                <span className="text-muted-foreground truncate text-xs">{account.email}</span>
              ) : null}
            </span>
            <ChevronsUpDown aria-hidden className="ml-auto size-4" />
          </SidebarMenuButton>
        ) : undefined
      }
    >
      <DropdownMenuItem asChild>
        <a href={settingsHash('conta')} aria-keyshortcuts="Control+Comma">
          <Settings aria-hidden />
          Configurações
          <DropdownMenuShortcut aria-hidden>Ctrl+,</DropdownMenuShortcut>
        </a>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => void signOut()}>
        <LogOut aria-hidden />
        Sair
      </DropdownMenuItem>
    </UserMenu>
  )
}

/** Ctrl/⌘+, opens the settings (as in the Claude app). */
function useSettingsShortcut() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === ',' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault()
        window.location.hash = settingsHash('conta')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
