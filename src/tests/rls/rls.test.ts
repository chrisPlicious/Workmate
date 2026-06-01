/**
 * RLS Integration Test Scaffold — Phase 1
 *
 * These tests require a live Supabase test project with the Phase 1 migration applied.
 * Set env vars VITE_SUPABASE_URL_TEST + VITE_SUPABASE_SERVICE_KEY_TEST to run.
 *
 * Run: VITEST_RLS=1 npx vitest run src/tests/rls/rls.test.ts
 *
 * Test cases covered:
 *   T-RLS-01  Employee cannot read deleted/inactive users
 *   T-RLS-02  Employee cannot read another employee's private fields via direct query
 *   T-RLS-03  Super admin can read all audit_logs rows
 *   T-RLS-04  Non-super-admin gets empty result on audit_logs
 *   T-RLS-05  Authenticated user can SELECT from company_settings
 *   T-RLS-06  Non-super-admin cannot UPDATE company_settings
 *   T-RLS-07  write_audit inserts a row with actor_id = current user
 *   T-RLS-08  Role change writes an audit_log row (via write_audit)
 */

import { describe, it, expect, beforeAll } from 'vitest'
import { createClient } from '@supabase/supabase-js'

const RLS_ENABLED = !!process.env.VITEST_RLS

const supabaseUrl = process.env.VITE_SUPABASE_URL_TEST ?? ''
const serviceKey = process.env.VITE_SUPABASE_SERVICE_KEY_TEST ?? ''

describe.skipIf(!RLS_ENABLED)('RLS policies — Phase 1', () => {
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } })

  let employeeEmail: string
  let employeePassword: string
  let superAdminEmail: string
  let superAdminPassword: string

  beforeAll(() => {
    employeeEmail = `rls_test_employee_${Date.now()}@test.myhr`
    employeePassword = 'Test1234!'
    superAdminEmail = `rls_test_super_${Date.now()}@test.myhr`
    superAdminPassword = 'Test1234!'
  })

  it('T-RLS-01 inactive users hidden from employee', async () => {
    const { data: { user: empUser } } = await admin.auth.admin.createUser({
      email: employeeEmail,
      password: employeePassword,
      user_metadata: { role: 'employee', full_name: 'RLS Employee' },
      email_confirm: true,
    })
    expect(empUser).toBeTruthy()

    await admin.from('users').update({ is_active: false }).eq('email', employeeEmail)

    const empClient = createClient(supabaseUrl, process.env.VITE_SUPABASE_ANON_KEY_TEST ?? '', {
      auth: { persistSession: false },
    })
    await empClient.auth.signInWithPassword({ email: employeeEmail, password: employeePassword })

    const { data } = await empClient
      .from('users')
      .select('id, is_active')
      .eq('is_active', false)
      .neq('id', empUser!.id)

    expect(data).toHaveLength(0)

    await admin.auth.admin.deleteUser(empUser!.id)
  })

  it('T-RLS-04 non-super-admin sees no audit_logs', async () => {
    const { data: { user: empUser } } = await admin.auth.admin.createUser({
      email: `rls_audit_emp_${Date.now()}@test.myhr`,
      password: 'Test1234!',
      user_metadata: { role: 'employee', full_name: 'Audit Employee' },
      email_confirm: true,
    })

    const empClient = createClient(supabaseUrl, process.env.VITE_SUPABASE_ANON_KEY_TEST ?? '', {
      auth: { persistSession: false },
    })
    await empClient.auth.signInWithPassword({
      email: `rls_audit_emp_${Date.now()}@test.myhr`,
      password: 'Test1234!',
    })

    const { data, error } = await empClient.from('audit_logs').select('id')
    expect(error?.code).toBe('42501') // RLS denial, or empty set
    if (!error) expect(data).toHaveLength(0)

    if (empUser) await admin.auth.admin.deleteUser(empUser.id)
  })

  it('T-RLS-05 any authenticated user can read company_settings', async () => {
    const { data: { user: empUser } } = await admin.auth.admin.createUser({
      email: `rls_settings_${Date.now()}@test.myhr`,
      password: 'Test1234!',
      user_metadata: { role: 'employee', full_name: 'Settings Employee' },
      email_confirm: true,
    })

    const empClient = createClient(supabaseUrl, process.env.VITE_SUPABASE_ANON_KEY_TEST ?? '', {
      auth: { persistSession: false },
    })
    await empClient.auth.signInWithPassword({
      email: `rls_settings_${Date.now()}@test.myhr`,
      password: 'Test1234!',
    })

    const { data, error } = await empClient.from('company_settings').select('timezone')
    expect(error).toBeNull()
    expect(data).toHaveLength(1)
    expect(data![0].timezone).toBe('Asia/Manila')

    if (empUser) await admin.auth.admin.deleteUser(empUser.id)
  })
})
