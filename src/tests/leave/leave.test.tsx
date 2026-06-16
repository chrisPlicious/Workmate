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
    date_direction: 'future',
    min_advance_days: 3,
    requires_credits: true,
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
    date_direction: 'past',
    min_advance_days: 0,
    requires_credits: true,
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
    start_time: '08:00',
    end_time: '17:00',
    reason: 'Family trip',
    attachment_url: null,
    status: 'pending_checker1',
    checker1_by: null,
    checker1_at: null,
    checker1_comment: null,
    checker2_by: null,
    checker2_at: null,
    checker2_comment: null,
    reviewer_comment: null,
    reviewed_by: null,
    reviewed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    leave_type: { id: 'lt-1', name: 'Vacation Leave', is_paid: true },
    user: null,
    reviewer: null,
    checker1: null,
    checker2: null,
  },
  {
    id: 'req-2',
    user_id: 'user-1',
    leave_type_id: 'lt-2',
    start_date: '2026-06-10',
    end_date: '2026-06-10',
    hours_requested: 8,
    is_half_day: false,
    start_time: '08:00',
    end_time: '17:00',
    reason: 'Not feeling well',
    attachment_url: null,
    status: 'approved',
    checker1_by: null,
    checker1_at: null,
    checker1_comment: null,
    checker2_by: null,
    checker2_at: null,
    checker2_comment: null,
    reviewer_comment: 'Approved. Get well soon.',
    reviewed_by: 'mgr-1',
    reviewed_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    leave_type: { id: 'lt-2', name: 'Sick Leave', is_paid: true },
    user: null,
    reviewer: { id: 'mgr-1', full_name: 'Manager One' },
    checker1: null,
    checker2: null,
  },
]

afterEach(() => {
  vi.clearAllMocks()
})

// ─── calculateLeaveHours unit tests ─────────────────────────────────────────

describe('calculateLeaveHours', () => {
  const { calculateLeaveHours } = leaveLib

  // Lunch deduction cases (single working day)
  it('08:00–17:00 → 8h (9h raw minus 1h lunch, clamped to 8)', () => {
    // 2026-06-01 is Monday
    expect(calculateLeaveHours('2026-06-01', '2026-06-01', '08:00', '17:00', [])).toBe(8)
  })

  it('08:00–12:00 → 4h (no lunch overlap)', () => {
    expect(calculateLeaveHours('2026-06-01', '2026-06-01', '08:00', '12:00', [])).toBe(4)
  })

  it('13:00–17:00 → 4h (no lunch overlap)', () => {
    expect(calculateLeaveHours('2026-06-01', '2026-06-01', '13:00', '17:00', [])).toBe(4)
  })

  it('08:00–14:00 → 5h (6h raw minus 1h lunch)', () => {
    expect(calculateLeaveHours('2026-06-01', '2026-06-01', '08:00', '14:00', [])).toBe(5)
  })

  // Multi-day multiplication
  it('counts per_day × working days over a week', () => {
    // 2026-06-01 Mon to 2026-06-05 Fri → 5 working days; 13:00–17:00 = 4h/day (no lunch overlap) → 20h
    expect(calculateLeaveHours('2026-06-01', '2026-06-05', '13:00', '17:00', [])).toBe(20)
  })

  it('excludes weekends', () => {
    // 2026-06-01 Mon to 2026-06-07 Sun → 5 working days; 08:00–17:00 → 8h/day = 40h
    expect(calculateLeaveHours('2026-06-01', '2026-06-07', '08:00', '17:00', [])).toBe(40)
  })

  it('excludes holidays', () => {
    // 5 working days minus 1 holiday = 4 days; 08:00–17:00 → 8h each = 32h
    expect(calculateLeaveHours('2026-06-01', '2026-06-05', '08:00', '17:00', ['2026-06-03'])).toBe(32)
  })

  it('returns 0 for weekend-only range', () => {
    // 2026-06-06 Sat, 2026-06-07 Sun
    expect(calculateLeaveHours('2026-06-06', '2026-06-07', '08:00', '17:00', [])).toBe(0)
  })

  it('returns 0 for holiday-only business day', () => {
    expect(calculateLeaveHours('2026-06-12', '2026-06-12', '08:00', '17:00', ['2026-06-12'])).toBe(0)
  })

  it('returns 0 when end_time <= start_time', () => {
    expect(calculateLeaveHours('2026-06-01', '2026-06-01', '17:00', '08:00', [])).toBe(0)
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

  it('shows withdraw button only for in-flight requests', async () => {
    mockAuth('employee')
    const { default: LeaveHistoryPage } = await import('@/pages/leave/LeaveHistoryPage')
    render(<MemoryRouter><LeaveHistoryPage /></MemoryRouter>)

    await screen.findByText('Family trip')
    const withdrawBtns = screen.getAllByText('Withdraw')
    // Only 1 in-flight request (pending_checker1) → 1 Withdraw button (the other is approved)
    expect(withdrawBtns.length).toBe(1)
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

    const submitBtn = await screen.findByRole('button', { name: /save/i })
    expect(submitBtn).toBeDisabled()
  })

  it('renders Start Time and End Time inputs with defaults', async () => {
    mockAuth('employee')
    const { default: LeaveApplicationPage } = await import('@/pages/leave/LeaveApplicationPage')
    render(<MemoryRouter><LeaveApplicationPage /></MemoryRouter>)

    await screen.findByText('Apply for Leave')
    const timeInputs = screen.getAllByDisplayValue(/^\d{2}:\d{2}$/)
    // Default values 08:00 and 17:00
    expect(timeInputs.some((el) => (el as HTMLInputElement).value === '08:00')).toBe(true)
    expect(timeInputs.some((el) => (el as HTMLInputElement).value === '17:00')).toBe(true)
  })

  it('does not render half-day checkbox', async () => {
    mockAuth('employee')
    const { default: LeaveApplicationPage } = await import('@/pages/leave/LeaveApplicationPage')
    render(<MemoryRouter><LeaveApplicationPage /></MemoryRouter>)

    await screen.findByText('Apply for Leave')
    expect(screen.queryByText(/half-day/i)).not.toBeInTheDocument()
  })

  it('Start Date min reflects future direction for Vacation Leave', async () => {
    mockAuth('employee')
    const { default: LeaveApplicationPage } = await import('@/pages/leave/LeaveApplicationPage')
    render(<MemoryRouter><LeaveApplicationPage /></MemoryRouter>)

    await screen.findByRole('option', { name: 'Vacation Leave' })
    const select = screen.getByRole('combobox')
    fireEvent.change(select, { target: { value: 'lt-1' } }) // Vacation Leave, direction='future'

    await waitFor(() => {
      const d = new Date()
      d.setDate(d.getDate() + 3) // min_advance_days: 3 for Vacation Leave
      const expectedMin = d.toISOString().slice(0, 10)
      const dateInputs = screen.getAllByDisplayValue('')
      // Find the start date input (has min = today + advance days for future direction)
      const startDateInput = dateInputs.find(
        (el) => el.getAttribute('type') === 'date' && el.getAttribute('min') === expectedMin
      )
      expect(startDateInput).toBeDefined()
    })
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
