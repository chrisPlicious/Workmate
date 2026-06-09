import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import * as AuthContextModule from '@/contexts/AuthContext'
import * as leaveLib from '@/lib/leave'
import type { UserProfile, LeaveType, LeaveBalanceWithType, LeaveRequestWithRelations } from '@/types'

// ─── Helpers ────────────────────────────────────────────────────────────────

function mockUser(role: UserProfile['role']): UserProfile {
  return {
    id: 'user-1',
    email: 'user@test.com',
    full_name: 'Test User',
    role,
    department_id: null,
    manager_id: null,
    position: 'Tester',
    phone: null,
    avatar_url: null,
    hire_date: null,
    birthday: null,
    is_active: true,
    deleted_at: null,
    web_push_subscription: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
}

function mockAuth(role: UserProfile['role']) {
  vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
    session: { user: { id: 'user-1' } } as never,
    user: mockUser(role),
    loading: false,
    signIn: vi.fn(),
    signOut: vi.fn(),
  })
}

const MOCK_LEAVE_TYPES: LeaveType[] = [
  {
    id: 'lt-1',
    name: 'Vacation Leave',
    max_hours_per_year: 73,
    is_paid: true,
    allows_half_day: true,
    requires_attachment: false,
    is_active: true,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'lt-2',
    name: 'Sick Leave',
    max_hours_per_year: 36,
    is_paid: true,
    allows_half_day: true,
    requires_attachment: true,
    is_active: true,
    created_at: '',
    updated_at: '',
  },
]

const MOCK_BALANCES: LeaveBalanceWithType[] = [
  {
    id: 'bal-1',
    user_id: 'user-1',
    leave_type_id: 'lt-1',
    year: 2026,
    entitled_hours: 73,
    used_hours: 27,
    pending_hours: 9,
    leave_type: { id: 'lt-1', name: 'Vacation Leave', is_paid: true },
  },
  {
    id: 'bal-2',
    user_id: 'user-1',
    leave_type_id: 'lt-2',
    year: 2026,
    entitled_hours: 36,
    used_hours: 36,
    pending_hours: 0,
    leave_type: { id: 'lt-2', name: 'Sick Leave', is_paid: true },
  },
]

const MOCK_REQUESTS: LeaveRequestWithRelations[] = [
  {
    id: 'req-1',
    user_id: 'user-1',
    leave_type_id: 'lt-1',
    start_date: '2026-07-01',
    end_date: '2026-07-03',
    hours_requested: 24,
    is_half_day: false,
    reason: 'Family trip',
    attachment_url: null,
    status: 'pending',
    reviewer_comment: null,
    reviewed_by: null,
    reviewed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    leave_type: { id: 'lt-1', name: 'Vacation Leave', is_paid: true },
    user: null,
    reviewer: null,
  },
  {
    id: 'req-2',
    user_id: 'user-1',
    leave_type_id: 'lt-2',
    start_date: '2026-06-10',
    end_date: '2026-06-10',
    hours_requested: 8,
    is_half_day: false,
    reason: 'Not feeling well',
    attachment_url: null,
    status: 'approved',
    reviewer_comment: 'Approved. Get well soon.',
    reviewed_by: 'mgr-1',
    reviewed_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    leave_type: { id: 'lt-2', name: 'Sick Leave', is_paid: true },
    user: null,
    reviewer: { id: 'mgr-1', full_name: 'Manager One' },
  },
]

afterEach(() => {
  vi.clearAllMocks()
})

// ─── calculateLeaveHours unit tests ─────────────────────────────────────────

describe('calculateLeaveHours', () => {
  const { calculateLeaveHours } = leaveLib

  it('counts 8h per business day', () => {
    // 2026-06-01 is Monday; 2026-06-05 is Friday → 5 days = 40h
    expect(calculateLeaveHours('2026-06-01', '2026-06-05', false, [])).toBe(40)
  })

  it('excludes weekends', () => {
    // 2026-06-01 Mon to 2026-06-07 Sun → 5 business days = 40h
    expect(calculateLeaveHours('2026-06-01', '2026-06-07', false, [])).toBe(40)
  })

  it('excludes holidays', () => {
    // 5 business days minus 1 holiday = 32h
    expect(calculateLeaveHours('2026-06-01', '2026-06-05', false, ['2026-06-03'])).toBe(32)
  })

  it('returns 4h for half-day regardless of range', () => {
    expect(calculateLeaveHours('2026-06-01', '2026-06-01', true, [])).toBe(4)
  })

  it('returns 0 for weekend-only range', () => {
    // 2026-06-06 Sat, 2026-06-07 Sun
    expect(calculateLeaveHours('2026-06-06', '2026-06-07', false, [])).toBe(0)
  })

  it('returns 0 for holiday-only business day', () => {
    expect(calculateLeaveHours('2026-06-12', '2026-06-12', false, ['2026-06-12'])).toBe(0)
  })
})

// ─── LeaveHistoryPage ────────────────────────────────────────────────────────

describe('LeaveHistoryPage', () => {
  beforeEach(() => {
    vi.spyOn(leaveLib, 'getMyLeaveRequests').mockResolvedValue(MOCK_REQUESTS)
    vi.spyOn(leaveLib, 'getMyBalances').mockResolvedValue(MOCK_BALANCES)
  })

  it('renders balance cards with entitled/used/pending/balance columns', async () => {
    mockAuth('employee')
    const { default: LeaveHistoryPage } = await import('@/pages/leave/LeaveHistoryPage')
    render(<MemoryRouter><LeaveHistoryPage /></MemoryRouter>)

    // Balance = 73 - 27 - 9 = 37; check specific numeric values in balance card
    expect(await screen.findByText('37.000')).toBeInTheDocument()
    expect(await screen.findByText('73.000')).toBeInTheDocument() // entitled
    expect(await screen.findByText('27.000')).toBeInTheDocument() // used
    expect(await screen.findByText('9.000')).toBeInTheDocument()  // pending
  })

  it('renders request history table', async () => {
    mockAuth('employee')
    const { default: LeaveHistoryPage } = await import('@/pages/leave/LeaveHistoryPage')
    render(<MemoryRouter><LeaveHistoryPage /></MemoryRouter>)

    expect(await screen.findByText('Family trip')).toBeInTheDocument()
    expect(await screen.findByText('Not feeling well')).toBeInTheDocument()
    // Status badges exist in table (column header "Pending" also exists in balance cards — use findAll)
    expect((await screen.findAllByText('Pending')).length).toBeGreaterThanOrEqual(1)
    expect((await screen.findAllByText('Approved')).length).toBeGreaterThanOrEqual(1)
  })

  it('shows empty state when no balances', async () => {
    vi.spyOn(leaveLib, 'getMyBalances').mockResolvedValue([])
    mockAuth('employee')
    const { default: LeaveHistoryPage } = await import('@/pages/leave/LeaveHistoryPage')
    render(<MemoryRouter><LeaveHistoryPage /></MemoryRouter>)

    expect(await screen.findByText('No leave balances set up yet.')).toBeInTheDocument()
  })

  it('shows empty state when no requests', async () => {
    vi.spyOn(leaveLib, 'getMyLeaveRequests').mockResolvedValue([])
    mockAuth('employee')
    const { default: LeaveHistoryPage } = await import('@/pages/leave/LeaveHistoryPage')
    render(<MemoryRouter><LeaveHistoryPage /></MemoryRouter>)

    expect(await screen.findByText('No leave requests yet.')).toBeInTheDocument()
  })

  it('shows cancel button only for pending requests', async () => {
    mockAuth('employee')
    const { default: LeaveHistoryPage } = await import('@/pages/leave/LeaveHistoryPage')
    render(<MemoryRouter><LeaveHistoryPage /></MemoryRouter>)

    await screen.findByText('Family trip')
    const cancelBtns = screen.getAllByText('Cancel')
    // Only 1 pending request → 1 Cancel button (the other request is approved)
    expect(cancelBtns.length).toBe(1)
  })
})

// ─── LeaveApplicationPage ────────────────────────────────────────────────────

describe('LeaveApplicationPage', () => {
  beforeEach(() => {
    vi.spyOn(leaveLib, 'listLeaveTypes').mockResolvedValue(MOCK_LEAVE_TYPES)
    vi.spyOn(leaveLib, 'getMyBalances').mockResolvedValue(MOCK_BALANCES)
    vi.spyOn(leaveLib, 'listHolidays').mockResolvedValue([])
  })

  it('renders leave type dropdown', async () => {
    mockAuth('employee')
    const { default: LeaveApplicationPage } = await import('@/pages/leave/LeaveApplicationPage')
    render(<MemoryRouter><LeaveApplicationPage /></MemoryRouter>)

    expect(await screen.findByText('Apply for Leave')).toBeInTheDocument()
    // Use role-based query to target option elements specifically
    expect(await screen.findByRole('option', { name: 'Vacation Leave' })).toBeInTheDocument()
    expect(await screen.findByRole('option', { name: 'Sick Leave' })).toBeInTheDocument()
  })

  it('shows balance sidebar after selecting leave type', async () => {
    mockAuth('employee')
    const { default: LeaveApplicationPage } = await import('@/pages/leave/LeaveApplicationPage')
    render(<MemoryRouter><LeaveApplicationPage /></MemoryRouter>)

    // Wait for dropdown to load (option element is unambiguous)
    await screen.findByRole('option', { name: 'Vacation Leave' })
    const select = screen.getByRole('combobox')
    fireEvent.change(select, { target: { value: 'lt-1' } })

    await waitFor(() => {
      // highlight card renders "37.000" in its own <span> (no "h" suffix — exact match is unambiguous)
      expect(screen.getByText('37.000')).toBeInTheDocument()
    })
  })

  it('submit button disabled when no working hours', async () => {
    mockAuth('employee')
    const { default: LeaveApplicationPage } = await import('@/pages/leave/LeaveApplicationPage')
    render(<MemoryRouter><LeaveApplicationPage /></MemoryRouter>)

    await screen.findByText('Submit Request')
    const submitBtn = screen.getByRole('button', { name: /submit request/i })
    expect(submitBtn).toBeDisabled()
  })
})

// ─── LeaveApprovalsPage ───────────────────────────────────────────────────────

describe('LeaveApprovalsPage', () => {
  const PENDING_REQUEST: LeaveRequestWithRelations = {
    ...MOCK_REQUESTS[0],
    user: {
      id: 'emp-1',
      full_name: 'Alice Smith',
      position: 'Designer',
      avatar_url: null,
      department: { id: 'dept-1', name: 'Design' },
    },
  }

  it('denies access for employee role', async () => {
    mockAuth('employee')
    vi.spyOn(leaveLib, 'getPendingApprovalsForReviewer').mockResolvedValue([])
    const { default: LeaveApprovalsPage } = await import('@/pages/leave/LeaveApprovalsPage')
    render(<MemoryRouter><LeaveApprovalsPage /></MemoryRouter>)

    expect(await screen.findByText('Access denied.')).toBeInTheDocument()
  })

  it('shows pending requests for manager', async () => {
    mockAuth('manager')
    vi.spyOn(leaveLib, 'getPendingApprovalsForReviewer').mockResolvedValue([PENDING_REQUEST])
    const { default: LeaveApprovalsPage } = await import('@/pages/leave/LeaveApprovalsPage')
    render(<MemoryRouter><LeaveApprovalsPage /></MemoryRouter>)

    expect(await screen.findByText('Alice Smith')).toBeInTheDocument()
    expect(await screen.findByText('1 pending')).toBeInTheDocument()
  })

  it('shows empty state when no pending requests', async () => {
    mockAuth('manager')
    vi.spyOn(leaveLib, 'getPendingApprovalsForReviewer').mockResolvedValue([])
    const { default: LeaveApprovalsPage } = await import('@/pages/leave/LeaveApprovalsPage')
    render(<MemoryRouter><LeaveApprovalsPage /></MemoryRouter>)

    expect(await screen.findByText('All caught up!')).toBeInTheDocument()
  })

  it('opens review modal on Review click', async () => {
    mockAuth('manager')
    vi.spyOn(leaveLib, 'getPendingApprovalsForReviewer').mockResolvedValue([PENDING_REQUEST])
    const { default: LeaveApprovalsPage } = await import('@/pages/leave/LeaveApprovalsPage')
    render(<MemoryRouter><LeaveApprovalsPage /></MemoryRouter>)

    fireEvent.click(await screen.findByText('Review'))

    await waitFor(() => {
      expect(screen.getByText('Review Leave Request')).toBeInTheDocument()
      expect(screen.getByText('Approve')).toBeInTheDocument()
      expect(screen.getByText('Reject')).toBeInTheDocument()
    })
  })
})

// ─── LeaveTypesPage ───────────────────────────────────────────────────────────

describe('LeaveTypesPage', () => {
  beforeEach(() => {
    vi.spyOn(leaveLib, 'listLeaveTypes').mockResolvedValue(MOCK_LEAVE_TYPES)
  })

  it('renders leave types table for hr_admin', async () => {
    mockAuth('hr_admin')
    const { default: LeaveTypesPage } = await import('@/pages/hr-admin/LeaveTypesPage')
    render(<MemoryRouter><LeaveTypesPage /></MemoryRouter>)

    expect(await screen.findByText('Leave Types')).toBeInTheDocument()
    expect(await screen.findByText('Vacation Leave')).toBeInTheDocument()
    expect(await screen.findByText('73.000h')).toBeInTheDocument()
  })

  it('denies access for employee role', async () => {
    mockAuth('employee')
    const { default: LeaveTypesPage } = await import('@/pages/hr-admin/LeaveTypesPage')
    render(<MemoryRouter><LeaveTypesPage /></MemoryRouter>)

    expect(await screen.findByText('Access denied.')).toBeInTheDocument()
  })

  it('opens new leave type modal', async () => {
    mockAuth('hr_admin')
    const { default: LeaveTypesPage } = await import('@/pages/hr-admin/LeaveTypesPage')
    render(<MemoryRouter><LeaveTypesPage /></MemoryRouter>)

    fireEvent.click(await screen.findByText('Add Type'))

    await waitFor(() => {
      expect(screen.getByText('New Leave Type')).toBeInTheDocument()
    })
  })

  it('opens edit modal on Edit click', async () => {
    mockAuth('hr_admin')
    const { default: LeaveTypesPage } = await import('@/pages/hr-admin/LeaveTypesPage')
    render(<MemoryRouter><LeaveTypesPage /></MemoryRouter>)

    const editBtns = await screen.findAllByText('Edit')
    fireEvent.click(editBtns[0])

    await waitFor(() => {
      expect(screen.getByText('Edit Leave Type')).toBeInTheDocument()
    })
  })
})
