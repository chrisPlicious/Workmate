import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import type { UserRole } from '@/types'
import AppShell from '@/components/layout/AppShell'
import LoginPage from '@/pages/auth/LoginPage'
import SetPasswordPage from '@/pages/auth/SetPasswordPage'
import EmployeeDashboardPage from '@/pages/employee/DashboardPage'
import ManagerDashboardPage from '@/pages/manager/DashboardPage'
import HrAdminDashboardPage from '@/pages/hr-admin/DashboardPage'
import SuperAdminDashboardPage from '@/pages/super-admin/DashboardPage'
import NotFoundPage from '@/pages/NotFoundPage'
import UnauthorizedPage from '@/pages/UnauthorizedPage'

const DirectoryPage = lazy(() => import('@/pages/directory/DirectoryPage'))
const ProfilePage = lazy(() => import('@/pages/directory/ProfilePage'))
const EmployeeFormPage = lazy(() => import('@/pages/hr-admin/EmployeeFormPage'))
const DepartmentsPage = lazy(() => import('@/pages/hr-admin/DepartmentsPage'))
const LeaveHistoryPage = lazy(() => import('@/pages/leave/LeaveHistoryPage'))
const LeaveApplicationPage = lazy(() => import('@/pages/leave/LeaveApplicationPage'))
const LeaveApprovalsPage = lazy(() => import('@/pages/leave/LeaveApprovalsPage'))
const LeaveTypesPage = lazy(() => import('@/pages/hr-admin/LeaveTypesPage'))
const ClockPage = lazy(() => import('@/pages/attendance/ClockPage'))
const TeamAttendancePage = lazy(() => import('@/pages/attendance/TeamAttendancePage'))
const AttendanceReportPage = lazy(() => import('@/pages/hr-admin/AttendanceReportPage'))
const NotificationsPage = lazy(() => import('@/pages/notifications/NotificationsPage'))
const AnnouncementsPage = lazy(() => import('@/pages/hr-admin/AnnouncementsPage'))
const PayslipViewerPage = lazy(() => import('@/pages/payslip/PayslipViewerPage'))
const OnboardingPage = lazy(() => import('@/pages/onboarding/OnboardingPage'))
const OnboardingManagementPage = lazy(() => import('@/pages/hr-admin/OnboardingManagementPage'))
const KnowledgeBasePage = lazy(() => import('@/pages/hr-admin/KnowledgeBasePage'))
const LeaveReportPage = lazy(() => import('@/pages/hr-admin/LeaveReportPage'))
const BulkImportPage = lazy(() => import('@/pages/hr-admin/BulkImportPage'))
const EmployeeLeavePickerPage = lazy(() => import('@/pages/hr-admin/EmployeeLeavePickerPage'))
const LeaveCreditsPage = lazy(() => import('@/pages/hr-admin/LeaveCreditsPage'))
const FileLeaveForEmployeePage = lazy(() => import('@/pages/hr-admin/FileLeaveForEmployeePage'))
const AiChatPage = lazy(() => import('@/pages/ai/AiChatPage'))
const CalendarPage = lazy(() => import('@/pages/CalendarPage'))

const ROLE_HOME: Record<UserRole, string> = {
  employee: '/employee/dashboard',
  manager: '/manager/dashboard',
  hr_admin: '/hr-admin/dashboard',
  super_admin: '/super-admin/dashboard',
  ceo: '/super-admin/dashboard',
}

function LoadingScreen() {
  return (
    <div className="flex h-screen items-center justify-center bg-surface">
      <span className="material-symbols-outlined animate-spin text-primary icon-lg">
        progress_activity
      </span>
    </div>
  )
}

function PageLoading() {
  return (
    <div className="flex flex-1 items-center justify-center py-16">
      <span className="material-symbols-outlined animate-spin text-primary text-4xl">
        progress_activity
      </span>
    </div>
  )
}

function RoleHome() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={ROLE_HOME[user.role]} replace />
}

function AuthGuard({ roles }: { roles?: UserRole[] }) {
  const { session, user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!session) return <Navigate to="/login" replace />
  if (roles && user && !roles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />
  }
  return <Outlet />
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/set-password',
    element: <SetPasswordPage />,
  },
  {
    path: '/unauthorized',
    element: <UnauthorizedPage />,
  },
  {
    element: <AuthGuard />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <RoleHome /> },

          // All authenticated roles
          {
            element: <AuthGuard roles={['employee', 'manager', 'hr_admin', 'super_admin']} />,
            children: [
              { path: '/employee/dashboard', element: <EmployeeDashboardPage /> },
              {
                path: '/directory',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <DirectoryPage />
                  </Suspense>
                ),
              },
              {
                path: '/directory/:userId',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <ProfilePage />
                  </Suspense>
                ),
              },
              {
                path: '/leave',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <LeaveHistoryPage />
                  </Suspense>
                ),
              },
              {
                path: '/leave/apply',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <LeaveApplicationPage />
                  </Suspense>
                ),
              },
              {
                path: '/attendance',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <ClockPage />
                  </Suspense>
                ),
              },
              {
                path: '/notifications',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <NotificationsPage />
                  </Suspense>
                ),
              },
              {
                path: '/payslip/:notificationId',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <PayslipViewerPage />
                  </Suspense>
                ),
              },
              {
                path: '/onboarding',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <OnboardingPage />
                  </Suspense>
                ),
              },
              {
                path: '/ai/chat',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <AiChatPage />
                  </Suspense>
                ),
              },
              {
                path: '/calendar',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <CalendarPage />
                  </Suspense>
                ),
              },
            ],
          },

          // Manager+
          {
            element: <AuthGuard roles={['manager', 'hr_admin', 'super_admin']} />,
            children: [
              { path: '/manager/dashboard', element: <ManagerDashboardPage /> },
              {
                path: '/leave/approvals',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <LeaveApprovalsPage />
                  </Suspense>
                ),
              },
              {
                path: '/attendance/team',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <TeamAttendancePage />
                  </Suspense>
                ),
              },
            ],
          },

          // HR Admin+
          {
            element: <AuthGuard roles={['hr_admin', 'super_admin']} />,
            children: [
              { path: '/hr-admin/dashboard', element: <HrAdminDashboardPage /> },
              {
                path: '/hr-admin/employees/new',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <EmployeeFormPage />
                  </Suspense>
                ),
              },
              {
                path: '/hr-admin/employees/:userId/edit',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <EmployeeFormPage />
                  </Suspense>
                ),
              },
              {
                path: '/hr-admin/departments',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <DepartmentsPage />
                  </Suspense>
                ),
              },
              {
                path: '/hr-admin/leave-types',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <LeaveTypesPage />
                  </Suspense>
                ),
              },
              {
                path: '/hr-admin/attendance-report',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <AttendanceReportPage />
                  </Suspense>
                ),
              },
              {
                path: '/hr-admin/announcements',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <AnnouncementsPage />
                  </Suspense>
                ),
              },
              {
                path: '/hr-admin/onboarding',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <OnboardingManagementPage />
                  </Suspense>
                ),
              },
              {
                path: '/hr-admin/knowledge-base',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <KnowledgeBasePage />
                  </Suspense>
                ),
              },
              {
                path: '/hr-admin/leave-report',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <LeaveReportPage />
                  </Suspense>
                ),
              },
              {
                path: '/hr-admin/bulk-import',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <BulkImportPage />
                  </Suspense>
                ),
              },
              {
                path: '/hr-admin/leave-credits',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <LeaveCreditsPage />
                  </Suspense>
                ),
              },
              {
                path: '/leave/file-for-employee',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <EmployeeLeavePickerPage />
                  </Suspense>
                ),
              },
              {
                path: '/leave/file-for-employee/:userId',
                element: (
                  <Suspense fallback={<PageLoading />}>
                    <FileLeaveForEmployeePage />
                  </Suspense>
                ),
              },
            ],
          },

          // Super Admin only
          {
            element: <AuthGuard roles={['super_admin']} />,
            children: [
              { path: '/super-admin/dashboard', element: <SuperAdminDashboardPage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
], { basename: '/myhr' })
