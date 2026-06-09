import { describe, it, expect, vi, beforeEach } from 'vitest'
import { parseCSV, validateRow, buildResults, importRow, CSV_TEMPLATE_HEADERS } from '@/lib/bulk-import'
import type { ImportRow } from '@/lib/bulk-import'

vi.mock('@/lib/directory', () => ({
  inviteEmployee: vi.fn(),
}))

import * as directoryLib from '@/lib/directory'

const VALID_ROW: ImportRow = {
  full_name: 'Juan Dela Cruz',
  email: 'juan@example.com',
  role: 'employee',
  department_id: '',
  position: 'Engineer',
  phone: '09171234567',
  hire_date: '2020-01-15',
  birthday: '1990-05-20',
}

// ─── parseCSV ─────────────────────────────────────────────────────────────────

describe('parseCSV', () => {
  it('parses valid CSV with header row', () => {
    const csv = [
      'full_name,email,role,position',
      'Juan Dela Cruz,juan@example.com,employee,Engineer',
    ].join('\n')
    const rows = parseCSV(csv)
    expect(rows).toHaveLength(1)
    expect(rows[0].full_name).toBe('Juan Dela Cruz')
    expect(rows[0].email).toBe('juan@example.com')
    expect(rows[0].role).toBe('employee')
    expect(rows[0].position).toBe('Engineer')
  })

  it('returns empty array when only header row present', () => {
    expect(parseCSV(CSV_TEMPLATE_HEADERS)).toHaveLength(0)
  })

  it('returns empty array for blank input', () => {
    expect(parseCSV('')).toHaveLength(0)
  })

  it('defaults role to "employee" when column absent', () => {
    const csv = 'full_name,email\nJane Doe,jane@example.com'
    const rows = parseCSV(csv)
    expect(rows[0].role).toBe('employee')
  })

  it('handles quoted fields with commas', () => {
    const csv = 'full_name,email\n"Dela Cruz, Juan",juan@example.com'
    const rows = parseCSV(csv)
    expect(rows[0].full_name).toBe('Dela Cruz, Juan')
  })

  it('handles quoted fields with escaped double quotes', () => {
    const csv = 'full_name,email\n"O\'Brien ""The Boss""",obrien@example.com'
    const rows = parseCSV(csv)
    expect(rows[0].full_name).toBe('O\'Brien "The Boss"')
  })

  it('handles Windows CRLF line endings', () => {
    const csv = 'full_name,email\r\nJuan,juan@example.com\r\nJane,jane@example.com'
    const rows = parseCSV(csv)
    expect(rows).toHaveLength(2)
  })

  it('trims whitespace from values', () => {
    const csv = 'full_name,email\n  Juan Dela Cruz  ,  juan@example.com  '
    const rows = parseCSV(csv)
    expect(rows[0].full_name).toBe('Juan Dela Cruz')
    expect(rows[0].email).toBe('juan@example.com')
  })

  it('parses multiple rows', () => {
    const csv = [
      'full_name,email',
      'A,a@example.com',
      'B,b@example.com',
      'C,c@example.com',
    ].join('\n')
    expect(parseCSV(csv)).toHaveLength(3)
  })
})

// ─── validateRow ─────────────────────────────────────────────────────────────

describe('validateRow', () => {
  it('returns no errors for a fully valid row', () => {
    expect(validateRow(VALID_ROW)).toHaveLength(0)
  })

  it('returns error when full_name missing', () => {
    const errors = validateRow({ ...VALID_ROW, full_name: '' })
    expect(errors).toContain('full_name is required')
  })

  it('returns error when email missing', () => {
    const errors = validateRow({ ...VALID_ROW, email: '' })
    expect(errors).toContain('email is required')
  })

  it('returns error when email format invalid', () => {
    const errors = validateRow({ ...VALID_ROW, email: 'not-an-email' })
    expect(errors).toContain('email format invalid')
  })

  it('accepts valid email formats', () => {
    expect(validateRow({ ...VALID_ROW, email: 'user+tag@sub.domain.com' })).toHaveLength(0)
  })

  it('returns error when role is invalid enum value', () => {
    const errors = validateRow({ ...VALID_ROW, role: 'superhero' })
    expect(errors.some((e) => e.includes('role must be one of'))).toBe(true)
  })

  it('accepts all valid roles', () => {
    for (const role of ['employee', 'manager', 'hr_admin', 'super_admin']) {
      expect(validateRow({ ...VALID_ROW, role })).toHaveLength(0)
    }
  })

  it('returns error when hire_date format invalid', () => {
    const errors = validateRow({ ...VALID_ROW, hire_date: '15-01-2020' })
    expect(errors).toContain('hire_date must be YYYY-MM-DD')
  })

  it('accepts empty hire_date (optional)', () => {
    expect(validateRow({ ...VALID_ROW, hire_date: '' })).toHaveLength(0)
  })

  it('returns error when birthday format invalid', () => {
    const errors = validateRow({ ...VALID_ROW, birthday: '1990/05/20' })
    expect(errors).toContain('birthday must be YYYY-MM-DD')
  })

  it('accepts empty birthday (optional)', () => {
    expect(validateRow({ ...VALID_ROW, birthday: '' })).toHaveLength(0)
  })

  it('accumulates multiple errors', () => {
    const errors = validateRow({ ...VALID_ROW, full_name: '', email: 'bad' })
    expect(errors.length).toBeGreaterThanOrEqual(2)
  })
})

// ─── buildResults ─────────────────────────────────────────────────────────────

describe('buildResults', () => {
  it('marks valid rows as valid', () => {
    const results = buildResults([VALID_ROW])
    expect(results[0].status).toBe('valid')
    expect(results[0].errors).toHaveLength(0)
  })

  it('marks invalid rows as invalid with errors', () => {
    const results = buildResults([{ ...VALID_ROW, email: 'bad' }])
    expect(results[0].status).toBe('invalid')
    expect(results[0].errors.length).toBeGreaterThan(0)
  })

  it('assigns correct rowIndex to each result', () => {
    const results = buildResults([VALID_ROW, VALID_ROW, VALID_ROW])
    expect(results.map((r) => r.rowIndex)).toEqual([0, 1, 2])
  })

  it('handles mixed valid and invalid rows', () => {
    const rows = [VALID_ROW, { ...VALID_ROW, email: 'bad' }, VALID_ROW]
    const results = buildResults(rows)
    expect(results[0].status).toBe('valid')
    expect(results[1].status).toBe('invalid')
    expect(results[2].status).toBe('valid')
  })
})

// ─── importRow ────────────────────────────────────────────────────────────────

describe('importRow', () => {
  beforeEach(() => vi.clearAllMocks())

  it('calls inviteEmployee with correctly mapped payload', async () => {
    vi.mocked(directoryLib.inviteEmployee).mockResolvedValue({} as never)
    await importRow(VALID_ROW)
    expect(directoryLib.inviteEmployee).toHaveBeenCalledWith({
      email: 'juan@example.com',
      full_name: 'Juan Dela Cruz',
      role: 'employee',
      department_id: null,
      manager_id: null,
      position: 'Engineer',
      phone: '09171234567',
      hire_date: '2020-01-15',
      birthday: '1990-05-20',
    })
  })

  it('maps empty optional fields to null', async () => {
    vi.mocked(directoryLib.inviteEmployee).mockResolvedValue({} as never)
    await importRow({ ...VALID_ROW, department_id: '', position: '', phone: '', hire_date: '', birthday: '' })
    expect(directoryLib.inviteEmployee).toHaveBeenCalledWith(
      expect.objectContaining({
        department_id: null,
        position: null,
        phone: null,
        hire_date: null,
        birthday: null,
      }),
    )
  })

  it('throws when inviteEmployee fails', async () => {
    vi.mocked(directoryLib.inviteEmployee).mockRejectedValue(new Error('Email already in use'))
    await expect(importRow(VALID_ROW)).rejects.toThrow('Email already in use')
  })
})
