'use client'

import { deleteAccount } from '@/app/actions/account'
import { loadBrokerContact, type LoadBrokerContactResult } from '@/app/actions/profile'
import { clearAllDrafts } from '@/app/painel/imoveis/_hooks/property-draft-storage'
import {
  AccountSettings,
  Button,
  openHashSection,
  SettingsDialog,
  SettingsGroup,
  SettingsItem,
  Skeleton,
  ThemeSetting,
  useHashSection,
  type SettingsAccount,
} from '@cbrl/design'
import { CircleUser, Palette } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ProfileRows } from './profile-rows'

/**
 * The settings live in a modal over the painel (`SettingsDialog`), addressed by
 * the URL fragment `#configuracoes/<section>` (`useHashSection`): the user menu
 * and Ctrl/⌘+, set it (`openSettings`), closing clears it, and `/painel/perfil`
 * redirects to `/painel#configuracoes/conta` (next.config). The old
 * `#configuracoes/contato` link lands on "Conta", where the contact now lives.
 * The fragment never reaches the server, so Perfil loads its rows through a
 * server action.
 */
const SETTINGS_HASH = 'configuracoes'

const SECTIONS = [
  {
    key: 'conta',
    label: 'Conta',
    mobileLabel: 'Perfil',
    icon: CircleUser,
    group: 'conta',
    // Phones: the account card on top (with its chevron) opens it.
    homeHidden: true,
    keywords: [
      'perfil',
      'nome',
      'e-mail',
      'email',
      'foto',
      'google',
      'celular',
      'telefone',
      'whatsapp',
      'creci',
      'contato',
      'excluir',
    ],
  },
  {
    key: 'aparencia',
    label: 'Aparência',
    icon: Palette,
    group: 'app',
    keywords: ['geral', 'tema', 'modo', 'claro', 'escuro', 'sistema', 'cores'],
  },
] as const

type SectionKey = (typeof SECTIONS)[number]['key']
/** Retired section, still accepted in the URL and sent to "Conta". */
const LEGACY_CONTACT = 'contato'
const SECTION_KEYS: readonly string[] = [...SECTIONS.map((s) => s.key), LEGACY_CONTACT]

export const settingsHash = (section: SectionKey) => `#${SETTINGS_HASH}/${section}`

/** Opens a settings section from code (the user menu, the shortcut). */
export const openSettings = (section: SectionKey) => openHashSection(SETTINGS_HASH, section)

export function SettingsModal({
  account,
  onSignOut,
}: {
  account: SettingsAccount
  /** Phones: "Sair" at the end of the settings. */
  onSignOut?: () => void
}) {
  const { section: raw, open, close } = useHashSection(SETTINGS_HASH, SECTION_KEYS)
  useEffect(() => {
    if (raw === LEGACY_CONTACT) open('conta')
  }, [raw, open])
  // Ctrl/⌘+, opens the settings (as in the Claude app). It sets the section
  // straight through the hook instead of `location.hash`: after a server
  // action (the contact rows load through one) Next.js may write its stored
  // URL back, and a hash write racing it can end with no `hashchange`, leaving
  // the modal closed.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === ',' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault()
        open('conta')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])
  if (raw === null) return null
  const section = raw === LEGACY_CONTACT ? 'conta' : raw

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
      groupLabels={{ conta: 'Conta' }}
      signOut={onSignOut ? { onSelect: onSignOut } : undefined}
    >
      {section === 'conta' && (
        <AccountSettings
          account={account}
          profileRows={<ContactRows />}
          onDeleteAccount={async () => {
            const result = await deleteAccount().catch(() => ({
              ok: false as const,
              error: 'Não foi possível excluir a conta. Tente novamente.',
            }))
            if (result.ok) {
              clearAllDrafts()
              window.location.assign('/')
            }
            return result
          }}
        />
      )}
      {section === 'aparencia' && (
        <SettingsGroup title="Geral">
          <SettingsItem label="Tema">
            <ThemeSetting />
          </SettingsItem>
        </SettingsGroup>
      )}
    </SettingsDialog>
  )
}

function ContactRows() {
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
      <div className="flex flex-col gap-3 py-3" aria-label="Carregando">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    )
  }
  if (!read.ok) {
    return (
      <div className="grid justify-items-start gap-2 py-3 text-sm">
        <p>{read.error}</p>
        <Button variant="outline" size="sm" onClick={() => void load()}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  return <ProfileRows initialValues={read.data} />
}
