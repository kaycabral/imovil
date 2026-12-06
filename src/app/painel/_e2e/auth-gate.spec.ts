import { expect, test } from '@playwright/test'

// Logged out: the painel layout redirects to `/login?next=…`, keeping the page.
test.describe('painel auth gate', () => {
  for (const path of ['/painel', '/painel/imoveis', '/painel/imoveis/novo']) {
    test(`redireciona ${path} não-autenticado para o login`, async ({ page }) => {
      await page.goto(path)
      await expect(page).toHaveURL(`/login?next=${encodeURIComponent(path)}`)
      await expect(page.getByRole('heading', { name: 'Entre na sua conta' })).toBeVisible()
    })
  }
})
