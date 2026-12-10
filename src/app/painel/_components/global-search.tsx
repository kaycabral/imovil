'use client'

import { loadMyProperties, type MyPropertySummary } from '@/app/actions/properties'
import { propertyStatusLabel } from '@/app/painel/_components/status-badges'
import { NEW_PROPERTY_HREF, type NavItem } from '@/lib/painel-nav'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@cbrl/design'
import { Home, Plus, Settings } from 'lucide-react'
import type { Route } from 'next'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { openSettings } from './settings-modal'

/**
 * ⌘K / Ctrl+K search (the sidebar "Procurar" opens it too): quick actions, the
 * painel pages and the broker's own properties, loaded on every open so a
 * property created a moment ago shows up. Picking a property opens its editor.
 */
export function GlobalSearch({
  open,
  onOpenChange,
  pages,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  pages: readonly NavItem[]
}) {
  const router = useRouter()
  const [properties, setProperties] = useState<MyPropertySummary[] | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    loadMyProperties()
      .then((loaded) => {
        if (!cancelled) setProperties(loaded)
      })
      .catch(() => {
        if (!cancelled) setProperties([])
      })
    return () => {
      cancelled = true
    }
  }, [open])

  function go<T extends string>(href: Route<T>) {
    onOpenChange(false)
    router.push(href)
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Procurar"
      description="Imóveis, páginas e ações"
    >
      <CommandInput placeholder="Procurar imóvel, bairro ou página…" />
      <CommandList>
        <CommandEmpty>{properties === null ? 'Carregando…' : 'Nada encontrado.'}</CommandEmpty>
        <CommandGroup heading="Ações">
          <CommandItem value="Novo imóvel criar anunciar" onSelect={() => go(NEW_PROPERTY_HREF)}>
            <Plus aria-hidden />
            Novo imóvel
          </CommandItem>
          <CommandItem
            value="Configurações perfil conta tema"
            onSelect={() => {
              onOpenChange(false)
              openSettings('conta')
            }}
          >
            <Settings aria-hidden />
            Configurações
            <CommandShortcut>Ctrl+,</CommandShortcut>
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Páginas">
          {pages.map(({ href, label, icon: Icon }) => (
            <CommandItem key={href} value={`página ${label}`} onSelect={() => go(href)}>
              <Icon aria-hidden />
              {label}
            </CommandItem>
          ))}
        </CommandGroup>
        {properties && properties.length > 0 ? (
          <CommandGroup heading="Imóveis">
            {properties.map((p) => (
              <CommandItem
                key={p.id}
                value={`${p.title} ${p.neighborhood} ${p.id}`}
                onSelect={() => go(`/painel/imoveis/${p.id}/editar`)}
              >
                <Home aria-hidden />
                <span className="truncate">{p.title}</span>
                <CommandShortcut>
                  {p.neighborhood} · {propertyStatusLabel[p.status]}
                </CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
      </CommandList>
    </CommandDialog>
  )
}
