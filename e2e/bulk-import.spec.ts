import { test, expect } from '@playwright/test'
import path from 'path'
import fs from 'fs'
import os from 'os'

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@myhr.test'
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'Test1234!'

async function loginAsAdmin(page: import('@playwright/test').Page) {
  await page.goto('/')
  await page.getByLabel(/email/i).fill(ADMIN_EMAIL)
  await page.getByLabel(/password/i).fill(ADMIN_PASSWORD)
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL(/\/hr-admin\/dashboard/, { timeout: 10000 })
}

test.describe('Bulk Employee Import', () => {
  test('bulk import page accessible from HR admin sidebar', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/hr-admin/bulk-import')
    await expect(page.getByRole('heading', { name: /bulk employee import/i })).toBeVisible()
  })

  test('download template button triggers CSV download', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/hr-admin/bulk-import')
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: /download template/i }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/employee-import-template\.csv/)
  })

  test('uploading valid CSV shows preview table', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/hr-admin/bulk-import')

    const csvContent = [
      'full_name,email,role,department_id,position,phone,hire_date,birthday',
      'Test Employee One,testbulk1@myhr.test,employee,,Tester,,,',
      'Test Employee Two,testbulk2@myhr.test,employee,,Tester,,,',
    ].join('\n')

    const tmpFile = path.join(os.tmpdir(), 'test-import.csv')
    fs.writeFileSync(tmpFile, csvContent)

    await page.locator('input[type="file"]').setInputFiles(tmpFile)

    await expect(page.getByText('Test Employee One')).toBeVisible({ timeout: 3000 })
    await expect(page.getByText('Test Employee Two')).toBeVisible()
    await expect(page.getByRole('button', { name: /import.*valid rows/i })).toBeVisible()

    fs.unlinkSync(tmpFile)
  })

  test('CSV with invalid email shows validation error', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/hr-admin/bulk-import')

    const csvContent = [
      'full_name,email,role',
      'Bad Row,not-an-email,employee',
    ].join('\n')

    const tmpFile = path.join(os.tmpdir(), 'test-invalid.csv')
    fs.writeFileSync(tmpFile, csvContent)

    await page.locator('input[type="file"]').setInputFiles(tmpFile)
    await expect(page.getByText(/email format invalid/i)).toBeVisible({ timeout: 3000 })
    await expect(page.getByRole('button', { name: /import/i })).toBeDisabled()

    fs.unlinkSync(tmpFile)
  })

  test('CSV missing full_name shows required validation error', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/hr-admin/bulk-import')

    const csvContent = [
      'full_name,email,role',
      ',missing@myhr.test,employee',
    ].join('\n')

    const tmpFile = path.join(os.tmpdir(), 'test-missing-name.csv')
    fs.writeFileSync(tmpFile, csvContent)

    await page.locator('input[type="file"]').setInputFiles(tmpFile)
    await expect(page.getByText(/full_name is required/i)).toBeVisible({ timeout: 3000 })

    fs.unlinkSync(tmpFile)
  })

  test('employee cannot access bulk import page', async ({ page }) => {
    const employeeEmail = process.env.E2E_EMPLOYEE_EMAIL ?? 'employee@myhr.test'
    const employeePassword = process.env.E2E_EMPLOYEE_PASSWORD ?? 'Test1234!'
    await page.goto('/')
    await page.getByLabel(/email/i).fill(employeeEmail)
    await page.getByLabel(/password/i).fill(employeePassword)
    await page.getByRole('button', { name: /sign in/i }).click()
    await page.waitForURL(/\/employee\/dashboard/, { timeout: 10000 })
    await page.goto('/hr-admin/bulk-import')
    await expect(page).toHaveURL(/\/unauthorized|\/employee\/dashboard/)
  })
})
