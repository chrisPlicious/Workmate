export type NotificationType = 'leave' | 'payslip' | 'announcement' | 'birthday' | 'system'

export interface Notification {
  id: string
  user_id: string
  title: string
  body: string
  type: NotificationType
  is_read: boolean
  metadata: Record<string, unknown> | null
  created_at: string
}

export interface Announcement {
  id: string
  title: string
  body: string
  created_by: string | null
  published_at: string
  target_role: string | null
  created_at: string
}

export interface AnnouncementWithAuthor extends Announcement {
  author: { id: string; full_name: string } | null
}
