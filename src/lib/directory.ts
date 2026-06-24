import { supabase } from './supabase'
import type { UserProfile, Department } from '@/types'

export const DIRECTORY_PAGE_SIZE = 12

export type SortOption = 'name_asc' | 'department' | 'hire_date_desc'

export interface DirectoryFilters {
  search: string
  departmentId: string | null
  sort: SortOption
  page: number
}

type ManagerRef = { id: string; full_name: string; position: string | null; avatar_url: string | null }

export type UserListItem = UserProfile & {
  department: { id: string; name: string } | null
}

export type UserDetail = UserListItem & {
  manager: ManagerRef | null
}

/** @deprecated Use UserListItem (list) or UserDetail (single record) */
export type UserWithRelations = UserDetail

export interface DirectoryResult {
  users: UserListItem[]
  total: number
}

export async function listUsers(filters: DirectoryFilters): Promise<DirectoryResult> {
  const { search, departmentId, sort, page } = filters
  const from = (page - 1) * DIRECTORY_PAGE_SIZE
  const to = from + DIRECTORY_PAGE_SIZE - 1

  let query = supabase
    .from('users')
    .select('*, department:departments!department_id(id,name)', { count: 'exact' })
    .eq('is_active', true)
    .is('deleted_at', null)

  if (search.trim()) {
    const q = search.trim().replace(/%/g, '\\%').replace(/_/g, '\\_')
    query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,position.ilike.%${q}%`)
  }

  if (departmentId) {
    query = query.eq('department_id', departmentId)
  }

  if (sort === 'department') {
    query = query.order('department_id', { ascending: true, nullsFirst: false }).order('full_name')
  } else if (sort === 'hire_date_desc') {
    query = query.order('hire_date', { ascending: false, nullsFirst: false })
  } else {
    query = query.order('full_name')
  }

  const { data, count, error } = await query.range(from, to)
  if (error) throw error

  return {
    users: (data ?? []) as UserListItem[],
    total: count ?? 0,
  }
}

export async function listAllActiveUsers(): Promise<UserListItem[]> {
  const { data, error } = await supabase
    .from('users')
    .select('*, department:departments!department_id(id,name)')
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('full_name')
  if (error) throw error
  return (data ?? []) as UserListItem[]
}

export async function getUser(id: string): Promise<UserDetail> {
  const { data, error } = await supabase
    .from('users')
    .select('*, department:departments!department_id(id,name), manager:manager_id(id,full_name,position,avatar_url)')
    .eq('id', id)
    .single()
  if (error) throw error
  return data as UserDetail
}

export async function updateEmployee(id: string, patch: Partial<UserProfile>): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('users')
    .update(patch)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data as UserProfile
}

export async function deactivateEmployee(id: string): Promise<void> {
  // Routed through a privileged Edge Function so deactivation also revokes the
  // employee's auth access (ban), not just the profile flags. A bare table
  // update would leave the terminated user able to sign in and read own data.
  const { data, error } = await supabase.functions.invoke('admin-deactivate-user', { body: { id } })
  if (error) throw new Error(data?.error ?? data?.message ?? error.message)
  if (data?.error) throw new Error(data.error)
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const ext = file.name.split('.').pop() ?? 'jpg'
  const path = `${userId}/avatar.${ext}`
  const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
  if (error) throw error
  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  return data.publicUrl
}

export async function listDepartments(): Promise<Department[]> {
  const { data, error } = await supabase.from('departments').select('*').order('name')
  if (error) throw error
  return (data ?? []) as Department[]
}

export async function createDepartment(name: string, managerId: string | null): Promise<Department> {
  const { data, error } = await supabase
    .from('departments')
    .insert({ name, manager_id: managerId })
    .select()
    .single()
  if (error) throw error
  return data as Department
}

export async function updateDepartment(
  id: string,
  patch: { name?: string; manager_id?: string | null },
): Promise<Department> {
  const { data, error } = await supabase
    .from('departments')
    .update(patch)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data as Department
}

export interface InvitePayload {
  email: string
  full_name: string
  role: UserProfile['role']
  department_id: string | null
  manager_id: string | null
  position: string | null
  phone: string | null
  hire_date: string | null
  birthday: string | null
}

export async function inviteEmployee(payload: InvitePayload): Promise<UserProfile> {
  const { data, error } = await supabase.functions.invoke('admin-invite-user', { body: payload })
  if (error) throw new Error(data?.error ?? data?.message ?? error.message)
  if (data?.error) throw new Error(data.error)
  return data.data as UserProfile
}
