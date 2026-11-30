import { expect, test } from '@e2e/fixtures'
import { getPropertyById } from '@e2e/seed'

test.use({ authAsBroker: true })

test('broker publishes a draft property from the list menu', async ({
  page,
  broker,
  seedProperty,
}) => {
  const { id, title } = await seedProperty({
    status: 'draft',
    overrides: { title: 'Draft a publicar' },
  })

  await page.goto('/painel/imoveis')
  // Scope to this property's row by its unique title — the list holds other
  // parallel tests' rows too, so the Ações button must be row-scoped.
  const row = page.getByRole('listitem').filter({ hasText: title })
  await expect(row.getByText('Rascunho', { exact: true })).toBeVisible()

  await row.getByRole('button', { name: 'Ações do imóvel' }).click()
  await page.getByRole('menuitem', { name: 'Publicar' }).click()

  await expect(page.getByText('Imóvel publicado.')).toBeVisible()
  await expect(row.getByText('Publicado', { exact: true })).toBeVisible()

  const stored = await getPropertyById(id, broker.id)
  expect(stored?.status).toBe('published')

  // The filter menu writes the status to the URL: drafts no longer list it.
  await page.getByRole('button', { name: 'Filtros' }).click()
  await page.getByRole('menuitem', { name: /Status/ }).click()
  await page.getByRole('menuitemradio', { name: /Rascunho/ }).click()
  await expect(page).toHaveURL(/status=draft/)
  await expect(row).toHaveCount(0)
})
