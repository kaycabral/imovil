import { expect, test } from '@e2e/fixtures'
import { getProfile } from '@e2e/seed'

test.use({ authAsBroker: true })

// Perfil on both layouts: the contact rows live in the account section, the
// old "Contato" link lands there, desktop saves on blur and phones only from
// the ✓ on the settings bar.

test('Perfil on desktop (1280px): contact rows, delete row, save on blur', async ({
  page,
  broker,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/painel#configuracoes/contato')
  await expect(page).toHaveURL(/#configuracoes\/conta$/)
  const settings = page.getByRole('dialog', { name: 'Configurações' })
  await expect(settings.getByRole('button', { name: 'Excluir conta' })).toBeVisible()
  await expect(settings.getByRole('button', { name: 'Salvar' })).toHaveCount(0)

  await settings.getByLabel('CRECI').fill('CRECI-AM 1280-F')
  await settings.getByLabel('Celular').click()
  await expect(page.getByText('Perfil atualizado.')).toBeVisible()
  expect((await getProfile(broker.id))?.creci).toBe('CRECI-AM 1280-F')
})

test('Perfil on phone (390px): the ✓ saves, lit only when dirty', async ({ page, broker }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/painel#configuracoes/conta')
  // Phones open on the section list, as in the Claude app; the account card
  // on top (with its chevron) opens the profile.
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Broker E2E/ })
    .click()
  await expect(page.getByRole('button', { name: 'Excluir conta' })).toBeVisible()
  const save = page.getByRole('button', { name: 'Salvar' })
  await expect(save).toBeDisabled()

  await page.getByLabel('CRECI').fill('CRECI-AM 390-F')
  await page.getByLabel('Celular').click()
  // Blur alone does not save on phones.
  expect((await getProfile(broker.id))?.creci).not.toBe('CRECI-AM 390-F')
  await expect(save).toBeEnabled()
  await save.click()

  await expect(page.getByText('Perfil atualizado.')).toBeVisible()
  await expect(save).toBeDisabled()
  expect((await getProfile(broker.id))?.creci).toBe('CRECI-AM 390-F')
})
