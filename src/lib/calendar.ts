import { supabase } from './supabase'
import type { CalendarEvent } from '@/types'

function throwPg(error: { message: string }): never {
  throw new Error(error.message)
}

export async function listCalendarEvents(year: number): Promise<CalendarEvent[]> {
  const { data, error } = await supabase
    .from('calendar')
    .select('*')
    .gte('holiday_date', `${year}-01-01`)
    .lte('holiday_date', `${year}-12-31`)
    .order('holiday_date')
  if (error) throwPg(error)
  return (data ?? []) as CalendarEvent[]
}

export async function createCalendarEvent(
  payload: Pick<CalendarEvent, 'holiday_date' | 'name' | 'event_type' | 'description' | 'is_tentative' | 'is_recurring'>,
): Promise<CalendarEvent> {
  const { data, error } = await supabase
    .from('calendar')
    .insert(payload)
    .select()
    .single()
  if (error) throwPg(error)
  return data as CalendarEvent
}

export async function updateCalendarEvent(
  id: string,
  patch: Partial<Pick<CalendarEvent, 'holiday_date' | 'name' | 'event_type' | 'description' | 'is_tentative' | 'is_recurring'>>,
): Promise<CalendarEvent> {
  const { data, error } = await supabase
    .from('calendar')
    .update(patch)
    .eq('id', id)
    .select()
    .single()
  if (error) throwPg(error)
  return data as CalendarEvent
}

export async function deleteCalendarEvent(id: string): Promise<void> {
  const { error } = await supabase.from('calendar').delete().eq('id', id)
  if (error) throwPg(error)
}
