import { expect, test } from '@e2e/fixtures'
import { getPropertyById } from '@e2e/seed'

test.use({ authAsBroker: true })

test('broker edits a property title from the list menu', async ({ page, seedProperty }) => {
  const { id, title } = await seedProperty({
    status: 'published',
    overrides: { title: 'Título original E2E' },
  })
  const updatedTitle = `${title} editado`

  await page.goto('/painel/imoveis')
  // Row-scoped by the unique seeded title — other parallel tests' rows share
  // the list, so the Ações button can't be selected globally.
  const row = page.getByRole('listitem').filter({ hasText: title })
  await row.getByRole('button', { name: 'Ações do imóvel' }).click()
  await page.getByRole('menuitem', { name: 'Editar' }).click()

  await expect(page).toHaveURL(new RegExp(`/painel/imoveis/${id}/editar$`))
  const dialog = page.getByRole('dialog', { name: 'Editar imóvel' })
  await expect(dialog).toBeVisible()

  const titleInput = dialog.getByLabel('Título', { exact: true })
  await titleInput.fill(updatedTitle)

  await dialog.getByRole('button', { name: 'Salvar alterações' }).click()

  await expect(page.getByText('Alterações salvas.')).toBeVisible()
  await expect(page).toHaveURL(/\/painel\/imoveis$/)
  await expect(page.getByText(updatedTitle)).toBeVisible()

  const stored = await getPropertyById(id)
  expect(stored?.title).toBe(updatedTitle)
})
