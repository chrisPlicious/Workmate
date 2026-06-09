import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// ─── Supabase mock ──────────────────────────────────────────────────────────
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      upsert: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn(() => Promise.resolve({ data: null, error: null })),
    })),
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
        remove: vi.fn().mockResolvedValue({ error: null }),
        createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: 'https://signed.url/doc' }, error: null }),
      })),
    },
    functions: {
      invoke: vi.fn().mockResolvedValue({ data: { document_id: 'doc-1', chunks_created: 3 }, error: null }),
    },
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })),
      unsubscribe: vi.fn(),
    })),
  },
}))

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    user: { id: 'user-1', full_name: 'Juan Dela Cruz', role: 'employee' },
    session: { access_token: 'tok' },
    loading: false,
    signOut: vi.fn(),
  })),
}))

import * as onboardingLib from '@/lib/onboarding'
import * as knowledgeLib from '@/lib/knowledge'
import OnboardingPage from '@/pages/onboarding/OnboardingPage'
import OnboardingManagementPage from '@/pages/hr-admin/OnboardingManagementPage'
import KnowledgeBasePage from '@/pages/hr-admin/KnowledgeBasePage'
import type { OnboardingProgressWithTask, EmployeeOnboardingStatus, KnowledgeDocument } from '@/types'

// ─── Mock data ──────────────────────────────────────────────────────────────

const TASK_1 = {
  id: 'task-1',
  title: 'Sign Employment Contract',
  description: 'Review and sign your employment agreement.',
  category: 'Legal',
  order_index: 0,
  is_required: true,
  created_by: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}

const TASK_2 = {
  id: 'task-2',
  title: 'Complete IT Setup',
  description: 'Order your laptop and accessories.',
  category: 'IT Equipment',
  order_index: 1,
  is_required: false,
  created_by: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}

const PROGRESS_INCOMPLETE: OnboardingProgressWithTask = {
  id: 'prog-1',
  user_id: 'user-1',
  task_id: 'task-1',
  is_complete: false,
  completed_at: null,
  created_at: new Date().toISOString(),
  task: TASK_1,
}

const PROGRESS_COMPLETE: OnboardingProgressWithTask = {
  id: 'prog-2',
  user_id: 'user-1',
  task_id: 'task-2',
  is_complete: true,
  completed_at: new Date().toISOString(),
  created_at: new Date().toISOString(),
  task: TASK_2,
}

const EMPLOYEE_STATUS: EmployeeOnboardingStatus = {
  user_id: 'user-1',
  full_name: 'Juan Dela Cruz',
  email: 'juan@company.com',
  total_tasks: 2,
  completed_tasks: 1,
  completion_pct: 50,
}

const MOCK_DOC: KnowledgeDocument = {
  id: 'doc-1',
  title: 'Employee Handbook 2026',
  label: 'handbook',
  file_path: '1234567890-handbook.pdf',
  file_name: 'handbook.pdf',
  file_size: 512000,
  mime_type: 'application/pdf',
  is_active: true,
  created_by: 'admin-1',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function renderInRouter(ui: React.ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>)
}

// ─── OnboardingPage (employee) ───────────────────────────────────────────────

describe('OnboardingPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows loading spinner then empty state when no tasks', async () => {
    vi.spyOn(onboardingLib, 'getMyOnboardingProgress').mockResolvedValue([])
    renderInRouter(<OnboardingPage />)
    expect(screen.getByText('progress_activity')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByText('No onboarding tasks assigned yet.')).toBeInTheDocument(),
    )
  })

  it('renders welcome message with first name', async () => {
    vi.spyOn(onboardingLib, 'getMyOnboardingProgress').mockResolvedValue([])
    renderInRouter(<OnboardingPage />)
    await waitFor(() => expect(screen.getByText(/Welcome aboard, Juan!/i)).toBeInTheDocument())
  })

  it('renders task list with progress bar', async () => {
    vi.spyOn(onboardingLib, 'getMyOnboardingProgress').mockResolvedValue([
      PROGRESS_INCOMPLETE,
      PROGRESS_COMPLETE,
    ])
    renderInRouter(<OnboardingPage />)
    await waitFor(() => expect(screen.getByText('Sign Employment Contract')).toBeInTheDocument())
    expect(screen.getByText('Complete IT Setup')).toBeInTheDocument()
    expect(screen.getByText('1 of 2 tasks completed')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
  })

  it('shows required badge on required tasks', async () => {
    vi.spyOn(onboardingLib, 'getMyOnboardingProgress').mockResolvedValue([PROGRESS_INCOMPLETE])
    renderInRouter(<OnboardingPage />)
    await waitFor(() => expect(screen.getByText('Required')).toBeInTheDocument())
  })

  it('completed task has strikethrough styling indicator', async () => {
    vi.spyOn(onboardingLib, 'getMyOnboardingProgress').mockResolvedValue([PROGRESS_COMPLETE])
    renderInRouter(<OnboardingPage />)
    await waitFor(() => expect(screen.getByText('Complete IT Setup')).toBeInTheDocument())
    const title = screen.getByText('Complete IT Setup')
    expect(title.className).toMatch(/line-through/)
  })

  it('calls completeOnboardingTask when checkbox clicked on incomplete task', async () => {
    vi.spyOn(onboardingLib, 'getMyOnboardingProgress').mockResolvedValue([PROGRESS_INCOMPLETE])
    vi.spyOn(onboardingLib, 'completeOnboardingTask').mockResolvedValue()
    renderInRouter(<OnboardingPage />)
    await waitFor(() => expect(screen.getByText('Sign Employment Contract')).toBeInTheDocument())
    const checkbox = screen.getByRole('checkbox', { name: /Mark "Sign Employment Contract" as complete/i })
    fireEvent.click(checkbox)
    await waitFor(() =>
      expect(onboardingLib.completeOnboardingTask).toHaveBeenCalledWith('prog-1'),
    )
  })

  it('expands task description on card click', async () => {
    vi.spyOn(onboardingLib, 'getMyOnboardingProgress').mockResolvedValue([PROGRESS_INCOMPLETE])
    renderInRouter(<OnboardingPage />)
    await waitFor(() => expect(screen.getByText('Sign Employment Contract')).toBeInTheDocument())
    expect(screen.queryByText(/Review and sign/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByText('Sign Employment Contract').closest('div')!)
    expect(screen.getByText(/Review and sign/)).toBeInTheDocument()
  })

  it('progress bar has correct aria attributes', async () => {
    vi.spyOn(onboardingLib, 'getMyOnboardingProgress').mockResolvedValue([
      PROGRESS_INCOMPLETE,
      PROGRESS_COMPLETE,
    ])
    renderInRouter(<OnboardingPage />)
    await waitFor(() => expect(screen.getByRole('progressbar')).toBeInTheDocument())
    const bar = screen.getByRole('progressbar')
    expect(bar.getAttribute('aria-valuenow')).toBe('50')
  })
})

// ─── OnboardingManagementPage (HR Admin) ─────────────────────────────────────

describe('OnboardingManagementPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows loading then task templates', async () => {
    vi.spyOn(onboardingLib, 'listOnboardingTasks').mockResolvedValue([TASK_1, TASK_2])
    vi.spyOn(onboardingLib, 'getEmployeesOnboardingStatus').mockResolvedValue([EMPLOYEE_STATUS])
    renderInRouter(<OnboardingManagementPage />)
    expect(screen.getByText('progress_activity')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('Sign Employment Contract')).toBeInTheDocument())
    expect(screen.getByText('Complete IT Setup')).toBeInTheDocument()
  })

  it('shows empty state when no tasks', async () => {
    vi.spyOn(onboardingLib, 'listOnboardingTasks').mockResolvedValue([])
    vi.spyOn(onboardingLib, 'getEmployeesOnboardingStatus').mockResolvedValue([])
    renderInRouter(<OnboardingManagementPage />)
    await waitFor(() =>
      expect(screen.getByText('No task templates yet. Create one to get started.')).toBeInTheDocument(),
    )
  })

  it('toggles new task form on New Task button click', async () => {
    vi.spyOn(onboardingLib, 'listOnboardingTasks').mockResolvedValue([])
    vi.spyOn(onboardingLib, 'getEmployeesOnboardingStatus').mockResolvedValue([])
    renderInRouter(<OnboardingManagementPage />)
    await waitFor(() => screen.getByText('No task templates yet. Create one to get started.'))
    fireEvent.click(screen.getByRole('button', { name: /new task/i }))
    expect(screen.getByLabelText(/title/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.queryByLabelText(/title/i)).not.toBeInTheDocument()
  })

  it('switches to Employee Progress tab', async () => {
    vi.spyOn(onboardingLib, 'listOnboardingTasks').mockResolvedValue([TASK_1])
    vi.spyOn(onboardingLib, 'getEmployeesOnboardingStatus').mockResolvedValue([EMPLOYEE_STATUS])
    renderInRouter(<OnboardingManagementPage />)
    await waitFor(() => screen.getByText('Sign Employment Contract'))
    fireEvent.click(screen.getByRole('button', { name: /employee progress/i }))
    await waitFor(() => expect(screen.getByText('Juan Dela Cruz')).toBeInTheDocument())
    expect(screen.getByText('juan@company.com')).toBeInTheDocument()
    expect(screen.getByText('1/2 (50%)')).toBeInTheDocument()
  })
})

// ─── KnowledgeBasePage ────────────────────────────────────────────────────────

describe('KnowledgeBasePage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows loading then document list', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([MOCK_DOC])
    vi.spyOn(knowledgeLib, 'getDocumentChunkCount').mockResolvedValue(0)
    renderInRouter(<KnowledgeBasePage />)
    expect(screen.getByText('progress_activity')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('Employee Handbook 2026')).toBeInTheDocument())
    expect(screen.getByText('handbook.pdf · 500.0 KB')).toBeInTheDocument()
  })

  it('shows empty state when no documents', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([])
    renderInRouter(<KnowledgeBasePage />)
    await waitFor(() =>
      expect(screen.getByText('No documents yet. Upload one to get started.')).toBeInTheDocument(),
    )
  })

  it('toggles upload form on Upload Document button click', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([])
    renderInRouter(<KnowledgeBasePage />)
    await waitFor(() => screen.getByText('No documents yet. Upload one to get started.'))
    fireEvent.click(screen.getByRole('button', { name: /upload document/i }))
    expect(screen.getByLabelText(/title/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.queryByLabelText(/title/i)).not.toBeInTheDocument()
  })

  it('shows label badge on document', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([MOCK_DOC])
    vi.spyOn(knowledgeLib, 'getDocumentChunkCount').mockResolvedValue(5)
    renderInRouter(<KnowledgeBasePage />)
    await waitFor(() => expect(screen.getByText('handbook')).toBeInTheDocument())
  })

  it('calls toggleKnowledgeDocument on visibility button click', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([MOCK_DOC])
    vi.spyOn(knowledgeLib, 'getDocumentChunkCount').mockResolvedValue(0)
    vi.spyOn(knowledgeLib, 'toggleKnowledgeDocument').mockResolvedValue()
    renderInRouter(<KnowledgeBasePage />)
    await waitFor(() => screen.getByText('Employee Handbook 2026'))
    fireEvent.click(screen.getByRole('button', { name: /deactivate document/i }))
    expect(knowledgeLib.toggleKnowledgeDocument).toHaveBeenCalledWith('doc-1', false)
  })
})
