export type KnowledgeDocumentLabel = 'policy' | 'onboarding' | 'handbook' | 'benefits'

export interface OnboardingTask {
  id: string
  title: string
  description: string | null
  category: string | null
  order_index: number
  is_required: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface OnboardingProgress {
  id: string
  user_id: string
  task_id: string
  is_complete: boolean
  completed_at: string | null
  created_at: string
}

export interface OnboardingProgressWithTask extends OnboardingProgress {
  task: OnboardingTask
}

export interface EmployeeOnboardingStatus {
  user_id: string
  full_name: string
  email: string
  total_tasks: number
  completed_tasks: number
  completion_pct: number
}

export interface KnowledgeDocument {
  id: string
  title: string
  label: KnowledgeDocumentLabel
  file_path: string
  file_name: string
  file_size: number | null
  mime_type: string | null
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  extracted_text?: string | null
}
