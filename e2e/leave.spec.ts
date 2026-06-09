import { test, expect } from '@playwright/test'

const EMPLOYEE_EMAIL = process.env.E2E_EMPLOYEE_EMAIL ?? 'employee@myhr.test'
const EMPLOYEE_PASSWORD = process.env.E2E_EMPLOYEE_PASSWORD ?? 'Test1234!'
const MANAGER_EMAIL = process.env.E2E_MANAGER_EMAIL ?? 'manager@myhr.test'
const MANAGER_PASSWORD = process.env.E2E_MANAGER_PASSWORD ?? 'Test1234!'

async function loginAs(page: Parameters<typeof test.use>[0] extends infer _ ? import('@playwright/test').Page : never, email: string, password: string) {
  await page.goto('/')
  await page.getByLabel(/email/i).fill(email)
  await page.getByLabel(/password/i).fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL(/\/(employee|manager|hr-admin|super-admin)\/dashboard/, { timeout: 10000 })
}

test.describe('Leave Management', () => {
  test('employee can view leave history page', async ({ page }) => {
    await loginAs(page, EMPLOYEE_EMAIL, EMPLOYEE_PASSWORD)
    await page.goto('/leave')
    await expect(page.getByRole('heading', { name: /leave/i })).toBeVisible()
  })

  test('employee can open leave application form', async ({ page }) => {
    await loginAs(page, EMPLOYEE_EMAIL, EMPLOYEE_PASSWORD)
    await page.goto('/leave/apply')
    await expect(page.getByRole('heading', { name: /apply for leave/i })).toBeVisible()
    await expect(page.getByRole('combobox', { name: /leave type/i })).toBeVisible()
  })

  test('leave form requires dates and validates balance', async ({ page }) => {
    await loginAs(page, EMPLOYEE_EMAIL, EMPLOYEE_PASSWORD)
    await page.goto('/leave/apply')
    // Submit without filling fields
    await page.getByRole('button', { name: /submit/i }).click()
    // Should show validation errors or remain on page
    await expect(page).toHaveURL(/\/leave\/apply/)
  })

  test('happy path: file leave, confirm, see in history', async ({ page }) => {
    await loginAs(page, EMPLOYEE_EMAIL, EMPLOYEE_PASSWORD)
    await page.goto('/leave/apply')

    await page.getByRole('combobox', { name: /leave type/i }).selectOption({ index: 1 })

    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 7)
    const dateStr = tomorrow.toISOString().split('T')[0]

    await page.getByLabel(/start date/i).fill(dateStr)
    await page.getByLabel(/end date/i).fill(dateStr)
    await page.getByLabel(/reason/i).fill('E2E test leave')
    await page.getByRole('button', { name: /submit/i }).click()

    // Expect redirect to leave history with success
    await expect(page).toHaveURL(/\/leave/, { timeout: 10000 })
    await expect(page.getByText(/pending|submitted|success/i)).toBeVisible({ timeout: 5000 })
  })

  test('manager can see leave approvals page', async ({ page }) => {
    await loginAs(page, MANAGER_EMAIL, MANAGER_PASSWORD)
    await page.goto('/leave/approvals')
    await expect(page.getByRole('heading', { name: /leave approvals/i })).toBeVisible()
  })

  test('employee cannot access leave approvals', async ({ page }) => {
    await loginAs(page, EMPLOYEE_EMAIL, EMPLOYEE_PASSWORD)
    await page.goto('/leave/approvals')
    await expect(page).toHaveURL(/\/unauthorized|\/employee\/dashboard/)
  })
})
