import { supabase } from './supabase'
import type { OnboardingTask, OnboardingProgressWithTask, EmployeeOnboardingStatus } from '@/types'

function throwPg(error: { message: string }): never {
  throw new Error(error.message)
}

// ─── Tasks (templates) ────────────────────────────────────────────────────────

export async function listOnboardingTasks(): Promise<OnboardingTask[]> {
  const { data, error } = await supabase
    .from('onboarding_tasks')
    .select('*')
    .order('order_index', { ascending: true })
  if (error) throwPg(error)
  return (data ?? []) as OnboardingTask[]
}

export async function createOnboardingTask(
  payload: Pick<OnboardingTask, 'title' | 'description' | 'category' | 'order_index' | 'is_required'>,
): Promise<OnboardingTask> {
  const { data, error } = await supabase
    .from('onboarding_tasks')
    .insert(payload)
    .select()
    .single()
  if (error) throwPg(error)
  return data as OnboardingTask
}

export async function updateOnboardingTask(
  id: string,
  patch: Partial<Pick<OnboardingTask, 'title' | 'description' | 'category' | 'order_index' | 'is_required'>>,
): Promise<void> {
  const { error } = await supabase.from('onboarding_tasks').update(patch).eq('id', id)
  if (error) throwPg(error)
}

export async function deleteOnboardingTask(id: string): Promise<void> {
  const { error } = await supabase.from('onboarding_tasks').delete().eq('id', id)
  if (error) throwPg(error)
}

// ─── Progress (employee view) ─────────────────────────────────────────────────

export async function getMyOnboardingProgress(): Promise<OnboardingProgressWithTask[]> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []
  const { data, error } = await supabase
    .from('onboarding_progress')
    .select('*, task:task_id(*)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
  if (error) throwPg(error)
  return (data ?? []).map((row) => ({
    ...row,
    task: row.task as OnboardingTask,
  })) as OnboardingProgressWithTask[]
}

export async function completeOnboardingTask(progressId: string): Promise<void> {
  const { error } = await supabase
    .from('onboarding_progress')
    .update({ is_complete: true, completed_at: new Date().toISOString() })
    .eq('id', progressId)
  if (error) throwPg(error)
}

export async function uncompleteOnboardingTask(progressId: string): Promise<void> {
  const { error } = await supabase
    .from('onboarding_progress')
    .update({ is_complete: false, completed_at: null })
    .eq('id', progressId)
  if (error) throwPg(error)
}

// ─── HR Admin: assign + overview ─────────────────────────────────────────────

export async function assignTasksToEmployee(userId: string): Promise<void> {
  const tasks = await listOnboardingTasks()
  if (tasks.length === 0) return
  const rows = tasks.map((t) => ({ user_id: userId, task_id: t.id }))
  const { error } = await supabase.from('onboarding_progress').upsert(rows, {
    onConflict: 'user_id,task_id',
    ignoreDuplicates: true,
  })
  if (error) throwPg(error)
}

export async function getEmployeesOnboardingStatus(): Promise<EmployeeOnboardingStatus[]> {
  const { data, error } = await supabase
    .from('onboarding_progress')
    .select('user_id, is_complete, user:user_id(full_name, email)')
  if (error) throwPg(error)

  const byUser = new Map<string, { full_name: string; email: string; total: number; done: number }>()
  for (const row of data ?? []) {
    const user = (Array.isArray(row.user) ? row.user[0] : row.user) as { full_name: string; email: string }
    if (!byUser.has(row.user_id)) {
      byUser.set(row.user_id, { full_name: user.full_name, email: user.email, total: 0, done: 0 })
    }
    const entry = byUser.get(row.user_id)!
    entry.total++
    if (row.is_complete) entry.done++
  }

  return Array.from(byUser.entries()).map(([user_id, s]) => ({
    user_id,
    full_name: s.full_name,
    email: s.email,
    total_tasks: s.total,
    completed_tasks: s.done,
    completion_pct: s.total > 0 ? Math.round((s.done / s.total) * 100) : 0,
  }))
}

export async function getEmployeeTaskDetails(userId: string): Promise<OnboardingProgressWithTask[]> {
  const { data, error } = await supabase
    .from('onboarding_progress')
    .select('*, task:task_id(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
  if (error) throwPg(error)
  return (data ?? []).map((row) => ({
    ...row,
    task: row.task as OnboardingTask,
  })) as OnboardingProgressWithTask[]
}
