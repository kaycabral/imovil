'use client'

import { updateBrokerProfile } from '@/app/actions/profile'
import { createProperty, updateProperty } from '@/app/actions/properties'
import { maskPostalCode, type PostalCodeAddress } from '@cbrl/br/postal-code'
import {
  Banner,
  BannerDescription,
  BannerTitle,
  CreateDialog,
  FieldLegend,
  FieldSet,
  Input,
  Skeleton,
} from '@cbrl/design'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@cbrl/design/form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { useForm, useWatch, type FieldErrors } from 'react-hook-form'
import { toast } from 'sonner'
import {
  PROPERTY_FORM_DEFAULTS,
  propertyFormSchema,
  type PropertyFormInitial,
  type PropertyFormMode,
  type PropertyFormProfile,
  type PropertyFormValues,
} from '../_data/property-form-schema'
import { buildPropertyPayload, parseDescription } from '../_data/property-payload'
import { useCepLookup } from '../_hooks/use-cep-lookup'
import { usePropertyDraft } from '../_hooks/use-property-draft'
import { usePropertyImages } from '../_hooks/use-property-images'
import { BrokerContactDialog } from './broker-contact-dialog'
import { MoneyField, NumberField, SwitchField } from './property-form-fields'
import { PropertyAdFields, PropertyImagesField } from './property-form-sections'

export type { PropertyFormInitial, PropertyFormMode, PropertyFormProfile }

const LIST_HREF = '/painel/imoveis'

/**
 * The form's parts. Creating walks them as the steps of the DS `CreateDialog`
 * (each step validates its own fields before "Continuar"); editing shows them
 * all at once, one `FieldSet` each, since every part is already filled.
 */
const PARTS = [
  { label: 'Anúncio', fields: ['deal', 'kind', 'title', 'subtitle', 'descriptionText'] },
  {
    label: 'Endereço',
    fields: ['postalCode', 'neighborhood', 'state', 'city', 'transitLabel', 'transitDistanceMin'],
  },
  {
    label: 'Valores',
    fields: [
      'price',
      'condo',
      'iptu',
      'area',
      'rooms',
      'suites',
      'parking',
      'floor',
      'builtYear',
      'petFriendly',
      'furnished',
    ],
  },
  { label: 'Fotos', fields: [] },
] as const satisfies readonly { label: string; fields: readonly (keyof PropertyFormValues)[] }[]

const PHOTOS_PART = PARTS.length - 1

/**
 * Creating and editing a property, in the DS `CreateDialog` over "Meus
 * imóveis" (the routes `/painel/imoveis/novo` and `/painel/imoveis/[id]/editar`
 * render the list behind it). Closing goes back to the list — or, opened over
 * the current page by a shortcut (`onClose`), stays there; closing with
 * something typed asks first, and discarding a new property drops its local
 * draft and its uploaded photos.
 */
export function PropertyForm({
  profile,
  mode = 'create',
  propertyId,
  initial,
  onClose,
}: {
  profile: PropertyFormProfile
  mode?: PropertyFormMode
  propertyId?: string
  initial?: PropertyFormInitial
  /** Opened over the current page: called on close instead of going to the list. */
  onClose?: () => void
}) {
  const router = useRouter()
  const isEdit = mode === 'edit'
  const [open, setOpen] = useState(true)
  const [part, setPart] = useState(0)
  const {
    images,
    setImages,
    imageError,
    setImageError,
    uploading,
    handleFiles,
    removeImage,
    clearImages,
  } = usePropertyImages({ initialImages: initial?.images })
  const [postalCodeInput, setPostalCodeInput] = useState(() => initial?.postalCodeInput ?? '')
  const [postalCodeResult, setPostalCodeResult] = useState<PostalCodeAddress | null>(
    () => initial?.postalCodeResult ?? null,
  )
  const [phone, setPhone] = useState<string | null>(profile.phone)
  const [creci, setCreci] = useState<string | null>(profile.creci)
  const [phoneDialogOpen, setPhoneDialogOpen] = useState(false)
  const pendingValues = useRef<PropertyFormValues | null>(null)

  const form = useForm<PropertyFormValues>({
    resolver: zodResolver(propertyFormSchema),
    defaultValues: initial?.values ?? PROPERTY_FORM_DEFAULTS,
  })

  const { draftHydrated, draftRestored, clearDraft } = usePropertyDraft({
    uid: profile.id,
    isEdit,
    initial,
    form,
    images,
    setImages,
    postalCodeInput,
    setPostalCodeInput,
    postalCodeResult,
    setPostalCodeResult,
  })

  const postalCodeDigits = postalCodeInput.replace(/\D/g, '')

  const { lookingUpPostalCode } = useCepLookup({
    postalCodeDigits,
    draftHydrated,
    draftRestored,
    form,
    setPostalCodeResult,
  })

  const deal = useWatch({ control: form.control, name: 'deal' })
  // A restored draft counts as typed (it is reset with the empty defaults kept).
  const dirty =
    form.formState.isDirty ||
    (isEdit ? images !== initial?.images : images.length > 0 || postalCodeInput !== '')

  function close() {
    setOpen(false)
    if (onClose) onClose()
    else router.push(LIST_HREF)
  }

  function discard() {
    if (!isEdit) {
      // Empty every piece the draft is saved from, so the autosave drops it too.
      form.reset(PROPERTY_FORM_DEFAULTS)
      setPostalCodeInput('')
      setPostalCodeResult(null)
      clearImages()
      clearDraft()
    }
    close()
  }

  // Creating: "Continuar" validates the fields of the step on screen; going
  // back (Voltar, ←, a done step) never does.
  function goToPart(next: number) {
    if (next <= part) {
      setPart(next)
      return
    }
    void form.trigger([...(PARTS[part]?.fields ?? [])]).then((valid) => {
      if (valid) setPart(next)
    })
  }

  async function submitProperty(formValues: PropertyFormValues) {
    const description = parseDescription(formValues.descriptionText)
    const payload = buildPropertyPayload(formValues, images, description)
    const result =
      isEdit && propertyId
        ? await updateProperty(propertyId, payload)
        : await createProperty(payload).catch(() => ({
            ok: false as const,
            error: 'Não foi possível salvar. Tente novamente.',
          }))
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    if (!isEdit) clearDraft()
    toast.success(isEdit ? 'Alterações salvas.' : 'Imóvel criado como rascunho.')
    setOpen(false)
    if (onClose) onClose()
    else router.push(LIST_HREF)
    router.refresh()
  }

  async function onValid(formValues: PropertyFormValues) {
    if (parseDescription(formValues.descriptionText).length === 0) {
      form.setError('descriptionText', { message: 'Descreva o imóvel.' })
      setPart(0)
      return
    }
    if (images.length === 0) {
      setImageError('Envie ao menos 1 imagem.')
      setPart(PHOTOS_PART)
      return
    }
    setImageError(null)

    if (!phone || !creci) {
      pendingValues.current = formValues
      setPhoneDialogOpen(true)
      return
    }

    await submitProperty(formValues)
  }

  // A field of an earlier step failed: show that step.
  function onInvalid(errors: FieldErrors<PropertyFormValues>) {
    const first = PARTS.findIndex((p) => p.fields.some((f) => f in errors))
    if (first >= 0) setPart(first)
  }

  async function handlePhoneSubmit(newPhone: string, newCreci: string) {
    const result = await updateBrokerProfile({ phone: newPhone, creci: newCreci })
    if (!result.ok) {
      toast.error(result.error)
      return
    }

    setPhone(newPhone)
    setCreci(newCreci)
    setPhoneDialogOpen(false)

    const pending = pendingValues.current
    pendingValues.current = null
    if (pending) await submitProperty(pending)
  }

  const shown = (index: number) => isEdit || index === part

  return (
    <Form {...form}>
      <CreateDialog
        open={open}
        onOpenChange={(next) => {
          if (!next) discard()
        }}
        title={isEdit ? 'Editar imóvel' : 'Novo imóvel'}
        description={
          !isEdit && draftRestored.current
            ? 'Rascunho restaurado deste navegador.'
            : 'Os interessados veem estes dados no anúncio.'
        }
        submitLabel={isEdit ? 'Salvar alterações' : 'Salvar como rascunho'}
        pendingLabel="Salvando…"
        canSubmit={!uploading}
        dirty={dirty}
        discard={
          isEdit
            ? undefined
            : {
                title: 'Descartar rascunho?',
                description: 'O que você preencheu e as fotos enviadas serão apagados.',
              }
        }
        steps={
          isEdit
            ? undefined
            : {
                labels: PARTS.map((p) => p.label),
                active: part,
                onActiveChange: goToPart,
                canAdvance: !lookingUpPostalCode,
              }
        }
        onSubmit={() => form.handleSubmit(onValid, onInvalid)()}
      >
        <FieldSet hidden={!shown(0)}>
          {isEdit && <FieldLegend>Anúncio</FieldLegend>}
          <PropertyAdFields form={form} />
        </FieldSet>

        <FieldSet hidden={!shown(1)}>
          {isEdit && <FieldLegend>Endereço</FieldLegend>}
          <FormField
            control={form.control}
            name="postalCode"
            render={() => (
              <FormItem>
                <FormLabel>CEP</FormLabel>
                <FormControl>
                  <Input
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder="00000-000"
                    maxLength={9}
                    value={postalCodeInput}
                    onChange={(e) => setPostalCodeInput(maskPostalCode(e.target.value))}
                    disabled={lookingUpPostalCode}
                  />
                </FormControl>
                {!postalCodeResult && !lookingUpPostalCode && (
                  <FormDescription>
                    Preenchemos rua, bairro, cidade e estado automaticamente.
                  </FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
          {lookingUpPostalCode && <Skeleton aria-label="Buscando endereço" className="h-14" />}
          {postalCodeResult && !lookingUpPostalCode && <AddressSummary data={postalCodeResult} />}
          <FormField
            control={form.control}
            name="transitLabel"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Referência de transporte</FormLabel>
                <FormControl>
                  <Input placeholder="Av. Djalma Batista" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <NumberField form={form} name="transitDistanceMin" label="Distância (min a pé)" />
        </FieldSet>

        <FieldSet hidden={!shown(2)}>
          {isEdit && <FieldLegend>Valores e detalhes</FieldLegend>}
          <MoneyField
            form={form}
            name="price"
            label={deal === 'sale' ? 'Valor de venda' : 'Valor do aluguel'}
          />
          <div className="grid grid-cols-2 gap-4">
            <MoneyField form={form} name="condo" label="Condomínio" />
            <MoneyField form={form} name="iptu" label="IPTU" />
            <NumberField form={form} name="area" label="Área (m²)" />
            <NumberField form={form} name="rooms" label="Quartos" />
            <NumberField form={form} name="suites" label="Suítes" />
            <NumberField form={form} name="parking" label="Vagas" />
            <NumberField form={form} name="floor" label="Andar" optional />
            <NumberField form={form} name="builtYear" label="Ano de construção" />
          </div>
          <SwitchField form={form} name="petFriendly" label="Aceita pet" />
          <SwitchField form={form} name="furnished" label="Mobiliado" />
        </FieldSet>

        <FieldSet hidden={!shown(PHOTOS_PART)}>
          {isEdit && <FieldLegend>Fotos</FieldLegend>}
          <PropertyImagesField
            images={images}
            uploading={uploading}
            imageError={imageError}
            handleFiles={handleFiles}
            removeImage={removeImage}
          />
        </FieldSet>
      </CreateDialog>
      <BrokerContactDialog
        open={phoneDialogOpen}
        onOpenChange={(next) => {
          if (!next) pendingValues.current = null
          setPhoneDialogOpen(next)
        }}
        initialCreci={profile.creci ?? ''}
        onSubmit={handlePhoneSubmit}
      />
    </Form>
  )
}

function AddressSummary({ data }: { data: PostalCodeAddress }) {
  const missingNeighborhood = data.neighborhood === ''
  const meta = [data.neighborhood, `${data.city} — ${data.state}`].filter(Boolean).join(' · ')
  return (
    <Banner
      role="group"
      aria-label="Endereço do CEP"
      tone={missingNeighborhood ? 'destructive' : 'neutral'}
    >
      <BannerTitle>{data.street || meta}</BannerTitle>
      {data.street ? <BannerDescription>{meta}</BannerDescription> : null}
      {missingNeighborhood && (
        <BannerDescription>
          Esse CEP não tem bairro cadastrado. Use outro CEP pra continuar.
        </BannerDescription>
      )}
    </Banner>
  )
}
