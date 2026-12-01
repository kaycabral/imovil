import { BASE_URL } from '@e2e/constants'
import { expect, test } from '@e2e/fixtures'
import { recreateAuthUser, seedProperty, seedPropertyImage, userFootprint } from '@e2e/seed'

const THROWAWAY = { email: 'delete-me@e2e.test', password: 'e2e-delete-password' }

test('a user deletes their account: data, photos and session are gone', async ({ browser }) => {
  const userId = await recreateAuthUser({ ...THROWAWAY, displayName: 'Conta Descartável' })
  await seedProperty({ ownerId: userId })
  await seedPropertyImage(userId)
  expect(await userFootprint(userId)).toEqual({ users: 1, profiles: 1, properties: 1, images: 1 })

  const context = await browser.newContext({ baseURL: BASE_URL })
  const signIn = await context.request.post('/api/e2e-signin', { data: THROWAWAY })
  expect(signIn.ok()).toBeTruthy()
  const page = await context.newPage()

  await page.goto('/painel#configuracoes/conta')
  const settings = page.getByRole('dialog', { name: 'Configurações' })
  await settings.getByRole('button', { name: 'Excluir conta' }).click()
  const confirm = page.getByRole('alertdialog')
  await expect(confirm).toContainText('Excluir sua conta?')
  await confirm.getByRole('button', { name: 'Excluir conta' }).click()

  // Home ("/" lands on the public listing).
  await page.waitForURL(/\/imoveis$/)
  expect(await userFootprint(userId)).toEqual({ users: 0, profiles: 0, properties: 0, images: 0 })

  // Signed out: the painel sends them to login again.
  await page.goto('/painel')
  await expect(page).not.toHaveURL(/\/painel/)
  await context.close()
})
