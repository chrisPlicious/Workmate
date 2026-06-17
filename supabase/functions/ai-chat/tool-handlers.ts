import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import type { AttendanceReportRow, EmployeeListItem, OnboardingProgressRow } from './types.ts'

// deno-lint-ignore no-explicit-any
export async function executeReadOnlyTool(
  toolName: string,
  toolInput: Record<string, unknown>,
  userId: string,
  userRole: string,
  supabaseAdmin: ReturnType<typeof createClient>,
): Promise<string> {
  switch (toolName) {
    case 'get_my_onboarding_progress': {
      const { data, error } = await supabaseAdmin
        .from('onboarding_progress')
        .select('is_complete, completed_at, onboarding_tasks(id, title, category, is_required, order_index)')
        .eq('user_id', userId)

      if (error) return `Error fetching onboarding progress: ${error.message}`
      if (!data || data.length === 0) return 'No onboarding tasks assigned.'

      const rows = (data as OnboardingProgressRow[]).sort((a, b) =>
        (a.onboarding_tasks?.order_index ?? 0) - (b.onboarding_tasks?.order_index ?? 0)
      )

      const total = rows.length
      const completed = rows.filter((r) => r.is_complete).length
      const pct = Math.round((completed / total) * 100)
      const requiredPending = rows.filter((r) => !r.is_complete && r.onboarding_tasks?.is_required).length

      const taskList = rows.map((r) => {
        const t = r.onboarding_tasks
        const status = r.is_complete ? '✓' : '○'
        const req = t?.is_required ? ' [Required]' : ''
        const cat = t?.category ? ` (${t.category})` : ''
        return `${status} ${t?.title}${req}${cat}`
      }).join('\n')

      return `Onboarding Progress: ${completed}/${total} tasks complete (${pct}%)\nRequired tasks still pending: ${requiredPending}\n\nTasks:\n${taskList}`
    }

    case 'get_employee_onboarding_progress': {
      const isManagerOrAbove = userRole === 'manager' || userRole === 'hr_admin' || userRole === 'super_admin'
      if (!isManagerOrAbove) return 'Access denied. Only managers and HR admins can view other employees\' onboarding progress.'

      const targetId = toolInput.employee_id as string
      const employeeName = toolInput.employee_name as string

      const { data, error } = await supabaseAdmin
        .from('onboarding_progress')
        .select('is_complete, completed_at, onboarding_tasks(id, title, category, is_required, order_index)')
        .eq('user_id', targetId)

      if (error) return `Error: ${error.message}`
      if (!data || data.length === 0) return `No onboarding tasks found for ${employeeName}.`

      const rows = (data as OnboardingProgressRow[]).sort((a, b) =>
        (a.onboarding_tasks?.order_index ?? 0) - (b.onboarding_tasks?.order_index ?? 0)
      )

      const total = rows.length
      const completed = rows.filter((r) => r.is_complete).length
      const pct = Math.round((completed / total) * 100)
      const requiredPending = rows.filter((r) => !r.is_complete && r.onboarding_tasks?.is_required).length

      const taskList = rows.map((r) => {
        const t = r.onboarding_tasks
        const status = r.is_complete ? '✓' : '○'
        const req = t?.is_required ? ' [Required]' : ''
        const cat = t?.category ? ` (${t.category})` : ''
        const doneAt = r.is_complete && r.completed_at
          ? ` (completed ${new Date(r.completed_at).toLocaleDateString('en-PH')})`
          : ''
        return `${status} ${t?.title}${req}${cat}${doneAt}`
      }).join('\n')

      return `${employeeName} Onboarding: ${completed}/${total} (${pct}%)\nRequired pending: ${requiredPending}\n\nTasks:\n${taskList}`
    }

    case 'get_all_onboarding_progress': {
      if (userRole !== 'hr_admin' && userRole !== 'super_admin') {
        return 'Access denied. Only HR admins can view all employees\' onboarding progress.'
      }

      const [{ data: employees }, { data: allProgress }, { count: totalTasks }] = await Promise.all([
        supabaseAdmin.from('users').select('id, full_name').eq('is_active', true).order('full_name'),
        supabaseAdmin.from('onboarding_progress').select('user_id, is_complete'),
        supabaseAdmin.from('onboarding_tasks').select('*', { count: 'exact', head: true }),
      ])

      if (!employees) return 'Error fetching employees.'

      const total = totalTasks ?? 0
      const progressMap = new Map<string, number>()
      for (const p of (allProgress ?? [])) {
        if (p.is_complete) progressMap.set(p.user_id, (progressMap.get(p.user_id) ?? 0) + 1)
      }

      const rows = (employees as EmployeeListItem[]).map((e) => {
        const done = progressMap.get(e.id) ?? 0
        const pct = total > 0 ? Math.round((done / total) * 100) : 0
        return `${e.full_name}: ${done}/${total} (${pct}%)`
      })

      const avgPct = employees.length > 0
        ? Math.round(rows.reduce((sum, _, i) => {
            const e = (employees as EmployeeListItem[])[i]
            const done = progressMap.get(e.id) ?? 0
            return sum + (total > 0 ? (done / total) * 100 : 0)
          }, 0) / employees.length)
        : 0

      return `All Employee Onboarding (${employees.length} active employees, avg ${avgPct}% complete):\n\n${rows.join('\n')}`
    }

    case 'get_attendance_report': {
      const employeeIds = toolInput.employee_ids as string[] | undefined
      const startDate = toolInput.start_date as string
      const endDate = toolInput.end_date as string
      const scopeLabel = toolInput.scope_label as string

      let targetUserIds: string[] | null = null

      if (userRole === 'employee') {
        targetUserIds = [userId]
      } else if (userRole === 'manager') {
        const { data: teamMembers, error: teamErr } = await supabaseAdmin
          .from('users')
          .select('id')
          .eq('manager_id', userId)
          .eq('is_active', true)

        if (teamErr) return `Error fetching team: ${teamErr.message}`
        const teamIds = ((teamMembers ?? []) as { id: string }[]).map((m) => m.id)

        if (employeeIds && employeeIds.length > 0) {
          targetUserIds = teamIds.filter((id) => employeeIds.includes(id))
        } else {
          targetUserIds = teamIds
        }

        if (targetUserIds.length === 0) return 'No team members found.'
      } else {
        // hr_admin / super_admin
        if (employeeIds && employeeIds.length > 0) {
          targetUserIds = employeeIds
        }
        // null = all employees
      }

      // eslint-disable-next-line prefer-const
      let q = supabaseAdmin
        .from('attendance_logs')
        .select('work_date, clock_in_at, clock_out_at, status, user:user_id(id, full_name, department:departments!department_id(name))')
        .gte('work_date', startDate)
        .lte('work_date', endDate)
        .order('user_id', { ascending: true })
        .order('work_date', { ascending: true })

      if (targetUserIds !== null) {
        q = q.in('user_id', targetUserIds)
      }

      const { data: logs, error: logsErr } = await q
      if (logsErr) return `Error fetching attendance: ${logsErr.message}`
      if (!logs || logs.length === 0) {
        return `No attendance records found for ${scopeLabel} from ${startDate} to ${endDate}.`
      }

      const byEmployee = new Map<string, { name: string; dept: string; logs: AttendanceReportRow[] }>()
      for (const log of (logs as AttendanceReportRow[])) {
        const empId = log.user?.id ?? 'unknown'
        const empName = log.user?.full_name ?? 'Unknown'
        const dept = log.user?.department?.name ?? ''
        if (!byEmployee.has(empId)) byEmployee.set(empId, { name: empName, dept, logs: [] })
        byEmployee.get(empId)!.logs.push(log)
      }

      const lines: string[] = [`Attendance Report: ${scopeLabel} | ${startDate} to ${endDate}`, '']
      let totalPresent = 0, totalAbsent = 0, totalLate = 0

      for (const [, emp] of byEmployee) {
        lines.push(`${emp.name}${emp.dept ? ` (${emp.dept})` : ''}:`)
        for (const log of emp.logs) {
          const inTime = log.clock_in_at
            ? new Date(log.clock_in_at).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Manila' })
            : null
          const outTime = log.clock_out_at
            ? new Date(log.clock_out_at).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Manila' })
            : null
          const statusStr = `${log.status}${inTime ? ` (in: ${inTime}${outTime ? `, out: ${outTime}` : ', not yet clocked out'})` : ''}`
          lines.push(`  ${log.work_date}: ${statusStr}`)
          if (log.status === 'present') totalPresent++
          else if (log.status === 'absent') totalAbsent++
          else if (log.status === 'late') totalLate++
        }
        lines.push('')
      }

      lines.push(`Summary: ${byEmployee.size} employee(s) | ${totalPresent} present | ${totalAbsent} absent | ${totalLate} late`)
      return lines.join('\n')
    }

    case 'get_employees_without_leave_credits': {
      if (userRole !== 'hr_admin' && userRole !== 'super_admin') {
        return 'Access denied. Only HR admins can view leave credit status.'
      }

      const year = (toolInput.year as number | undefined) ?? new Date().getFullYear()
      const filterLeaveTypeId = toolInput.leave_type_id as string | undefined
      const filterLeaveTypeName = toolInput.leave_type_name as string | undefined
      const filterDepartmentName = toolInput.department_name as string | undefined

      // NPL and other credit-free leave types are excluded — they have no credits to allocate
      if (filterLeaveTypeId) {
        const { data: ltCheck } = await supabaseAdmin
          .from('leave_types').select('requires_credits').eq('id', filterLeaveTypeId).single()
        if (ltCheck && ltCheck.requires_credits === false) {
          return `No Pay Leave and other credit-free leave types do not require credit allocation — all employees can file them without a balance.`
        }
      }

      const [empRes, ltRes] = await Promise.all([
        supabaseAdmin.from('users').select('id, full_name, department:departments!department_id(name)').eq('is_active', true).order('full_name'),
        filterLeaveTypeId
          ? supabaseAdmin.from('leave_types').select('id, name').eq('id', filterLeaveTypeId).eq('is_active', true).eq('requires_credits', true)
          : supabaseAdmin.from('leave_types').select('id, name').eq('is_active', true).eq('requires_credits', true).order('name'),
      ])

      let employees = (empRes.data ?? []) as EmployeeListItem[]
      const leaveTypesList = (ltRes.data ?? []) as { id: string; name: string }[]

      if (filterDepartmentName) {
        employees = employees.filter((e) => e.department?.name?.toLowerCase() === filterDepartmentName.toLowerCase())
        if (employees.length === 0) return `No active employees found in department "${filterDepartmentName}".`
      }

      if (employees.length === 0) return 'No active employees found.'
      if (leaveTypesList.length === 0) return 'No leave types found.'

      let balancesQuery = supabaseAdmin
        .from('leave_balances')
        .select('user_id, leave_type_id, entitled_hours')
        .eq('year', year)
        .gt('entitled_hours', 0)

      if (filterLeaveTypeId) {
        balancesQuery = balancesQuery.eq('leave_type_id', filterLeaveTypeId)
      }

      const { data: balances } = await balancesQuery
      const allocatedSet = new Set((balances ?? []).map((b) => `${b.user_id}|${b.leave_type_id}`))

      const lines: string[] = []

      if (filterLeaveTypeId) {
        const ltName = filterLeaveTypeName ?? leaveTypesList[0]?.name ?? filterLeaveTypeId
        const missing = employees.filter((e) => !allocatedSet.has(`${e.id}|${filterLeaveTypeId}`))
        if (missing.length === 0) {
          return `All ${employees.length} active employees have ${ltName} credits for ${year}.`
        }
        lines.push(`Employees without ${ltName} credits for ${year} (${missing.length} of ${employees.length}):`)
        for (const e of missing) lines.push(`  - ${e.full_name}`)
      } else {
        lines.push(`Employees missing leave credits for ${year}:`)
        let totalMissing = 0
        for (const lt of leaveTypesList) {
          const missing = employees.filter((e) => !allocatedSet.has(`${e.id}|${lt.id}`))
          if (missing.length > 0) {
            totalMissing += missing.length
            lines.push(`\n${lt.name} (${missing.length} of ${employees.length} employees missing):`)
            for (const e of missing) lines.push(`  - ${e.full_name}`)
          }
        }
        if (totalMissing === 0) {
          return `All ${employees.length} active employees have leave credits for all leave types in ${year}.`
        }
      }

      return lines.join('\n')
    }

    default:
      return `Unknown tool: ${toolName}`
  }
}
