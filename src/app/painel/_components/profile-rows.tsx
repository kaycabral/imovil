'use client'

import { updateBrokerProfile, type BrokerContact } from '@/app/actions/profile'
import { maskBrazilPhone } from '@cbrl/br/phone'
import { Input, SettingsItem, useAutosaveForm } from '@cbrl/design'

/**
 * The person's editable rows in "Perfil" (`AccountSettings profileRows`): the
 * phone (WhatsApp) and CRECI shown on their listings. Larger screens save on
 * blur; phones save from the ✓ on the settings bar (`saveAction`).
 */
export function ProfileRows({ initialValues }: { initialValues: BrokerContact }) {
  const { error, saveAction, formProps } = useAutosaveForm({
    submit: (formData) =>
      updateBrokerProfile({ phone: formData.get('phone'), creci: formData.get('creci') }).catch(
        () => ({ ok: false as const, error: 'Não foi possível salvar. Tente novamente.' }),
      ),
    successMessage: 'Perfil atualizado.',
  })

  return (
    <form {...formProps} className="contents">
      {saveAction}
      <SettingsItem label="Celular" htmlFor="profile-phone">
        <Input
          id="profile-phone"
          name="phone"
          inputMode="tel"
          autoComplete="tel-national"
          required
          placeholder="(92) 99000-0000"
          defaultValue={initialValues.phone}
          onChange={(event) => {
            event.target.value = maskBrazilPhone(event.target.value)
          }}
          className="sm:w-56"
        />
      </SettingsItem>
      <SettingsItem
        label="CRECI"
        htmlFor="profile-creci"
        description={error ? <span className="text-destructive">{error}</span> : undefined}
      >
        <Input
          id="profile-creci"
          name="creci"
          required
          maxLength={20}
          placeholder="CRECI-AM 0000-F"
          defaultValue={initialValues.creci}
          className="sm:w-56"
        />
      </SettingsItem>
    </form>
  )
}
