import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Module-level mock for supabase used by AttendanceReportPage employee dropdown
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn(() => Promise.resolve({ data: [], error: null })),
    })),
  },
}))
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import * as AuthContextModule from '@/contexts/AuthContext'
import * as attendanceLib from '@/lib/attendance'
import type { UserProfile, AttendanceLog, AttendanceLogWithUser, CompanySettings } from '@/types'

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

const MOCK_SETTINGS: CompanySettings = {
  id: 'cs-1',
  timezone: 'Asia/Manila',
  attendance_cutoff_time: '09:00:00',
  gps_required: false,
  email_provider_config: null,
  payslip_sender_allowlist: [],
  ai_rate_limit_per_user_per_day: 50,
  updated_at: new Date().toISOString(),
}

const MOCK_LOG_CLOCKED_IN: AttendanceLog = {
  id: 'log-1',
  user_id: 'user-1',
  work_date: '2026-06-02',
  clock_in_at: '2026-06-02T01:00:00Z', // 09:00 Asia/Manila
  clock_out_at: null,
  status: 'present',
  location_lat: null,
  location_lng: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}

const MOCK_LOG_CLOCKED_OUT: AttendanceLog = {
  ...MOCK_LOG_CLOCKED_IN,
  clock_out_at: '2026-06-02T09:00:00Z', // 17:00 Asia/Manila
}

const MOCK_LOG_LATE: AttendanceLog = {
  ...MOCK_LOG_CLOCKED_IN,
  id: 'log-2',
  clock_in_at: '2026-06-02T03:00:00Z', // 11:00 Asia/Manila (after 09:00 cutoff)
  status: 'late',
}

const MOCK_LOG_ABSENT: AttendanceLog = {
  ...MOCK_LOG_CLOCKED_IN,
  id: 'log-3',
  clock_in_at: null,
  status: 'absent',
}

const MOCK_HISTORY: AttendanceLog[] = [MOCK_LOG_CLOCKED_OUT, MOCK_LOG_LATE, MOCK_LOG_ABSENT]

const MOCK_TEAM_LOGS: AttendanceLogWithUser[] = [
  {
    ...MOCK_LOG_CLOCKED_IN,
    user: {
      id: 'emp-1',
      full_name: 'Alice Smith',
      position: 'Designer',
      avatar_url: null,
      department: { id: 'dept-1', name: 'Design' },
    },
  },
  {
    ...MOCK_LOG_ABSENT,
    id: 'log-absent-emp2',
    user_id: 'emp-2',
    user: {
      id: 'emp-2',
      full_name: 'Bob Jones',
      position: 'Engineer',
      avatar_url: null,
      department: { id: 'dept-1', name: 'Design' },
    },
  },
]

afterEach(() => {
  vi.clearAllMocks()
})

// ─── formatTime unit tests ────────────────────────────────────────────────────

describe('formatTime', () => {
  const { formatTime } = attendanceLib

  it('returns — for null timestamp', () => {
    expect(formatTime(null, 'Asia/Manila')).toBe('—')
  })

  it('formats UTC timestamp in given timezone', () => {
    // 2026-06-02T01:00:00Z = 09:00 AM Asia/Manila
    const result = formatTime('2026-06-02T01:00:00Z', 'Asia/Manila')
    expect(result).toMatch(/9:00|09:00/)
  })
})

// ─── ClockPage ────────────────────────────────────────────────────────────────

describe('ClockPage', () => {
  beforeEach(() => {
    vi.spyOn(attendanceLib, 'getCompanySettings').mockResolvedValue(MOCK_SETTINGS)
    vi.spyOn(attendanceLib, 'getMyAttendanceHistory').mockResolvedValue(MOCK_HISTORY)
  })

  it('shows Clock In button when not yet clocked in', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(null)
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    // Use role query — avoids matching table header "Clock In"
    expect(await screen.findByRole('button', { name: /clock in/i })).toBeInTheDocument()
  })

  it('shows Clock Out button when clocked in but not out', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(MOCK_LOG_CLOCKED_IN)
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    expect(await screen.findByRole('button', { name: /clock out/i })).toBeInTheDocument()
  })

  it('shows "Done for today" when fully clocked out', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(MOCK_LOG_CLOCKED_OUT)
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    expect(await screen.findByText('Done for today.')).toBeInTheDocument()
  })

  it('shows absent message when auto-marked absent', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(MOCK_LOG_ABSENT)
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    expect(await screen.findByText('Marked absent for today.')).toBeInTheDocument()
  })

  it('shows Present status badge when clocked in on time', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(MOCK_LOG_CLOCKED_IN)
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    // "Present" may appear in today badge + history rows
    expect((await screen.findAllByText('Present')).length).toBeGreaterThanOrEqual(1)
  })

  it('shows Late status badge for late clock-in', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(MOCK_LOG_LATE)
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    // "Late" appears in today badge + history
    expect((await screen.findAllByText('Late')).length).toBeGreaterThanOrEqual(1)
  })

  it('shows cutoff time from company settings', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(null)
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    expect(await screen.findByText('09:00:00')).toBeInTheDocument()
  })

  it('shows GPS notice when gps_required is true', async () => {
    vi.spyOn(attendanceLib, 'getCompanySettings').mockResolvedValue({
      ...MOCK_SETTINGS,
      gps_required: true,
    })
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(null)
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    expect(await screen.findByText(/Location will be requested/)).toBeInTheDocument()
  })

  it('shows no GPS notice when gps_required is false', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(null)
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    expect(screen.queryByText(/Location will be requested/)).not.toBeInTheDocument()
  })

  it('renders recent attendance history table', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(null)
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    await screen.findByText('Recent Attendance')
    // History has Present, Late, Absent rows — all status labels appear
    expect(await screen.findByText('Late')).toBeInTheDocument()
    expect(await screen.findByText('Absent')).toBeInTheDocument()
  })

  it('shows empty state when no attendance history', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(null)
    vi.spyOn(attendanceLib, 'getMyAttendanceHistory').mockResolvedValue([])
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    expect(await screen.findByText('No attendance records yet.')).toBeInTheDocument()
  })

  it('shows error when clock-in fails', async () => {
    vi.spyOn(attendanceLib, 'getMyTodayLog').mockResolvedValue(null)
    vi.spyOn(attendanceLib, 'clockIn').mockRejectedValue(new Error('Already have an attendance record for today'))
    mockAuth('employee')
    const { default: ClockPage } = await import('@/pages/attendance/ClockPage')
    render(<MemoryRouter><ClockPage /></MemoryRouter>)

    fireEvent.click(await screen.findByRole('button', { name: /clock in/i }))

    await waitFor(() => {
      expect(screen.getByText('Already have an attendance record for today')).toBeInTheDocument()
    })
  })
})

// ─── TeamAttendancePage ───────────────────────────────────────────────────────

describe('TeamAttendancePage', () => {
  beforeEach(() => {
    vi.spyOn(attendanceLib, 'getTeamAttendance').mockResolvedValue(MOCK_TEAM_LOGS)
    vi.spyOn(attendanceLib, 'getCompanySettings').mockResolvedValue(MOCK_SETTINGS)
  })

  it('shows team attendance table for manager', async () => {
    mockAuth('manager')
    const { default: TeamAttendancePage } = await import('@/pages/attendance/TeamAttendancePage')
    render(<MemoryRouter><TeamAttendancePage /></MemoryRouter>)

    expect(await screen.findByText('Alice Smith')).toBeInTheDocument()
    expect(await screen.findByText('Bob Jones')).toBeInTheDocument()
  })

  it('shows status badges for each employee', async () => {
    mockAuth('manager')
    const { default: TeamAttendancePage } = await import('@/pages/attendance/TeamAttendancePage')
    render(<MemoryRouter><TeamAttendancePage /></MemoryRouter>)

    await screen.findByText('Alice Smith')
    // Alice is present, Bob is absent — both badges should appear
    expect(screen.getAllByText('Present').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Absent').length).toBeGreaterThanOrEqual(1)
  })

  it('shows summary status chips with counts', async () => {
    mockAuth('manager')
    const { default: TeamAttendancePage } = await import('@/pages/attendance/TeamAttendancePage')
    render(<MemoryRouter><TeamAttendancePage /></MemoryRouter>)

    await screen.findByText('Alice Smith')
    // Summary chip: "Present 1" and "Absent 1"
    const summaryChips = screen.getAllByText('1')
    expect(summaryChips.length).toBeGreaterThanOrEqual(2)
  })

  it('shows empty state when no records for the date', async () => {
    vi.spyOn(attendanceLib, 'getTeamAttendance').mockResolvedValue([])
    mockAuth('manager')
    const { default: TeamAttendancePage } = await import('@/pages/attendance/TeamAttendancePage')
    render(<MemoryRouter><TeamAttendancePage /></MemoryRouter>)

    expect(await screen.findByText('No attendance records for this date.')).toBeInTheDocument()
  })

  it('shows department for each team member', async () => {
    mockAuth('manager')
    const { default: TeamAttendancePage } = await import('@/pages/attendance/TeamAttendancePage')
    render(<MemoryRouter><TeamAttendancePage /></MemoryRouter>)

    await screen.findByText('Alice Smith')
    expect(screen.getAllByText('Design').length).toBeGreaterThanOrEqual(1)
  })

  it('renders date picker defaulting to today', async () => {
    mockAuth('manager')
    const { default: TeamAttendancePage } = await import('@/pages/attendance/TeamAttendancePage')
    render(<MemoryRouter><TeamAttendancePage /></MemoryRouter>)

    await screen.findByText('Team Attendance')
    const datePicker = screen.getByDisplayValue(/\d{4}-\d{2}-\d{2}/)
    expect(datePicker).toBeInTheDocument()
  })
})

// ─── AttendanceReportPage ─────────────────────────────────────────────────────

describe('AttendanceReportPage', () => {
  beforeEach(() => {
    vi.spyOn(attendanceLib, 'getCompanySettings').mockResolvedValue(MOCK_SETTINGS)
    vi.spyOn(attendanceLib, 'getAttendanceReport').mockResolvedValue([])
  })

  it('renders report filters for hr_admin', async () => {
    mockAuth('hr_admin')
    const { default: AttendanceReportPage } = await import('@/pages/hr-admin/AttendanceReportPage')
    render(<MemoryRouter><AttendanceReportPage /></MemoryRouter>)

    expect(await screen.findByText('Attendance Report')).toBeInTheDocument()
    expect(screen.getByText('Run Report')).toBeInTheDocument()
  })

  it('shows empty prompt state before running report', async () => {
    mockAuth('hr_admin')
    const { default: AttendanceReportPage } = await import('@/pages/hr-admin/AttendanceReportPage')
    render(<MemoryRouter><AttendanceReportPage /></MemoryRouter>)

    expect(await screen.findByText('Run the report to see attendance records.')).toBeInTheDocument()
  })

  it('shows results table after running report', async () => {
    vi.spyOn(attendanceLib, 'getAttendanceReport').mockResolvedValue([
      {
        ...MOCK_TEAM_LOGS[0],
        work_date: '2026-06-01',
      },
    ])
    mockAuth('hr_admin')
    const { default: AttendanceReportPage } = await import('@/pages/hr-admin/AttendanceReportPage')
    render(<MemoryRouter><AttendanceReportPage /></MemoryRouter>)

    fireEvent.click(await screen.findByText('Run Report'))

    await waitFor(() => {
      expect(screen.getByText('Alice Smith')).toBeInTheDocument()
      // "1 records" is split across <span>1</span> records — match partial text
      expect(screen.getByText(/records/)).toBeInTheDocument()
    })
  })

  it('shows Export CSV button when results are loaded', async () => {
    vi.spyOn(attendanceLib, 'getAttendanceReport').mockResolvedValue([MOCK_TEAM_LOGS[0]])
    mockAuth('hr_admin')
    const { default: AttendanceReportPage } = await import('@/pages/hr-admin/AttendanceReportPage')
    render(<MemoryRouter><AttendanceReportPage /></MemoryRouter>)

    fireEvent.click(await screen.findByText('Run Report'))

    expect(await screen.findByText('Export CSV')).toBeInTheDocument()
  })

  it('shows all employees option in dropdown', async () => {
    mockAuth('hr_admin')
    const { default: AttendanceReportPage } = await import('@/pages/hr-admin/AttendanceReportPage')
    render(<MemoryRouter><AttendanceReportPage /></MemoryRouter>)

    expect(await screen.findByRole('option', { name: 'All employees' })).toBeInTheDocument()
  })
})
