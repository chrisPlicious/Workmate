import { test, expect } from '@playwright/test'

const EMPLOYEE_EMAIL = process.env.E2E_EMPLOYEE_EMAIL ?? 'employee@myhr.test'
const EMPLOYEE_PASSWORD = process.env.E2E_EMPLOYEE_PASSWORD ?? 'Test1234!'
const MANAGER_EMAIL = process.env.E2E_MANAGER_EMAIL ?? 'manager@myhr.test'
const MANAGER_PASSWORD = process.env.E2E_MANAGER_PASSWORD ?? 'Test1234!'

async function loginAs(page: import('@playwright/test').Page, email: string, password: string) {
  await page.goto('/')
  await page.getByLabel(/email/i).fill(email)
  await page.getByLabel(/password/i).fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL(/\/(employee|manager)\/dashboard/, { timeout: 10000 })
}

test.describe('Attendance', () => {
  test('employee sees clock page with clock-in button', async ({ page }) => {
    await loginAs(page, EMPLOYEE_EMAIL, EMPLOYEE_PASSWORD)
    await page.goto('/attendance')
    await expect(page.getByRole('button', { name: /clock in|clock out/i })).toBeVisible()
  })

  test('clock in records attendance log row', async ({ page }) => {
    await loginAs(page, EMPLOYEE_EMAIL, EMPLOYEE_PASSWORD)
    await page.goto('/attendance')

    const clockBtn = page.getByRole('button', { name: /clock in/i })
    // Only test if not already clocked in
    if (await clockBtn.isVisible()) {
      await clockBtn.click()
      await expect(
        page.getByText(/clocked in|clock out/i),
      ).toBeVisible({ timeout: 5000 })
    }
  })

  test('manager can view team attendance page', async ({ page }) => {
    await loginAs(page, MANAGER_EMAIL, MANAGER_PASSWORD)
    await page.goto('/attendance/team')
    await expect(page.getByRole('heading', { name: /team attendance/i })).toBeVisible()
  })

  test('employee cannot access team attendance', async ({ page }) => {
    await loginAs(page, EMPLOYEE_EMAIL, EMPLOYEE_PASSWORD)
    await page.goto('/attendance/team')
    await expect(page).toHaveURL(/\/unauthorized|\/employee\/dashboard/)
  })
})
