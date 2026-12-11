'use client'

import { useSignOut } from '@/hooks/use-sign-out'
import type { Features } from '@/lib/features'
import { getNavItems } from '@/lib/painel-nav'
import {
  AppShell,
  Avatar,
  AvatarFallback,
  AvatarImage,
  DrawerAccountButton,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  initials,
  InstallApp,
  InstallAppMenuItem,
  PullToRefresh,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useCommandShortcut,
  UserMenu,
  type NavSection,
  type SettingsAccount,
} from '@cbrl/design'
import { LogOut, Settings } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useTransition } from 'react'
import { GlobalSearch } from './global-search'
import { NewPropertyHost, useOpenNewProperty } from './new-property-host'
import { openSettings, settingsHash, SettingsModal } from './settings-modal'

/**
 * Chrome of the painel, the Claude-app layout from `@cbrl/design`: on desktop
 * a fixed toolbar on the top left (sidebar toggle with Ctrl/⌘+B, back,
 * forward); collapsed, the sidebar is hidden and peeks over the content when
 * hovering the toggle or the left edge. The account menu sits at the bottom of
 * the sidebar (and as an avatar in the header on mobile) with "Configurações"
 * (Ctrl/⌘+,) and "Sair". Settings open in a modal routed by the URL fragment.
 */
export function AppSidebar(props: {
  features: Features
  account: SettingsAccount
  children: React.ReactNode
}) {
  return (
    <NewPropertyHost>
      <PainelShell {...props} />
    </NewPropertyHost>
  )
}

function PainelShell({
  features,
  account,
  children,
}: {
  features: Features
  account: SettingsAccount
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const signOut = useSignOut()
  const [searchOpen, setSearchOpen] = useCommandShortcut()
  const refresh = useRefresh()
  const openNewProperty = useOpenNewProperty()

  const navItems = getNavItems(features)
  const sections: NavSection[] = [
    {
      label: '',
      items: navItems.map((item) => ({
        href: item.href,
        label: item.label,
        icon: item.icon,
        match: item.href === '/painel' ? 'exact' : 'prefix',
        // Desktop: a "+" at the end of the row, as in the Claude app.
        rowActions:
          item.href === '/painel/imoveis'
            ? {
                label: 'Novo imóvel',
                items: [{ label: 'Novo imóvel', onSelect: openNewProperty }],
              }
            : undefined,
      })),
    },
  ]

  return (
    <AppShell
      sections={sections}
      pathname={pathname}
      navLabel="Painel"
      appName={{ label: 'Imovil', href: '/painel' }}
      search={{ label: 'Procurar', shortcut: 'Ctrl+K', onSelect: () => setSearchOpen(true) }}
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
      // Phones: the account card at the foot of the drawer opens the settings.
      drawerFooter={<DrawerAccount account={account} />}
    >
      {/* Phones: pull the page down to reload it (no polling). */}
      <PullToRefresh onRefresh={refresh}>{children}</PullToRefresh>
      <SettingsModal account={account} onSignOut={() => void signOut()} />
      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} pages={navItems} />
      <InstallApp appName="Imovil" storageKey="imovil:install-app:snoozed-until" />
    </AppShell>
  )
}

/** Re-renders the server page; resolves once the new payload is on screen. */
function useRefresh() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const settle = useRef<(() => void) | null>(null)
  useEffect(() => {
    if (!pending && settle.current) {
      settle.current()
      settle.current = null
    }
  }, [pending])
  return useCallback(
    () =>
      new Promise<void>((resolve) => {
        // Fallback: a refresh that never flips `pending` still ends the spinner.
        const timeout = setTimeout(resolve, 5000)
        settle.current = () => {
          clearTimeout(timeout)
          resolve()
        }
        startTransition(() => router.refresh())
      }),
    [router],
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
      <InstallAppMenuItem />
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => void signOut()}>
        <LogOut aria-hidden />
        Sair
      </DropdownMenuItem>
    </UserMenu>
  )
}

/** Phones: the account card at the foot of the drawer; it opens the settings. */
export function DrawerAccount({ account }: { account: SettingsAccount }) {
  const name = account.name ?? account.email ?? 'Conta'
  return (
    <DrawerAccountButton
      aria-label={`Configurações — ${name}`}
      avatar={
        <Avatar>
          {account.avatarUrl ? <AvatarImage src={account.avatarUrl} alt="" /> : null}
          <AvatarFallback>{initials(account.name, account.email)}</AvatarFallback>
        </Avatar>
      }
      name={name}
      secondary={account.name ? account.email : undefined}
      onOpen={() => openSettings('conta')}
    />
  )
}
