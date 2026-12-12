'use client'

import { loadPropertyFormProfile } from '@/app/actions/profile'
import {
  PropertyForm,
  type PropertyFormProfile,
} from '@/app/painel/imoveis/_components/property-form'
import { NEW_PROPERTY_HREF } from '@/lib/painel-nav'
import Link from 'next/link'
import type * as React from 'react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { toast } from 'sonner'

const NewPropertyContext = createContext<() => void>(() => undefined)

/** Opens the new-property dialog over the current page (search, sidebar "+"). */
export function useOpenNewProperty(): () => void {
  return useContext(NewPropertyContext)
}

/**
 * Hosts the new-property dialog for the shortcuts, so they open it in place
 * instead of navigating to `/painel/imoveis/novo` first (as Oilio's shell).
 */
export function NewPropertyHost({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<PropertyFormProfile | null>(null)
  const [key, setKey] = useState(0)

  const open = useCallback(() => {
    void loadPropertyFormProfile()
      .catch(() => ({ ok: false as const, error: 'Não foi possível abrir o formulário.' }))
      .then((result) => {
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        setKey((k) => k + 1)
        setProfile(result.data)
      })
  }, [])

  return (
    <NewPropertyContext.Provider value={open}>
      {children}
      {profile ? (
        <PropertyForm key={key} profile={profile} onClose={() => setProfile(null)} />
      ) : null}
    </NewPropertyContext.Provider>
  )
}

/**
 * A "Novo imóvel" link that opens the dialog over the current page; the
 * `href` stays for a new tab or a page outside the host.
 */
export function NewPropertyLink({
  children,
  ...props
}: Omit<React.ComponentProps<typeof Link>, 'href' | 'onClick'>) {
  const open = useOpenNewProperty()
  return (
    <Link
      href={NEW_PROPERTY_HREF}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
        event.preventDefault()
        open()
      }}
      {...props}
    >
      {children}
    </Link>
  )
}
