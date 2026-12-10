'use client'

import { formatAmountFromCents, maskBRLInput, parseBRLInput } from '@cbrl/br/money'
import {
  Field,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Switch,
} from '@cbrl/design'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@cbrl/design/form'
import { type FieldPath, type FieldValues, type UseFormReturn } from 'react-hook-form'

/**
 * Entrada monetária "cents-first": cada dígito digitado conta como centavo,
 * empurrando os anteriores pra casa de maior ordem. Valor persistido em centavos (int).
 */
export function MoneyField<T extends FieldValues>({
  form,
  name,
  label,
}: {
  form: UseFormReturn<T>
  name: FieldPath<T>
  label: string
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => {
        const cents = typeof field.value === 'number' ? field.value : 0
        const display = cents > 0 ? formatAmountFromCents(cents) : ''
        return (
          <FormItem>
            <FormLabel>{label}</FormLabel>
            <InputGroup>
              <InputGroupAddon align="inline-start" aria-hidden>
                R$
              </InputGroupAddon>
              <FormControl>
                <InputGroupInput
                  inputMode="numeric"
                  placeholder="0,00"
                  value={display}
                  onKeyDown={(e) => {
                    const allowed = [
                      'Backspace',
                      'Delete',
                      'Tab',
                      'Enter',
                      'ArrowLeft',
                      'ArrowRight',
                      'ArrowUp',
                      'ArrowDown',
                      'Home',
                      'End',
                    ]
                    if (allowed.includes(e.key)) return
                    if (
                      (e.ctrlKey || e.metaKey) &&
                      ['a', 'c', 'v', 'x'].includes(e.key.toLowerCase())
                    )
                      return
                    if (!/^\d$/.test(e.key)) e.preventDefault()
                  }}
                  onChange={(e) => {
                    field.onChange(parseBRLInput(maskBRLInput(e.target.value)) ?? 0)
                  }}
                  onBlur={field.onBlur}
                  name={field.name}
                  ref={field.ref}
                />
              </FormControl>
            </InputGroup>
            <FormMessage />
          </FormItem>
        )
      }}
    />
  )
}

export function NumberField<T extends FieldValues>({
  form,
  name,
  label,
  optional,
}: {
  form: UseFormReturn<T>
  name: FieldPath<T>
  label: string
  optional?: boolean
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>
            {label}
            {optional && <span className="text-muted-foreground ml-1 text-xs">(opcional)</span>}
          </FormLabel>
          <FormControl>
            <Input
              type="number"
              inputMode="numeric"
              value={typeof field.value === 'number' ? field.value : ''}
              onChange={(e) => {
                const raw = e.target.value
                field.onChange(raw === '' ? undefined : Number(raw))
              }}
              onBlur={field.onBlur}
              name={field.name}
              ref={field.ref}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/** A yes/no trait: the DS horizontal `Field`, label left and switch right. */
export function SwitchField<T extends FieldValues>({
  form,
  name,
  label,
}: {
  form: UseFormReturn<T>
  name: FieldPath<T>
  label: string
}) {
  const id = `property-${name}`
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <Field orientation="horizontal">
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Switch id={id} checked={Boolean(field.value)} onCheckedChange={field.onChange} />
        </Field>
      )}
    />
  )
}
