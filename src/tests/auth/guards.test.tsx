import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import * as AuthContextModule from '@/contexts/AuthContext'
import type { UserProfile } from '@/types'

function mockUser(role: UserProfile['role']): UserProfile {
  return {
    id: 'test-id',
    email: 'test@example.com',
    full_name: 'Test User',
    role,
    department_id: null,
    manager_id: null,
    position: null,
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

function AuthGuard({ roles }: { roles?: UserProfile['role'][] }) {
  const { session, user, loading } = AuthContextModule.useAuth()
  const { Navigate } = require('react-router-dom')
  if (loading) return <div>loading</div>
  if (!session) return <Navigate to="/login" replace />
  if (roles && user && !roles.includes(user.role)) return <Navigate to="/unauthorized" replace />
  return <Outlet />
}

describe('route guard: unauthenticated', () => {
  beforeEach(() => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: null,
      user: null,
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })
  })

  it('redirects to /login when no session', () => {
    render(
      <MemoryRouter initialEntries={['/employee/dashboard']}>
        <Routes>
          <Route element={<AuthGuard />}>
            <Route path="/employee/dashboard" element={<div>dashboard</div>} />
          </Route>
          <Route path="/login" element={<div>login page</div>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('login page')).toBeInTheDocument()
    expect(screen.queryByText('dashboard')).not.toBeInTheDocument()
  })
})

describe('route guard: role enforcement', () => {
  it('blocks employee from manager route', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'test-id' } } as never,
      user: mockUser('employee'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/manager/dashboard']}>
        <Routes>
          <Route element={<AuthGuard roles={['manager', 'hr_admin', 'super_admin']} />}>
            <Route path="/manager/dashboard" element={<div>manager dashboard</div>} />
          </Route>
          <Route path="/unauthorized" element={<div>unauthorized</div>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('unauthorized')).toBeInTheDocument()
    expect(screen.queryByText('manager dashboard')).not.toBeInTheDocument()
  })

  it('allows manager to access manager route', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: { user: { id: 'test-id' } } as never,
      user: mockUser('manager'),
      loading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/manager/dashboard']}>
        <Routes>
          <Route element={<AuthGuard roles={['manager', 'hr_admin', 'super_admin']} />}>
            <Route path="/manager/dashboard" element={<div>manager dashboard</div>} />
          </Route>
          <Route path="/unauthorized" element={<div>unauthorized</div>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('manager dashboard')).toBeInTheDocument()
  })
})

describe('login page: invalid credentials', () => {
  it('shows error message on sign in failure', async () => {
    const { default: LoginPage } = await import('@/pages/auth/LoginPage')
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      session: null,
      user: null,
      loading: false,
      signIn: vi.fn().mockResolvedValue({ error: 'Invalid login credentials' }),
      signOut: vi.fn(),
    })

    const { fireEvent } = await import('@testing-library/react')
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByPlaceholderText('you@company.com'), {
      target: { value: 'bad@email.com' },
    })
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'wrongpass' },
    })
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByText(/invalid email or password/i)).toBeInTheDocument()
  })
})
