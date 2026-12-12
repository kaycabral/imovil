import { BASE_URL } from '@e2e/constants'
import { expect, test } from '@e2e/fixtures'

// "Signed in" is decided from verified claims, never from the cookie name.
test.describe('login with an auth cookie that does not verify', () => {
  test.beforeEach(async ({ context }) => {
    await context.addCookies([
      { name: 'sb-xxx-auth-token', value: 'base64-bm90LWEtc2Vzc2lvbg', url: BASE_URL },
    ])
  })

  test('"Entrar" from the portal opens the login', async ({ page }) => {
    await page.goto('/imoveis')
    await page.getByRole('link', { name: 'Entrar' }).click()
    await expect(page).toHaveURL('/login?next=%2Fimoveis')
    await expect(page.getByRole('heading', { name: 'Entre na sua conta' })).toBeVisible()
  })

  test('the installed app (/start) lands on the login back to the painel', async ({ page }) => {
    await page.goto('/start?source=pwa')
    await expect(page).toHaveURL('/login?next=%2Fpainel')
  })
})

test.describe('login with a valid session', () => {
  test.use({ authAsBroker: true })

  test('"Entrar" from the portal goes into the painel', async ({ page }) => {
    await page.goto('/login?next=%2Fimoveis')
    await expect(page).toHaveURL(/\/painel$/)
  })

  test('the installed app (/start) opens the painel', async ({ page }) => {
    await page.goto('/start?source=pwa')
    await expect(page).toHaveURL(/\/painel$/)
  })
})
