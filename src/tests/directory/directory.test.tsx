import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import * as AuthContextModule from '@/contexts/AuthContext'
import * as directoryLib from '@/lib/directory'
import type { UserProfile } from '@/types'

function mockUser(role: UserProfile['role']): UserProfile {
  return {
    id: 'current-user-id',
    email: 'user@test.com',
    full_name: 'Current User',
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

afterEach(() => {
  vi.clearAllMocks()
})

const MOCK_EMPLOYEE = {
  ...mockUser('employee'),
  id: 'emp-1',
  full_name: 'Alice Smith',
  email: 'alice@test.com',
  position: 'Designer',
  department: { id: 'dept-1', name: 'Design' },
  manager: null,
}

const MOCK_RESULT = { users: [MOCK_EMPLOYEE], total: 1 }
const MOCK_DEPTS = [{ id: 'dept-1', name: 'Design', manager_id: null, created_at: '', updated_at: '' }]

describe('DirectoryPage', () => {
  beforeEach(() => {
    vi.spyOn(directoryLib, 'listUsers').mockResolvedValue(MOCK_RESULT as never)
    vi.spyOn(directoryLib, 'listDepartments').mockResolvedValue(MOCK_DEPTS)
  })

  it('renders employee cards', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('employee'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: DirectoryPage } = await import('@/pages/directory/DirectoryPage')
    render(
      <MemoryRouter>
        <DirectoryPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Employee Directory')).toBeInTheDocument()
    expect(await screen.findByText('Alice Smith')).toBeInTheDocument()
    expect(await screen.findByText('Designer')).toBeInTheDocument()
    // "Design" appears in both the filter pill and the card department badge
    expect((await screen.findAllByText('Design')).length).toBeGreaterThanOrEqual(1)
  })

  it('shows Add Employee and Departments buttons only for hr_admin', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('hr_admin'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: DirectoryPage } = await import('@/pages/directory/DirectoryPage')
    render(
      <MemoryRouter>
        <DirectoryPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Add Employee')).toBeInTheDocument()
    expect(await screen.findByText('Departments')).toBeInTheDocument()
  })

  it('hides Add Employee button for employee role', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('employee'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: DirectoryPage } = await import('@/pages/directory/DirectoryPage')
    render(
      <MemoryRouter>
        <DirectoryPage />
      </MemoryRouter>,
    )

    await screen.findByText('Alice Smith')
    expect(screen.queryByText('Add Employee')).not.toBeInTheDocument()
  })

  it('shows empty state when no employees found', async () => {
    vi.spyOn(directoryLib, 'listUsers').mockResolvedValue({ users: [], total: 0 })
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('employee'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: DirectoryPage } = await import('@/pages/directory/DirectoryPage')
    render(
      <MemoryRouter>
        <DirectoryPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('No employees found')).toBeInTheDocument()
  })

  it('department filter pills render from listDepartments', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('employee'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: DirectoryPage } = await import('@/pages/directory/DirectoryPage')
    render(
      <MemoryRouter>
        <DirectoryPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('All Departments')).toBeInTheDocument()
    expect((await screen.findAllByText('Design')).length).toBeGreaterThanOrEqual(1)
  })
})

describe('ProfilePage', () => {
  it('renders profile skeleton while loading', async () => {
    // getUser never resolves — component stays in loading state
    vi.spyOn(directoryLib, 'getUser').mockReturnValue(new Promise(() => {}))

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('employee'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: ProfilePage } = await import('@/pages/directory/ProfilePage')
    render(
      <MemoryRouter initialEntries={['/directory/emp-1']}>
        <Routes>
          <Route path="/directory/:userId" element={<ProfilePage />} />
        </Routes>
      </MemoryRouter>,
    )

    // Loading spinner should be present while data is fetching
    expect(document.querySelector('.animate-spin')).toBeInTheDocument()
  })

  it('shows Edit button only for hr_admin', async () => {
    vi.spyOn(directoryLib, 'getUser').mockResolvedValue(MOCK_EMPLOYEE as never)
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('hr_admin'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: ProfilePage } = await import('@/pages/directory/ProfilePage')
    render(
      <MemoryRouter initialEntries={['/directory/emp-1']}>
        <Routes>
          <Route path="/directory/:userId" element={<ProfilePage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Edit')).toBeInTheDocument()
  })

  it('shows error state on failed load', async () => {
    vi.spyOn(directoryLib, 'getUser').mockRejectedValue(new Error('Not found'))
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('employee'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: ProfilePage } = await import('@/pages/directory/ProfilePage')
    render(
      <MemoryRouter initialEntries={['/directory/emp-1']}>
        <Routes>
          <Route path="/directory/:userId" element={<ProfilePage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Not found')).toBeInTheDocument()
  })
})

describe('EmployeeFormPage', () => {
  beforeEach(() => {
    vi.spyOn(directoryLib, 'listDepartments').mockResolvedValue(MOCK_DEPTS)
    vi.spyOn(directoryLib, 'listUsers').mockResolvedValue(MOCK_RESULT as never)
  })

  it('renders add form for hr_admin', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('hr_admin'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: EmployeeFormPage } = await import('@/pages/hr-admin/EmployeeFormPage')
    render(
      <MemoryRouter>
        <EmployeeFormPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Add Employee')).toBeInTheDocument()
    expect(screen.getByText('Send Invite')).toBeInTheDocument()
  })

  it('denies access for employee role', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('employee'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: EmployeeFormPage } = await import('@/pages/hr-admin/EmployeeFormPage')
    render(
      <MemoryRouter>
        <EmployeeFormPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Access denied.')).toBeInTheDocument()
  })

  it('shows deactivate button on edit form', async () => {
    vi.spyOn(directoryLib, 'getUser').mockResolvedValue({
      ...MOCK_EMPLOYEE,
      department: null,
      manager: null,
    } as never)
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('hr_admin'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: EmployeeFormPage } = await import('@/pages/hr-admin/EmployeeFormPage')
    render(
      <MemoryRouter initialEntries={['/hr-admin/employees/emp-1/edit']}>
        <Routes>
          <Route path="/hr-admin/employees/:userId/edit" element={<EmployeeFormPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Deactivate')).toBeInTheDocument()
    expect(screen.getByText('Save Changes')).toBeInTheDocument()
  })

  it('shows deactivate confirm dialog on click', async () => {
    vi.spyOn(directoryLib, 'getUser').mockResolvedValue({
      ...MOCK_EMPLOYEE,
      department: null,
      manager: null,
    } as never)
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('hr_admin'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: EmployeeFormPage } = await import('@/pages/hr-admin/EmployeeFormPage')
    render(
      <MemoryRouter initialEntries={['/hr-admin/employees/emp-1/edit']}>
        <Routes>
          <Route path="/hr-admin/employees/:userId/edit" element={<EmployeeFormPage />} />
        </Routes>
      </MemoryRouter>,
    )

    const deactivateBtn = await screen.findByRole('button', { name: /deactivate/i })
    fireEvent.click(deactivateBtn)

    await waitFor(() => {
      expect(screen.getByText('Deactivate Employee')).toBeInTheDocument()
    })
  })
})

describe('DepartmentsPage', () => {
  it('renders department list for hr_admin', async () => {
    vi.spyOn(directoryLib, 'listDepartments').mockResolvedValue(MOCK_DEPTS)
    vi.spyOn(directoryLib, 'listUsers').mockResolvedValue(MOCK_RESULT as never)
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('hr_admin'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: DepartmentsPage } = await import('@/pages/hr-admin/DepartmentsPage')
    render(
      <MemoryRouter>
        <DepartmentsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Department Management')).toBeInTheDocument()
    expect(await screen.findByText('Design')).toBeInTheDocument()
  })

  it('opens create modal on Add Department click', async () => {
    vi.spyOn(directoryLib, 'listDepartments').mockResolvedValue(MOCK_DEPTS)
    vi.spyOn(directoryLib, 'listUsers').mockResolvedValue(MOCK_RESULT as never)
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'current-user-id' } } as never,
      user: mockUser('hr_admin'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    const { default: DepartmentsPage } = await import('@/pages/hr-admin/DepartmentsPage')
    render(
      <MemoryRouter>
        <DepartmentsPage />
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByText('Add Department'))
    expect(await screen.findByText('New Department')).toBeInTheDocument()
  })
})
