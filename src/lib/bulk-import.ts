import { inviteEmployee, type InvitePayload } from '@/lib/directory'

export interface ImportRow {
  full_name: string
  email: string
  role: string
  department_id: string
  position: string
  phone: string
  hire_date: string
  birthday: string
}

export interface ImportRowResult {
  row: ImportRow
  rowIndex: number
  status: 'pending' | 'valid' | 'invalid' | 'importing' | 'success' | 'error'
  errors: string[]
  serverError?: string
}

const VALID_ROLES = ['employee', 'manager', 'hr_admin', 'super_admin'] as const
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function parseCSV(text: string): ImportRow[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lines.length < 2) return []
  const headers = splitLine(lines[0]).map((h) => h.toLowerCase().trim())
  return lines.slice(1).map((line) => {
    const vals = splitLine(line)
    const col = (key: string) => (vals[headers.indexOf(key)] ?? '').trim()
    return {
      full_name: col('full_name'),
      email: col('email'),
      role: col('role') || 'employee',
      department_id: col('department_id'),
      position: col('position'),
      phone: col('phone'),
      hire_date: col('hire_date'),
      birthday: col('birthday'),
    }
  })
}

function splitLine(line: string): string[] {
  const result: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++ }
      else inQuotes = !inQuotes
    } else if (ch === ',' && !inQuotes) {
      result.push(cur); cur = ''
    } else {
      cur += ch
    }
  }
  result.push(cur)
  return result
}

export function validateRow(row: ImportRow): string[] {
  const errors: string[] = []
  if (!row.full_name.trim()) errors.push('full_name is required')
  if (!row.email.trim()) errors.push('email is required')
  else if (!EMAIL_RE.test(row.email)) errors.push('email format invalid')
  if (!VALID_ROLES.includes(row.role as typeof VALID_ROLES[number]))
    errors.push(`role must be one of: ${VALID_ROLES.join(', ')}`)
  if (row.hire_date && !DATE_RE.test(row.hire_date))
    errors.push('hire_date must be YYYY-MM-DD')
  if (row.birthday && !DATE_RE.test(row.birthday))
    errors.push('birthday must be YYYY-MM-DD')
  return errors
}

export function buildResults(rows: ImportRow[]): ImportRowResult[] {
  return rows.map((row, i) => {
    const errors = validateRow(row)
    return { row, rowIndex: i, status: errors.length ? 'invalid' : 'valid', errors }
  })
}

export async function importRow(row: ImportRow): Promise<void> {
  const payload: InvitePayload = {
    email: row.email,
    full_name: row.full_name,
    role: row.role as InvitePayload['role'],
    department_id: row.department_id || null,
    manager_id: null,
    position: row.position || null,
    phone: row.phone || null,
    hire_date: row.hire_date || null,
    birthday: row.birthday || null,
  }
  await inviteEmployee(payload)
}

export const CSV_TEMPLATE_HEADERS =
  'full_name,email,role,department_id,position,phone,hire_date,birthday'

export const CSV_TEMPLATE_EXAMPLE =
  'Juan Dela Cruz,juan@example.com,employee,,Engineer,09171234567,2020-01-15,1990-05-20'
