'use client'

import { loadBrokerContact, type LoadBrokerContactResult } from '@/app/actions/profile'
import {
  AccountSettings,
  Button,
  SettingsDialog,
  SettingsGroup,
  SettingsItem,
  Skeleton,
  ThemeSetting,
  useHashSection,
  type SettingsAccount,
} from '@cbrl/design'
import { CircleUser, Palette, Phone } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ContactSettings } from './contact-settings'

/**
 * The settings live in a modal over the painel (`SettingsDialog`), addressed by
 * the URL fragment `#configuracoes/<section>` (`useHashSection`): the user menu
 * and Ctrl/⌘+, set it, closing clears it, and `/painel/perfil` redirects to
 * `/painel#configuracoes/contato` (next.config). The fragment never reaches the server, so
 * the contact section loads its data through a server action.
 */
const SETTINGS_HASH = 'configuracoes'

const SECTIONS = [
  {
    key: 'conta',
    label: 'Conta',
    mobileLabel: 'Perfil',
    icon: CircleUser,
    group: 'conta',
    keywords: ['perfil', 'nome', 'e-mail', 'email', 'foto', 'google'],
  },
  {
    key: 'aparencia',
    label: 'Aparência',
    icon: Palette,
    group: 'app',
    keywords: ['geral', 'tema', 'modo', 'claro', 'escuro', 'sistema', 'cores'],
  },
  {
    key: 'contato',
    label: 'Contato',
    icon: Phone,
    group: 'imovil',
    keywords: ['celular', 'telefone', 'whatsapp', 'creci', 'anúncio', 'corretor'],
    description: 'Telefone e CRECI que aparecem nos seus anúncios.',
  },
] as const

type SectionKey = (typeof SECTIONS)[number]['key']
const SECTION_KEYS: readonly SectionKey[] = SECTIONS.map((s) => s.key)

export const settingsHash = (section: SectionKey) => `#${SETTINGS_HASH}/${section}`

export function SettingsModal({
  account,
  onSignOut,
}: {
  account: SettingsAccount
  /** Phones: "Sair" at the end of the settings. */
  onSignOut?: () => void
}) {
  const { section, open, close } = useHashSection(SETTINGS_HASH, SECTION_KEYS)
  if (section === null) return null

  return (
    <SettingsDialog
      open
      // The dialog is only rendered open, so any change of it is a close.
      onOpenChange={close}
      sections={SECTIONS}
      value={section}
      onValueChange={open}
      account={{
        name: account.name,
        secondary: account.email,
        avatarUrl: account.avatarUrl,
        section: 'conta',
      }}
      appearance="aparencia"
      // Phones: the app's own sections sit under "App", as in the Claude app.
      groupLabels={{ conta: 'Conta', imovil: 'App' }}
      signOut={onSignOut ? { onSelect: onSignOut } : undefined}
    >
      {section === 'conta' && <AccountSettings account={account} />}
      {section === 'aparencia' && (
        <SettingsGroup title="Geral">
          <SettingsItem label="Tema">
            <ThemeSetting />
          </SettingsItem>
        </SettingsGroup>
      )}
      {section === 'contato' && <ContactSection />}
    </SettingsDialog>
  )
}

function ContactSection() {
  const [read, setRead] = useState<LoadBrokerContactResult | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const id = ++requestId.current
    setRead(null)
    const result = await loadBrokerContact().catch(() => ({
      ok: false as const,
      error: 'Não foi possível carregar o contato.',
    }))
    if (id === requestId.current) setRead(result)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (read === null) {
    return (
      <div className="flex flex-col gap-4" aria-label="Carregando">
        <Skeleton className="h-4 w-full max-w-md" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }
  if (!read.ok) {
    return (
      <div className="grid justify-items-start gap-2 text-sm">
        <p>{read.error}</p>
        <Button variant="outline" size="sm" onClick={() => void load()}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  return <ContactSettings initialValues={read.data} />
}
