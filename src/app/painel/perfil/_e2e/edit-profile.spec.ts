import { expect, test } from '@e2e/fixtures'
import { getProfile } from '@e2e/seed'

test.use({ authAsBroker: true })

test('broker edits phone and creci in Perfil (saved on blur)', async ({ page, broker }) => {
  // The old profile page redirects to the settings modal.
  await page.goto('/painel/perfil')
  const settings = page.getByRole('dialog', { name: 'Configurações' })
  await expect(settings).toBeVisible()

  await settings.getByLabel('Celular').fill('(92) 98888-7777')
  await settings.getByLabel('CRECI').fill('CRECI-AM 9876-F')
  await settings.getByLabel('CRECI').press('Enter')

  await expect(page.getByText('Perfil atualizado.').first()).toBeVisible()

  // Each field saves on its own blur: wait for both writes.
  await expect
    .poll(async () => {
      const data = await getProfile(broker.id, broker.id)
      return { phone: data?.phone, creci: data?.creci }
    })
    .toEqual({ phone: '(92) 98888-7777', creci: 'CRECI-AM 9876-F' })
})

test('the user menu and Ctrl+, open the settings', async ({ page }) => {
  await page.goto('/painel')
  await page.getByRole('button', { name: 'Abrir menu da conta' }).first().click()
  const item = page.getByRole('menuitem', { name: /Configurações/ })
  await expect(item).toHaveAttribute('aria-keyshortcuts', 'Control+Comma')
  await item.click()
  const settings = page.getByRole('dialog', { name: 'Configurações' })
  await expect(settings).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(settings).toBeHidden()

  await page.keyboard.press('Control+Comma')
  await expect(settings).toBeVisible()
})
