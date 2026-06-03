import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// ─── Supabase mock ─────────────────────────────────────────────────────────────
const mockSingle = vi.fn()
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: mockSingle,
    })),
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })),
      unsubscribe: vi.fn(),
    })),
  },
}))

vi.mock('@/lib/notifications', () => ({
  markNotificationRead: vi.fn().mockResolvedValue(undefined),
  listNotifications: vi.fn().mockResolvedValue([]),
  getUnreadCount: vi.fn().mockResolvedValue(0),
  markAllNotificationsRead: vi.fn().mockResolvedValue(undefined),
  subscribeToNotifications: vi.fn(() => ({ unsubscribe: vi.fn() })),
}))

import * as notificationsLib from '@/lib/notifications'
import PayslipViewerPage from '@/pages/payslip/PayslipViewerPage'
import type { Notification } from '@/types'

// ─── Mock data ─────────────────────────────────────────────────────────────────

const PAYSLIP_NOTIF: Notification = {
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
    html_body: '<h1>Payslip</h1><p>Employee: John Doe</p>',
    received_at: '2026-06-03T05:00:00.000Z',
  },
  created_at: '2026-06-03T05:00:00.000Z',
}

const PAYSLIP_NO_BODY: Notification = {
  ...PAYSLIP_NOTIF,
  id: 'ps-2',
  metadata: {
    from_email: 'payroll@company.com',
    from_name: 'Payroll Dept',
    subject: 'Payslip',
    received_at: '2026-06-03T05:00:00.000Z',
  },
}

const LEAVE_NOTIF: Notification = {
  id: 'n-1',
  user_id: 'user-1',
  title: 'Leave Approved',
  body: 'Your leave was approved.',
  type: 'leave',
  is_read: false,
  metadata: null,
  created_at: '2026-06-03T05:00:00.000Z',
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

function renderViewer(notificationId: string) {
  return render(
    <MemoryRouter initialEntries={[`/payslip/${notificationId}`]}>
      <Routes>
        <Route path="/payslip/:notificationId" element={<PayslipViewerPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

// ─── PayslipViewerPage ─────────────────────────────────────────────────────────

describe('PayslipViewerPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows loading spinner initially', () => {
    mockSingle.mockReturnValue(new Promise(() => {})) // never resolves
    renderViewer('ps-1')
    expect(screen.getByText('progress_activity')).toBeInTheDocument()
  })

  it('renders payslip metadata after load', async () => {
    mockSingle.mockResolvedValue({ data: PAYSLIP_NOTIF, error: null })
    renderViewer('ps-1')
    await waitFor(() =>
      expect(screen.getByText('Your Payslip - June 2026')).toBeInTheDocument(),
    )
    expect(screen.getByText(/Payroll Dept/)).toBeInTheDocument()
    expect(screen.getByText(/payroll@company\.com/)).toBeInTheDocument()
  })

  it('renders sandboxed iframe with payslip HTML', async () => {
    mockSingle.mockResolvedValue({ data: PAYSLIP_NOTIF, error: null })
    renderViewer('ps-1')
    await waitFor(() => expect(screen.getByTitle('Payslip content')).toBeInTheDocument())
    const iframe = screen.getByTitle('Payslip content')
    expect(iframe.getAttribute('sandbox')).toBe('')
    expect(iframe.getAttribute('referrerpolicy')).toBe('no-referrer')
  })

  it('marks notification as read on load when unread', async () => {
    mockSingle.mockResolvedValue({ data: PAYSLIP_NOTIF, error: null })
    renderViewer('ps-1')
    await waitFor(() =>
      expect(notificationsLib.markNotificationRead).toHaveBeenCalledWith('ps-1'),
    )
  })

  it('does not call markNotificationRead when already read', async () => {
    mockSingle.mockResolvedValue({ data: { ...PAYSLIP_NOTIF, is_read: true }, error: null })
    renderViewer('ps-1')
    await waitFor(() => expect(screen.getByText('Your Payslip - June 2026')).toBeInTheDocument())
    expect(notificationsLib.markNotificationRead).not.toHaveBeenCalled()
  })

  it('shows empty state when payslip has no html_body', async () => {
    mockSingle.mockResolvedValue({ data: PAYSLIP_NO_BODY, error: null })
    renderViewer('ps-2')
    await waitFor(() =>
      expect(screen.getByText('No payslip content available')).toBeInTheDocument(),
    )
    expect(screen.queryByTitle('Payslip content')).not.toBeInTheDocument()
  })

  it('shows error when notification not found', async () => {
    mockSingle.mockResolvedValue({ data: null, error: { message: 'Not found' } })
    renderViewer('missing-id')
    await waitFor(() => expect(screen.getByText('Payslip not found')).toBeInTheDocument())
  })

  it('shows error when notification is not payslip type', async () => {
    mockSingle.mockResolvedValue({ data: LEAVE_NOTIF, error: null })
    renderViewer('n-1')
    await waitFor(() =>
      expect(screen.getByText('This notification is not a payslip')).toBeInTheDocument(),
    )
  })

  it('renders back button', async () => {
    mockSingle.mockResolvedValue({ data: PAYSLIP_NOTIF, error: null })
    renderViewer('ps-1')
    await waitFor(() => expect(screen.getByRole('button', { name: /go back/i })).toBeInTheDocument())
  })

  it('shows Payslip Viewer heading', async () => {
    mockSingle.mockResolvedValue({ data: PAYSLIP_NOTIF, error: null })
    renderViewer('ps-1')
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Payslip Viewer' })).toBeInTheDocument())
  })
})

// ─── HTML sanitizer (tested via iframe srcDoc content) ────────────────────────

describe('PayslipViewerPage — iframe CSP', () => {
  it('iframe srcDoc contains CSP meta tag', async () => {
    mockSingle.mockResolvedValue({ data: PAYSLIP_NOTIF, error: null })
    renderViewer('ps-1')
    await waitFor(() => expect(screen.getByTitle('Payslip content')).toBeInTheDocument())
    const iframe = screen.getByTitle('Payslip content') as HTMLIFrameElement
    expect(iframe.getAttribute('srcdoc')).toContain('Content-Security-Policy')
    expect(iframe.getAttribute('srcdoc')).toContain("default-src 'none'")
  })
})
