import { expect, test } from '@e2e/fixtures'

test.use({ authAsBroker: true, viewport: { width: 390, height: 844 } })

// Phones: the create dialog is a DS sheet over the list. The → runs the step's
// validation (an empty title stays on step 1), ✕ asks before dropping what was
// typed, and discarding goes back to the list.
test('phone create sheet: → validates the step and ✕ asks before discarding', async ({ page }) => {
  await page.goto('/painel/imoveis/novo')
  const sheet = page.getByRole('dialog', { name: 'Novo imóvel' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByText('Passo 1 de 4')).toBeVisible()

  await sheet.getByRole('button', { name: 'Continuar' }).click()
  await expect(sheet.getByText('Passo 1 de 4')).toBeVisible()
  await expect(sheet.locator('[aria-invalid="true"]').first()).toBeVisible()

  await sheet.getByLabel('Título', { exact: true }).fill('Rascunho a descartar')
  await sheet.getByRole('button', { name: 'Cancelar' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Descartar' }).click()
  await expect(page).toHaveURL(/\/painel\/imoveis$/)
})
