import { supabase } from './supabase'
import type { AnnouncementWithAuthor } from '@/types'

function throwPg(error: { message: string }): never {
  throw new Error(error.message)
}

export async function listAnnouncements(): Promise<AnnouncementWithAuthor[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*, author:created_by(id,full_name)')
    .order('published_at', { ascending: false })
  if (error) throwPg(error)
  return (data ?? []) as AnnouncementWithAuthor[]
}

export async function createAnnouncement(payload: {
  title: string
  body: string
  target_role: string | null
}): Promise<void> {
  const { error } = await supabase
    .from('announcements')
    .insert({ ...payload, published_at: new Date().toISOString() })
  if (error) throwPg(error)
}
