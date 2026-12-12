'use client'

import { loadMyProperties, type MyPropertySummary } from '@/app/actions/properties'
import { propertyStatusLabel } from '@/app/painel/_components/status-badges'
import { type NavItem } from '@/lib/painel-nav'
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
import { useOpenNewProperty } from './new-property-host'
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
  const openNewProperty = useOpenNewProperty()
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
          <CommandItem
            value="Novo imóvel criar anunciar"
            onSelect={() => {
              onOpenChange(false)
              openNewProperty()
            }}
          >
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
                <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                  {p.neighborhood} · {propertyStatusLabel[p.status]}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
      </CommandList>
    </CommandDialog>
  )
}
