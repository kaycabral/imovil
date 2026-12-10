import { expect, test } from '@e2e/fixtures'
import type { Page } from '@playwright/test'

test.use({ authAsBroker: true })

// The painel list + filter menu on both layouts: the desktop toolbar button +
// header action, and the phone app-bar button + floating action, opening the
// create dialog over the list.
async function filterOutDraft(page: Page, title: string) {
  await page.goto('/painel/imoveis')
  const row = page.getByRole('listitem').filter({ hasText: title })
  await expect(row).toContainText('Rascunho')

  await page.getByRole('button', { name: 'Filtros' }).click()
  // Phones drill into each filter; larger screens list the options flat.
  if ((page.viewportSize()?.width ?? 1280) < 768) {
    await page.getByRole('menuitem', { name: /Status/ }).click()
  }
  await page.getByRole('menuitemradio', { name: /Publicados/ }).click()
  await expect(page).toHaveURL(/status=published/)
  await expect(row).toHaveCount(0)
  // Picking keeps the filter menu open (DS): close it before moving on.
  if (await page.getByRole('menu').count()) await page.keyboard.press('Escape')

  await page.getByRole('link', { name: 'Novo imóvel' }).click()
  await expect(page).toHaveURL(/\/painel\/imoveis\/novo$/)
}

test('painel list, filters and editor on desktop (1280px)', async ({ page, seedProperty }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const { title } = await seedProperty({ status: 'draft' })

  await filterOutDraft(page, title)
  const dialog = page.getByRole('dialog', { name: 'Novo imóvel' })
  await expect(dialog.getByRole('button', { name: 'Continuar' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeVisible()
})

test('painel list, filters and sheet editor on phone (390px)', async ({ page, seedProperty }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { title } = await seedProperty({ status: 'draft' })

  await filterOutDraft(page, title)
  const sheet = page.getByRole('dialog', { name: 'Novo imóvel' })
  await expect(sheet.getByRole('button', { name: 'Continuar' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page).toHaveURL(/\/painel\/imoveis$/)
})
