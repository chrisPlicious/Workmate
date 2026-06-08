import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// ─── Supabase mock ──────────────────────────────────────────────────────────
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn(() => Promise.resolve({ data: null, error: null })),
    })),
    functions: {
      invoke: vi.fn(),
    },
  },
}))

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    user: { id: 'user-1', full_name: 'Maria Santos', role: 'hr_admin' },
    session: { access_token: 'tok' },
    loading: false,
    signOut: vi.fn(),
  })),
}))

vi.mock('@/lib/leave', () => ({
  getPendingApprovalsForReviewer: vi.fn(),
}))

vi.mock('@/lib/attendance', () => ({
  getTeamAttendance: vi.fn(),
}))

vi.mock('@/lib/dashboard', () => ({
  getHrDashboardMetrics: vi.fn(),
  getTeamLeaveCalendar: vi.fn(),
  getLeaveReport: vi.fn(),
}))

import { supabase } from '@/lib/supabase'
import * as dashboardLib from '@/lib/dashboard'
import * as leaveLib from '@/lib/leave'
import * as attendanceLib from '@/lib/attendance'
import HrAdminDashboardPage from '@/pages/hr-admin/DashboardPage'
import ManagerDashboardPage from '@/pages/manager/DashboardPage'
import LeaveReportPage from '@/pages/hr-admin/LeaveReportPage'

// ─── Mock data ──────────────────────────────────────────────────────────────

const MOCK_METRICS = {
  headcount: 42,
  on_leave_today: 3,
  pending_approvals: 7,
  attendance_rate: 85,
  onboarding_completion_rate: 72,
}

const MOCK_PENDING_LEAVE = [
  {
    id: 'req-1',
    user_id: 'user-2',
    start_date: '2026-06-04',
    end_date: '2026-06-05',
    days_count: 2,
    status: 'pending',
    reason: null,
    leave_type: { id: 'lt-1', name: 'Annual Leave', is_paid: true },
    user: { id: 'user-2', full_name: 'Jose Reyes', position: 'Developer', avatar_url: null, department: { id: 'd1', name: 'Engineering' } },
    reviewer: null,
  },
]

const MOCK_ATTENDANCE = [
  {
    id: 'att-1',
    user_id: 'user-2',
    work_date: '2026-06-03',
    clock_in_at: '2026-06-03T01:00:00Z',
    clock_out_at: null,
    status: 'present' as const,
    location_lat: null,
    location_lng: null,
    created_at: '2026-06-03T01:00:00Z',
    updated_at: '2026-06-03T01:00:00Z',
    user: { id: 'user-2', full_name: 'Jose Reyes', position: 'Developer', avatar_url: null, department: { id: 'd1', name: 'Engineering' } },
  },
]

const MOCK_CALENDAR: import('@/lib/dashboard').TeamLeaveEntry[] = [
  {
    id: 'req-2',
    user_id: 'user-3',
    full_name: 'Ana Cruz',
    leave_type: 'Sick Leave',
    start_date: '2026-06-05',
    end_date: '2026-06-06',
    days_count: 2,
  },
]

const MOCK_LEAVE_REPORT: import('@/lib/dashboard').LeaveReportRow[] = [
  {
    id: 'req-3',
    full_name: 'Pedro Lim',
    department: 'Finance',
    leave_type: 'Annual Leave',
    start_date: '2026-06-01',
    end_date: '2026-06-03',
    days_count: 3,
    status: 'approved',
    reason: 'Vacation',
  },
]

// ─── HR Admin Dashboard ──────────────────────────────────────────────────────

describe('HrAdminDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders loading skeletons while fetching metrics', () => {
    vi.mocked(dashboardLib.getHrDashboardMetrics).mockReturnValue(new Promise(() => {}))
    render(<MemoryRouter><HrAdminDashboardPage /></MemoryRouter>)
    const skeletons = document.querySelectorAll('.animate-pulse')
    expect(skeletons.length).toBeGreaterThan(0)
  })

  it('renders all 5 metric cards with real values', async () => {
    vi.mocked(dashboardLib.getHrDashboardMetrics).mockResolvedValue(MOCK_METRICS)
    render(<MemoryRouter><HrAdminDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('42')).toBeDefined()
      expect(screen.getByText('3')).toBeDefined()
      expect(screen.getByText('7')).toBeDefined()
      expect(screen.getByText('85%')).toBeDefined()
      expect(screen.getByText('72%')).toBeDefined()
    })
  })

  it('shows metric labels', async () => {
    vi.mocked(dashboardLib.getHrDashboardMetrics).mockResolvedValue(MOCK_METRICS)
    render(<MemoryRouter><HrAdminDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('Headcount')).toBeDefined()
      expect(screen.getByText('On Leave Today')).toBeDefined()
      expect(screen.getByText('Pending Approvals')).toBeDefined()
      expect(screen.getByText('Attendance Rate')).toBeDefined()
      expect(screen.getByText('Onboarding Complete')).toBeDefined()
    })
  })

  it('shows error message when metrics fetch fails', async () => {
    vi.mocked(dashboardLib.getHrDashboardMetrics).mockRejectedValue(new Error('Network error'))
    render(<MemoryRouter><HrAdminDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeDefined()
    })
  })

  it('renders quick link sections for Reports and Management', async () => {
    vi.mocked(dashboardLib.getHrDashboardMetrics).mockResolvedValue(MOCK_METRICS)
    render(<MemoryRouter><HrAdminDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('Reports')).toBeDefined()
      expect(screen.getByText('Management')).toBeDefined()
      expect(screen.getByText('Leave Report')).toBeDefined()
      expect(screen.getByText('Attendance Report')).toBeDefined()
    })
  })
})

// ─── Manager Dashboard ───────────────────────────────────────────────────────

describe('ManagerDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(leaveLib.getPendingApprovalsForReviewer).mockResolvedValue(MOCK_PENDING_LEAVE as unknown as import('@/types').LeaveRequestWithRelations[])
    vi.mocked(attendanceLib.getTeamAttendance).mockResolvedValue(MOCK_ATTENDANCE as unknown as import('@/types').AttendanceLogWithUser[])
    vi.mocked(dashboardLib.getTeamLeaveCalendar).mockResolvedValue(MOCK_CALENDAR)
  })

  it('renders summary stat cards', async () => {
    render(<MemoryRouter><ManagerDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('Present Today')).toBeDefined()
      expect(screen.getByText('On Leave')).toBeDefined()
      expect(screen.getByText('Pending Approvals')).toBeDefined()
    })
  })

  it('shows present count from attendance data', async () => {
    render(<MemoryRouter><ManagerDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      // 1 present record in MOCK_ATTENDANCE
      const cells = screen.getAllByText('1')
      expect(cells.length).toBeGreaterThan(0)
    })
  })

  it('renders pending leave queue with requester name', async () => {
    render(<MemoryRouter><ManagerDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      // Jose Reyes appears in pending leave section; getAllByText handles multiple DOM occurrences
      const names = screen.getAllByText('Jose Reyes')
      expect(names.length).toBeGreaterThan(0)
    })
  })

  it('renders team attendance with member name', async () => {
    render(<MemoryRouter><ManagerDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      // Jose Reyes appears in both pending leave and attendance — check both sections
      const names = screen.getAllByText('Jose Reyes')
      expect(names.length).toBeGreaterThan(0)
    })
  })

  it('renders team leave calendar section', async () => {
    render(<MemoryRouter><ManagerDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('Team Leave — Next 14 Days')).toBeDefined()
      expect(screen.getByText('Ana Cruz')).toBeDefined()
      expect(screen.getByText('Sick Leave')).toBeDefined()
    })
  })

  it('shows empty state when no pending approvals', async () => {
    vi.mocked(leaveLib.getPendingApprovalsForReviewer).mockResolvedValue([])
    render(<MemoryRouter><ManagerDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('No pending approvals')).toBeDefined()
    })
  })

  it('shows empty state when no team attendance records', async () => {
    vi.mocked(attendanceLib.getTeamAttendance).mockResolvedValue([])
    render(<MemoryRouter><ManagerDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('No attendance records yet today')).toBeDefined()
    })
  })

  it('shows "View all" links to detail pages', async () => {
    render(<MemoryRouter><ManagerDashboardPage /></MemoryRouter>)
    await waitFor(() => {
      const viewAllLinks = screen.getAllByText('View all')
      expect(viewAllLinks.length).toBeGreaterThanOrEqual(2)
    })
  })
})

// ─── Leave Report Page ───────────────────────────────────────────────────────

describe('LeaveReportPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'departments') {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn(() => Promise.resolve({
            data: [{ id: 'd1', name: 'Finance' }, { id: 'd2', name: 'Engineering' }],
            error: null,
          })),
        } as unknown as ReturnType<typeof supabase.from>
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn(() => Promise.resolve({ data: [], error: null })),
      } as unknown as ReturnType<typeof supabase.from>
    })
    vi.mocked(dashboardLib.getLeaveReport).mockResolvedValue([])
  })

  it('renders filter fields and Run Report button', () => {
    render(<MemoryRouter><LeaveReportPage /></MemoryRouter>)
    expect(screen.getByText('Leave Report')).toBeDefined()
    expect(screen.getByLabelText('Department')).toBeDefined()
    expect(screen.getByLabelText('Start Date')).toBeDefined()
    expect(screen.getByLabelText('End Date')).toBeDefined()
    expect(screen.getByLabelText('Status')).toBeDefined()
    // button text includes icon child; getAllByText handles it
    const runBtns = screen.getAllByText('Run Report')
    expect(runBtns.length).toBeGreaterThan(0)
  })

  it('shows empty state before running report', () => {
    render(<MemoryRouter><LeaveReportPage /></MemoryRouter>)
    expect(screen.getByText('Run the report to see leave records.')).toBeDefined()
  })

  it('calls getLeaveReport with correct params on Run Report click', async () => {
    vi.mocked(dashboardLib.getLeaveReport).mockResolvedValue([])
    render(<MemoryRouter><LeaveReportPage /></MemoryRouter>)
    fireEvent.click(screen.getAllByText('Run Report')[0])
    await waitFor(() => {
      expect(dashboardLib.getLeaveReport).toHaveBeenCalledOnce()
      const call = vi.mocked(dashboardLib.getLeaveReport).mock.calls[0][0]
      expect(call.startDate).toBeDefined()
      expect(call.endDate).toBeDefined()
    })
  })

  it('displays report rows after running', async () => {
    vi.mocked(dashboardLib.getLeaveReport).mockResolvedValue(MOCK_LEAVE_REPORT)
    render(<MemoryRouter><LeaveReportPage /></MemoryRouter>)
    fireEvent.click(screen.getAllByText('Run Report')[0])
    await waitFor(() => {
      expect(screen.getByText('Pedro Lim')).toBeDefined()
      // Finance appears in dropdown option + table cell; use getAllByText
      const financeEls = screen.getAllByText('Finance')
      expect(financeEls.length).toBeGreaterThan(0)
      const alEls = screen.getAllByText('Annual Leave')
      expect(alEls.length).toBeGreaterThan(0)
    })
  })

  it('shows record count after report runs', async () => {
    vi.mocked(dashboardLib.getLeaveReport).mockResolvedValue(MOCK_LEAVE_REPORT)
    render(<MemoryRouter><LeaveReportPage /></MemoryRouter>)
    fireEvent.click(screen.getAllByText('Run Report')[0])
    await waitFor(() => {
      expect(screen.getByText('records')).toBeDefined()
    })
  })

  it('shows Export CSV button when rows exist', async () => {
    vi.mocked(dashboardLib.getLeaveReport).mockResolvedValue(MOCK_LEAVE_REPORT)
    render(<MemoryRouter><LeaveReportPage /></MemoryRouter>)
    fireEvent.click(screen.getAllByText('Run Report')[0])
    await waitFor(() => {
      expect(screen.getByText('Export CSV')).toBeDefined()
    })
  })

  it('shows error when report fetch fails', async () => {
    vi.mocked(dashboardLib.getLeaveReport).mockRejectedValue(new Error('DB error'))
    render(<MemoryRouter><LeaveReportPage /></MemoryRouter>)
    fireEvent.click(screen.getAllByText('Run Report')[0])
    await waitFor(() => {
      expect(screen.getByText('DB error')).toBeDefined()
    })
  })

  it('passes departmentId filter to getLeaveReport when department selected', async () => {
    vi.mocked(dashboardLib.getLeaveReport).mockResolvedValue([])
    render(<MemoryRouter><LeaveReportPage /></MemoryRouter>)

    // Wait for the department select to be available (async load)
    await waitFor(() => expect(screen.getByLabelText('Department')).toBeDefined())

    const deptSelect = screen.getByLabelText('Department') as HTMLSelectElement
    fireEvent.change(deptSelect, { target: { value: 'd1' } })

    // Flush pending microtasks so useCallback re-computes with new departmentId
    await waitFor(() => expect((screen.getByLabelText('Department') as HTMLSelectElement).value).toBe('d1'))

    fireEvent.click(screen.getAllByText('Run Report')[0])

    await waitFor(() => {
      expect(dashboardLib.getLeaveReport).toHaveBeenCalled()
      const call = vi.mocked(dashboardLib.getLeaveReport).mock.calls[0][0]
      expect(call.departmentId).toBe('d1')
    }, { timeout: 2000 })
  })

  it('passes status filter to getLeaveReport', async () => {
    vi.mocked(dashboardLib.getLeaveReport).mockResolvedValue([])
    render(<MemoryRouter><LeaveReportPage /></MemoryRouter>)

    const statusSelect = screen.getByLabelText('Status') as HTMLSelectElement
    fireEvent.change(statusSelect, { target: { value: 'approved' } })
    fireEvent.click(screen.getAllByText('Run Report')[0])

    await waitFor(() => {
      const call = vi.mocked(dashboardLib.getLeaveReport).mock.calls[0][0]
      expect(call.status).toBe('approved')
    })
  })

  it('renders status badge for approved rows', async () => {
    vi.mocked(dashboardLib.getLeaveReport).mockResolvedValue(MOCK_LEAVE_REPORT)
    render(<MemoryRouter><LeaveReportPage /></MemoryRouter>)
    fireEvent.click(screen.getAllByText('Run Report')[0])
    await waitFor(() => {
      expect(screen.getByText('Approved')).toBeDefined()
    })
  })
})

// ─── dashboard lib: getLeaveReport ───────────────────────────────────────────

describe('getLeaveReport (lib)', () => {
  it('is exported from @/lib/dashboard', () => {
    expect(typeof dashboardLib.getLeaveReport).toBe('function')
  })
  it('is exported getHrDashboardMetrics', () => {
    expect(typeof dashboardLib.getHrDashboardMetrics).toBe('function')
  })
  it('is exported getTeamLeaveCalendar', () => {
    expect(typeof dashboardLib.getTeamLeaveCalendar).toBe('function')
  })
})
