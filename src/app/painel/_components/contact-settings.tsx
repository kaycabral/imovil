'use client'

import { updateBrokerProfile, type BrokerContact } from '@/app/actions/profile'
import { maskBrazilPhone, normalizeBrazilPhone } from '@cbrl/br/phone'
import { Button, Input, Label, SettingsGroup } from '@cbrl/design'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

/**
 * The "Contato" settings section: the phone (WhatsApp) and CRECI shown on the
 * broker's listings. Name and photo come from the account (see "Conta").
 */
export function ContactSettings({ initialValues }: { initialValues: BrokerContact }) {
  const [phone, setPhone] = useState(initialValues.phone)
  const [creci, setCreci] = useState(initialValues.creci)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (normalizeBrazilPhone(phone) === null) {
      setError('Informe um celular válido com DDD.')
      return
    }
    const creciTrimmed = creci.trim()
    if (creciTrimmed.length === 0) {
      setError('Informe seu CRECI.')
      return
    }

    setError(null)
    setSaving(true)
    try {
      const result = await updateBrokerProfile({ phone, creci: creciTrimmed })
      if (!result.ok) {
        setError(result.error)
        return
      }
      toast.success('Contato atualizado.')
    } catch {
      setError('Não foi possível salvar. Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsGroup title="Contato para anúncios">
      <div className="flex flex-col gap-4 py-2">
        <p className="text-muted-foreground text-sm">
          Esse é o telefone que os clientes interessados usam pra falar com você pelo WhatsApp,
          junto com o CRECI que aparece no anúncio.
        </p>

        <div className="flex flex-col gap-2">
          <Label htmlFor="contact-phone">Celular</Label>
          <Input
            id="contact-phone"
            inputMode="tel"
            placeholder="(92) 99000-0000"
            value={phone}
            onChange={(e) => setPhone(maskBrazilPhone(e.target.value))}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="contact-creci">CRECI</Label>
          <Input
            id="contact-creci"
            placeholder="CRECI-AM 0000-F"
            value={creci}
            onChange={(e) => setCreci(e.target.value)}
          />
        </div>

        {error && <p className="text-destructive text-sm">{error}</p>}

        <div className="flex justify-end">
          <Button type="button" onClick={() => void handleSave()} disabled={saving}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            Salvar
          </Button>
        </div>
      </div>
    </SettingsGroup>
  )
}
