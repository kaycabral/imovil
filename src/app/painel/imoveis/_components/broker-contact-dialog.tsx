'use client'

import { maskBrazilPhone, normalizeBrazilPhone } from '@cbrl/br/phone'
import { CreateDialog, Field, FieldError, FieldLabel, Input } from '@cbrl/design'
import { useEffect, useState } from 'react'

export function BrokerContactDialog({
  open,
  onOpenChange,
  initialCreci,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (next: boolean) => void
  initialCreci: string
  onSubmit: (phone: string, creci: string) => Promise<void>
}) {
  const [phoneValue, setPhoneValue] = useState('')
  const [creciValue, setCreciValue] = useState(initialCreci)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setPhoneValue('')
      setCreciValue(initialCreci)
      setError(null)
    }
  }, [open, initialCreci])

  async function handleConfirm() {
    if (normalizeBrazilPhone(phoneValue) === null) {
      setError('Informe um celular válido com DDD.')
      return
    }
    const creci = creciValue.trim()
    if (creci.length === 0) {
      setError('Informe seu CRECI.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      await onSubmit(phoneValue.trim(), creci)
    } catch {
      setError('Não foi possível salvar. Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Quase lá — precisamos do seu contato"
      description="Esse é o número que os clientes interessados vão usar pra falar com você pelo WhatsApp. Pedimos uma vez só — nos próximos imóveis, já fica salvo."
      submitLabel="Salvar e publicar"
      pending={saving}
      onSubmit={() => void handleConfirm()}
    >
      <Field>
        <FieldLabel htmlFor="broker-phone">Celular</FieldLabel>
        <Input
          id="broker-phone"
          inputMode="tel"
          placeholder="(92) 99000-0000"
          value={phoneValue}
          onChange={(e) => setPhoneValue(maskBrazilPhone(e.target.value))}
          autoFocus
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="broker-creci">CRECI</FieldLabel>
        <Input
          id="broker-creci"
          placeholder="CRECI-AM 0000-F"
          value={creciValue}
          onChange={(e) => setCreciValue(e.target.value)}
        />
      </Field>
      {error && <FieldError>{error}</FieldError>}
    </CreateDialog>
  )
}
