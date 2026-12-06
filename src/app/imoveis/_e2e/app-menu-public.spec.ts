import { waitForGoogleSignIn } from '@e2e/auth'
import { expect, test } from '@playwright/test'

// No storageState — anonymous visitor.
test.describe('public header (logged out)', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('Entrar opens the login, which signs in with Google back to the page', async ({ page }) => {
    await page.goto('/imoveis')
    await expect(page.getByRole('button', { name: 'Abrir menu' })).toHaveCount(0)
    await page.getByRole('link', { name: 'Entrar' }).click()
    await expect(page).toHaveURL('/login?next=%2Fimoveis')

    const signIn = waitForGoogleSignIn(page)
    await page.getByRole('button', { name: 'Continuar com Google' }).click()
    await expect(signIn).resolves.toEqual({ callbackPath: '/auth/callback', next: '/imoveis' })
  })
})
