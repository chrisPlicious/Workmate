import { describe, it, expect, vi, beforeEach } from 'vitest'

// Supabase mock — satisfies channel subscription used by NotificationsContext
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
      update: vi.fn(() => Promise.resolve({ error: null })),
    })),
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })),
      unsubscribe: vi.fn(),
    })),
  },
}))

// NotificationsContext mock — controlled per-test via mockReturnValue
vi.mock('@/contexts/NotificationsContext', () => ({
  useNotifications: vi.fn(() => ({
    unreadCount: 0,
    resetUnread: vi.fn(),
    decrementUnread: vi.fn(),
  })),
  NotificationsProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

import React from 'react'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import * as NotificationsContextModule from '@/contexts/NotificationsContext'
import * as notificationsLib from '@/lib/notifications'
import * as announcementsLib from '@/lib/announcements'
import NotificationBell from '@/components/notifications/NotificationBell'
import NotificationsPage from '@/pages/notifications/NotificationsPage'
import AnnouncementsPage from '@/pages/hr-admin/AnnouncementsPage'
import type { Notification, AnnouncementWithAuthor } from '@/types'

// ─── Mock data ───────────────────────────────────────────────────────────────

const MOCK_NOTIF_UNREAD: Notification = {
  id: 'n-1',
  user_id: 'user-1',
  title: 'Leave Request Approved',
  body: 'Your Vacation Leave request (2026-06-10 – 2026-06-12) has been approved.',
  type: 'leave',
  is_read: false,
  metadata: { request_id: 'req-1', action: 'approved' },
  created_at: new Date().toISOString(),
}

const MOCK_NOTIF_READ: Notification = {
  id: 'n-2',
  user_id: 'user-1',
  title: 'Company Holiday',
  body: 'The office will be closed on June 12.',
  type: 'announcement',
  is_read: true,
  metadata: null,
  created_at: new Date(Date.now() - 86400000).toISOString(), // yesterday
}

const MOCK_ANNOUNCEMENT: AnnouncementWithAuthor = {
  id: 'a-1',
  title: 'Year-End Party',
  body: 'Join us for the year-end celebration on December 20.',
  created_by: 'admin-1',
  published_at: new Date().toISOString(),
  target_role: null,
  created_at: new Date().toISOString(),
  author: { id: 'admin-1', full_name: 'HR Admin' },
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function renderInRouter(ui: React.ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>)
}

// ─── NotificationBell ─────────────────────────────────────────────────────────

describe('NotificationBell', () => {
  beforeEach(() => {
    vi.mocked(NotificationsContextModule.useNotifications).mockReturnValue({
      unreadCount: 0,
      resetUnread: vi.fn(),
      decrementUnread: vi.fn(),
    })
  })

  it('renders the bell icon', () => {
    renderInRouter(<NotificationBell />)
    expect(screen.getByRole('button', { name: /notifications/i })).toBeInTheDocument()
  })

  it('shows unread badge when unreadCount > 0', () => {
    vi.mocked(NotificationsContextModule.useNotifications).mockReturnValue({
      unreadCount: 3,
      resetUnread: vi.fn(),
      decrementUnread: vi.fn(),
    })
    renderInRouter(<NotificationBell />)
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('shows 9+ when unreadCount exceeds 9', () => {
    vi.mocked(NotificationsContextModule.useNotifications).mockReturnValue({
      unreadCount: 12,
      resetUnread: vi.fn(),
      decrementUnread: vi.fn(),
    })
    renderInRouter(<NotificationBell />)
    expect(screen.getByText('9+')).toBeInTheDocument()
  })

  it('hides badge when unreadCount is 0', () => {
    renderInRouter(<NotificationBell />)
    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })
})

// ─── NotificationsPage ───────────────────────────────────────────────────────

describe('NotificationsPage', () => {
  const mockReset = vi.fn()
  const mockDecrement = vi.fn()

  beforeEach(() => {
    vi.mocked(NotificationsContextModule.useNotifications).mockReturnValue({
      unreadCount: 0,
      resetUnread: mockReset,
      decrementUnread: mockDecrement,
    })
    vi.spyOn(notificationsLib, 'markNotificationRead').mockResolvedValue(undefined)
    vi.spyOn(notificationsLib, 'markAllNotificationsRead').mockResolvedValue(undefined)
  })

  it('shows loading spinner then empty state when no notifications', async () => {
    vi.spyOn(notificationsLib, 'listNotifications').mockResolvedValue([])
    renderInRouter(<NotificationsPage />)
    expect(screen.getByText('progress_activity')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('No notifications yet')).toBeInTheDocument())
  })

  it('renders notification list with titles', async () => {
    vi.spyOn(notificationsLib, 'listNotifications').mockResolvedValue([
      MOCK_NOTIF_UNREAD,
      MOCK_NOTIF_READ,
    ])
    renderInRouter(<NotificationsPage />)
    await waitFor(() => expect(screen.getByText('Leave Request Approved')).toBeInTheDocument())
    expect(screen.getByText('Company Holiday')).toBeInTheDocument()
  })

  it('shows unread count and "Mark all as read" button only when unread exist', async () => {
    vi.spyOn(notificationsLib, 'listNotifications').mockResolvedValue([MOCK_NOTIF_UNREAD])
    renderInRouter(<NotificationsPage />)
    await waitFor(() => expect(screen.getByText('1 unread')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /mark all as read/i })).toBeInTheDocument()
  })

  it('does not show "Mark all as read" when all notifications are read', async () => {
    vi.spyOn(notificationsLib, 'listNotifications').mockResolvedValue([MOCK_NOTIF_READ])
    renderInRouter(<NotificationsPage />)
    await waitFor(() => expect(screen.getByText('Company Holiday')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /mark all as read/i })).not.toBeInTheDocument()
  })

  it('marks single notification as read and calls decrementUnread', async () => {
    vi.spyOn(notificationsLib, 'listNotifications').mockResolvedValue([MOCK_NOTIF_UNREAD])
    renderInRouter(<NotificationsPage />)
    await waitFor(() => expect(screen.getByText('Mark read')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Mark read'))
    await waitFor(() =>
      expect(notificationsLib.markNotificationRead).toHaveBeenCalledWith(MOCK_NOTIF_UNREAD.id),
    )
    expect(mockDecrement).toHaveBeenCalled()
  })

  it('marks all notifications as read and calls resetUnread', async () => {
    vi.spyOn(notificationsLib, 'listNotifications').mockResolvedValue([
      MOCK_NOTIF_UNREAD,
      { ...MOCK_NOTIF_UNREAD, id: 'n-3', title: 'New Announcement' },
    ])
    renderInRouter(<NotificationsPage />)
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /mark all as read/i })).toBeInTheDocument(),
    )
    fireEvent.click(screen.getByRole('button', { name: /mark all as read/i }))
    await waitFor(() => expect(notificationsLib.markAllNotificationsRead).toHaveBeenCalled())
    expect(mockReset).toHaveBeenCalled()
  })
})

// ─── NotificationsPage — payslip CTA (Phase 6) ───────────────────────────────

describe('NotificationsPage — payslip CTA', () => {
  const PAYSLIP_WITH_BODY: Notification = {
    id: 'ps-1',
    user_id: 'user-1',
    title: 'Your Payslip - June 2026',
    body: 'Your payslip from Payroll has arrived.',
    type: 'payslip',
    is_read: false,
    metadata: {
      from_email: 'payroll@company.com',
      from_name: 'Payroll Dept',
      subject: 'Your Payslip - June 2026',
      html_body: '<p>payslip content</p>',
      received_at: new Date().toISOString(),
    },
    created_at: new Date().toISOString(),
  }

  const PAYSLIP_NO_BODY: Notification = {
    ...PAYSLIP_WITH_BODY,
    id: 'ps-2',
    metadata: { from_email: 'payroll@company.com', subject: 'Payslip' },
  }

  beforeEach(() => {
    vi.mocked(NotificationsContextModule.useNotifications).mockReturnValue({
      unreadCount: 0,
      resetUnread: vi.fn(),
      decrementUnread: vi.fn(),
    })
  })

  it('shows "View payslip" CTA for payslip notification with html_body', async () => {
    vi.spyOn(notificationsLib, 'listNotifications').mockResolvedValue([PAYSLIP_WITH_BODY])
    renderInRouter(<NotificationsPage />)
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /view payslip/i })).toBeInTheDocument(),
    )
  })

  it('does not show "View payslip" CTA when payslip has no html_body', async () => {
    vi.spyOn(notificationsLib, 'listNotifications').mockResolvedValue([PAYSLIP_NO_BODY])
    renderInRouter(<NotificationsPage />)
    await waitFor(() =>
      expect(screen.getByText('Your Payslip - June 2026')).toBeInTheDocument(),
    )
    expect(screen.queryByRole('button', { name: /view payslip/i })).not.toBeInTheDocument()
  })

  it('does not show "View payslip" CTA for non-payslip notification', async () => {
    vi.spyOn(notificationsLib, 'listNotifications').mockResolvedValue([MOCK_NOTIF_UNREAD])
    renderInRouter(<NotificationsPage />)
    await waitFor(() =>
      expect(screen.getByText('Leave Request Approved')).toBeInTheDocument(),
    )
    expect(screen.queryByRole('button', { name: /view payslip/i })).not.toBeInTheDocument()
  })
})

// ─── AnnouncementsPage ───────────────────────────────────────────────────────

describe('AnnouncementsPage', () => {
  beforeEach(() => {
    vi.spyOn(announcementsLib, 'createAnnouncement').mockResolvedValue(undefined)
  })

  it('shows loading spinner then empty state when no announcements', async () => {
    vi.spyOn(announcementsLib, 'listAnnouncements').mockResolvedValue([])
    renderInRouter(<AnnouncementsPage />)
    expect(screen.getByText('progress_activity')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('No announcements yet')).toBeInTheDocument())
  })

  it('renders announcement list with title, body, and author', async () => {
    vi.spyOn(announcementsLib, 'listAnnouncements').mockResolvedValue([MOCK_ANNOUNCEMENT])
    renderInRouter(<AnnouncementsPage />)
    await waitFor(() => expect(screen.getByText('Year-End Party')).toBeInTheDocument())
    expect(
      screen.getByText('Join us for the year-end celebration on December 20.'),
    ).toBeInTheDocument()
    expect(screen.getByText(/HR Admin/)).toBeInTheDocument()
  })

  it('shows target_role badge when announcement targets a specific role', async () => {
    vi.spyOn(announcementsLib, 'listAnnouncements').mockResolvedValue([
      { ...MOCK_ANNOUNCEMENT, target_role: 'manager' },
    ])
    renderInRouter(<AnnouncementsPage />)
    await waitFor(() => expect(screen.getByText('manager')).toBeInTheDocument())
  })

  it('toggles new announcement form on button click', async () => {
    vi.spyOn(announcementsLib, 'listAnnouncements').mockResolvedValue([])
    renderInRouter(<AnnouncementsPage />)
    await waitFor(() => expect(screen.getByText('No announcements yet')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /new announcement/i }))
    expect(screen.getByLabelText(/title/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.queryByLabelText(/title/i)).not.toBeInTheDocument()
  })

  it('submits announcement and reloads list', async () => {
    vi.spyOn(announcementsLib, 'listAnnouncements')
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([MOCK_ANNOUNCEMENT])

    renderInRouter(<AnnouncementsPage />)
    await waitFor(() => expect(screen.getByText('No announcements yet')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /new announcement/i }))

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Year-End Party' } })
    fireEvent.change(screen.getByLabelText(/message/i), {
      target: { value: 'Join us for the year-end celebration.' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^post$/i }))

    await waitFor(() =>
      expect(announcementsLib.createAnnouncement).toHaveBeenCalledWith({
        title: 'Year-End Party',
        body: 'Join us for the year-end celebration.',
        target_role: null,
      }),
    )
    await waitFor(() => expect(screen.getByText('Year-End Party')).toBeInTheDocument())
  })
})
