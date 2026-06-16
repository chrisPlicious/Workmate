export * from './leave'
export * from './attendance'
export * from './notifications'
export * from './onboarding'
export * from './ai'
export * from './calendar'

export type UserRole = 'employee' | 'manager' | 'hr_admin' | 'ceo' | 'super_admin'

export type AuditSource = 'web' | 'ai_assistant' | 'system'

export interface UserProfile {
  id: string
  email: string
  full_name: string
  role: UserRole
  department_id: string | null
  manager_id: string | null
  position: string | null
  phone: string | null
  avatar_url: string | null
  hire_date: string | null
  birthday: string | null
  is_active: boolean
  deleted_at: string | null
  web_push_subscription: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export interface Department {
  id: string
  name: string
  manager_id: string | null
  created_at: string
  updated_at: string
}

export interface AuditLog {
  id: string
  actor_id: string
  action: string
  entity_type: string
  entity_id: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  source: AuditSource
  ip: string | null
  created_at: string
}

export interface CompanySettings {
  id: string
  timezone: string
  attendance_cutoff_time: string
  gps_required: boolean
  email_provider_config: Record<string, unknown> | null
  payslip_sender_allowlist: string[]
  ai_rate_limit_per_user_per_day: number
  updated_at: string
}

export const ROLE_LABELS: Record<UserRole, string> = {
  employee: 'Employee',
  manager: 'Manager',
  hr_admin: 'HR Admin',
  ceo: 'CEO',
  super_admin: 'Super Admin',
}

export function roleAtLeast(userRole: UserRole, minRole: UserRole): boolean {
  const order: UserRole[] = ['employee', 'manager', 'hr_admin', 'ceo', 'super_admin']
  return order.indexOf(userRole) >= order.indexOf(minRole)
}
