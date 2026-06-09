import { test, expect } from '@playwright/test'

// Credentials from seed data — adjust to your staging environment
const EMPLOYEE_EMAIL = process.env.E2E_EMPLOYEE_EMAIL ?? 'employee@myhr.test'
const EMPLOYEE_PASSWORD = process.env.E2E_EMPLOYEE_PASSWORD ?? 'Test1234!'
const MANAGER_EMAIL = process.env.E2E_MANAGER_EMAIL ?? 'manager@myhr.test'
const MANAGER_PASSWORD = process.env.E2E_MANAGER_PASSWORD ?? 'Test1234!'
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@myhr.test'
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'Test1234!'

test.describe('Authentication', () => {
  test('login page renders with email and password fields', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByLabel(/email/i)).toBeVisible()
    await expect(page.getByLabel(/password/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible()
  })

  test('invalid credentials shows error message', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel(/email/i).fill('bad@example.com')
    await page.getByLabel(/password/i).fill('wrongpassword')
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 5000 })
  })

  test('employee login redirects to employee dashboard', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel(/email/i).fill(EMPLOYEE_EMAIL)
    await page.getByLabel(/password/i).fill(EMPLOYEE_PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/employee\/dashboard/, { timeout: 10000 })
  })

  test('manager login redirects to manager dashboard', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel(/email/i).fill(MANAGER_EMAIL)
    await page.getByLabel(/password/i).fill(MANAGER_PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/manager\/dashboard/, { timeout: 10000 })
  })

  test('hr_admin login redirects to hr-admin dashboard', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel(/email/i).fill(ADMIN_EMAIL)
    await page.getByLabel(/password/i).fill(ADMIN_PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/hr-admin\/dashboard/, { timeout: 10000 })
  })

  test('employee cannot access hr-admin route', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel(/email/i).fill(EMPLOYEE_EMAIL)
    await page.getByLabel(/password/i).fill(EMPLOYEE_PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/employee\/dashboard/, { timeout: 10000 })
    await page.goto('/hr-admin/dashboard')
    await expect(page).toHaveURL(/\/unauthorized|\/employee\/dashboard/)
  })

  test('session persists on page refresh', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel(/email/i).fill(EMPLOYEE_EMAIL)
    await page.getByLabel(/password/i).fill(EMPLOYEE_PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/employee\/dashboard/, { timeout: 10000 })
    await page.reload()
    await expect(page).toHaveURL(/\/employee\/dashboard/, { timeout: 5000 })
  })

  test('sign out returns to login page', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel(/email/i).fill(EMPLOYEE_EMAIL)
    await page.getByLabel(/password/i).fill(EMPLOYEE_PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/employee\/dashboard/, { timeout: 10000 })
    await page.getByRole('button', { name: /open user menu/i }).click()
    await page.getByRole('menuitem', { name: /sign out/i }).click()
    await expect(page).toHaveURL(/\/login/, { timeout: 5000 })
  })
})
