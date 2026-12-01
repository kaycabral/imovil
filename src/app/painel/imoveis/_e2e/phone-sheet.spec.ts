import { expect, test } from '@e2e/fixtures'

test.use({ authAsBroker: true, viewport: { width: 390, height: 844 } })

// Phones: the property editor opens as the DS RoutedEditorSheet; ✕ goes back
// to the list and the ✓ submits the form (validation runs on an empty form).
test('phone editor sheet: ✓ submits the form and ✕ returns to the list', async ({ page }) => {
  await page.goto('/painel/imoveis/novo')
  const sheet = page.getByRole('dialog', { name: 'Novo imóvel' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Cancelar' })).toHaveCount(0)

  await sheet.getByRole('button', { name: 'Salvar como rascunho' }).click()
  await expect(page).toHaveURL(/\/painel\/imoveis\/novo$/)
  await expect(sheet.locator('[aria-invalid="true"]').first()).toBeVisible()

  await sheet.getByRole('button', { name: 'Fechar' }).click()
  await expect(page).toHaveURL(/\/painel\/imoveis$/)
})
