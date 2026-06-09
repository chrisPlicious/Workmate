import { useRef, useState } from 'react'
import {
  parseCSV,
  buildResults,
  importRow,
  CSV_TEMPLATE_HEADERS,
  CSV_TEMPLATE_EXAMPLE,
  type ImportRowResult,
} from '@/lib/bulk-import'

type ImportStatus = 'idle' | 'preview' | 'importing' | 'done'

export default function BulkImportPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [status, setStatus] = useState<ImportStatus>('idle')
  const [results, setResults] = useState<ImportRowResult[]>([])
  const [fileName, setFileName] = useState('')

  function handleFile(file: File) {
    if (!file.name.endsWith('.csv')) {
      alert('Please upload a .csv file')
      return
    }
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      const rows = parseCSV(text)
      if (!rows.length) {
        alert('No data rows found. Ensure CSV has a header row and at least one data row.')
        return
      }
      setResults(buildResults(rows))
      setStatus('preview')
    }
    reader.readAsText(file)
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  async function runImport() {
    setStatus('importing')
    const updated = [...results]
    for (let i = 0; i < updated.length; i++) {
      if (updated[i].status !== 'valid') continue
      updated[i] = { ...updated[i], status: 'importing' }
      setResults([...updated])
      try {
        await importRow(updated[i].row)
        updated[i] = { ...updated[i], status: 'success' }
      } catch (err) {
        updated[i] = {
          ...updated[i],
          status: 'error',
          serverError: err instanceof Error ? err.message : 'Unknown error',
        }
      }
      setResults([...updated])
    }
    setStatus('done')
  }

  function reset() {
    setResults([])
    setStatus('idle')
    setFileName('')
  }

  function downloadTemplate() {
    const blob = new Blob(
      [`${CSV_TEMPLATE_HEADERS}\n${CSV_TEMPLATE_EXAMPLE}\n`],
      { type: 'text/csv' },
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'employee-import-template.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const validCount = results.filter((r) => r.status === 'valid').length
  const invalidCount = results.filter((r) => r.status === 'invalid').length
  const successCount = results.filter((r) => r.status === 'success').length
  const errorCount = results.filter((r) => r.status === 'error').length
  const isImporting = status === 'importing'

  const statusIcon = (r: ImportRowResult) => {
    if (r.status === 'valid') return { icon: 'check_circle', cls: 'text-success' }
    if (r.status === 'invalid') return { icon: 'error', cls: 'text-error' }
    if (r.status === 'importing') return { icon: 'progress_activity', cls: 'text-primary animate-spin' }
    if (r.status === 'success') return { icon: 'task_alt', cls: 'text-success' }
    if (r.status === 'error') return { icon: 'cancel', cls: 'text-error' }
    return { icon: 'circle', cls: 'text-outline' }
  }

  return (
    <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8" aria-label="Bulk Employee Import">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-on-surface font-display">Bulk Employee Import</h1>
            <p className="mt-1 text-sm text-on-surface-variant">
              Upload a CSV file to import multiple employees at once.
            </p>
          </div>
          <button
            onClick={downloadTemplate}
            className="flex items-center gap-2 rounded-xl border border-outline-variant bg-white px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface transition-colors"
            aria-label="Download CSV template"
          >
            <span className="material-symbols-outlined icon-sm">download</span>
            Download template
          </button>
        </div>

        {/* Upload area */}
        {status === 'idle' && (
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload CSV file — click or drag and drop"
            className={[
              'flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-8 py-14 transition-colors cursor-pointer',
              dragging
                ? 'border-primary bg-primary/5'
                : 'border-outline-variant bg-surface hover:border-primary/50 hover:bg-primary/5',
            ].join(' ')}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <span className="material-symbols-outlined text-5xl text-primary/60">upload_file</span>
            <div className="text-center">
              <p className="text-base font-semibold text-on-surface">
                {dragging ? 'Drop your CSV here' : 'Click to upload or drag & drop'}
              </p>
              <p className="mt-1 text-sm text-on-surface-variant">CSV file only · Required columns: full_name, email</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={onFileChange}
              aria-label="CSV file input"
            />
          </div>
        )}

        {/* Preview & results */}
        {status !== 'idle' && (
          <div className="space-y-4">
            {/* Summary bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant bg-white p-4">
              <div className="flex items-center gap-2 text-sm text-on-surface-variant">
                <span className="material-symbols-outlined icon-sm">description</span>
                <span className="font-medium text-on-surface">{fileName}</span>
                <span>·</span>
                <span>{results.length} rows</span>
              </div>
              <div className="flex items-center gap-4 text-sm">
                {status === 'preview' && (
                  <>
                    <span className="text-success font-medium">{validCount} valid</span>
                    {invalidCount > 0 && (
                      <span className="text-error font-medium">{invalidCount} invalid</span>
                    )}
                  </>
                )}
                {(status === 'importing' || status === 'done') && (
                  <>
                    <span className="text-success font-medium">{successCount} imported</span>
                    {errorCount > 0 && (
                      <span className="text-error font-medium">{errorCount} failed</span>
                    )}
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                {status === 'preview' && (
                  <button
                    onClick={runImport}
                    disabled={validCount === 0}
                    className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    aria-label={`Import ${validCount} valid employees`}
                  >
                    <span className="material-symbols-outlined icon-sm">upload</span>
                    Import {validCount} valid rows
                  </button>
                )}
                {status === 'done' && (
                  <button
                    onClick={reset}
                    className="flex items-center gap-2 rounded-xl bg-surface border border-outline-variant px-4 py-2 text-sm font-medium text-on-surface hover:bg-white transition-colors"
                    aria-label="Start a new import"
                  >
                    <span className="material-symbols-outlined icon-sm">refresh</span>
                    Import another
                  </button>
                )}
                {status === 'preview' && (
                  <button
                    onClick={reset}
                    className="rounded-xl border border-outline-variant bg-white px-3 py-2 text-sm font-medium text-on-surface-variant hover:text-error transition-colors"
                    aria-label="Cancel and start over"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-2xl border border-outline-variant bg-white">
              <table className="w-full text-sm" aria-label="Import preview table">
                <thead className="border-b border-outline-variant bg-surface">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-on-surface-variant w-8">#</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Name</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Email</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Role</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Position</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Issues</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50">
                  {results.map((r) => {
                    const { icon, cls } = statusIcon(r)
                    return (
                      <tr
                        key={r.rowIndex}
                        className={r.status === 'invalid' || r.status === 'error' ? 'bg-error/5' : ''}
                        aria-label={`Row ${r.rowIndex + 1}: ${r.row.full_name || 'empty name'}`}
                      >
                        <td className="px-4 py-3 text-on-surface-variant">{r.rowIndex + 1}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`material-symbols-outlined icon-sm ${cls}`}
                            aria-label={r.status}
                          >
                            {icon}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-on-surface">{r.row.full_name || '—'}</td>
                        <td className="px-4 py-3 text-on-surface-variant">{r.row.email || '—'}</td>
                        <td className="px-4 py-3 text-on-surface-variant capitalize">{r.row.role}</td>
                        <td className="px-4 py-3 text-on-surface-variant">{r.row.position || '—'}</td>
                        <td className="px-4 py-3">
                          {r.errors.length > 0 && (
                            <ul className="text-xs text-error space-y-0.5" aria-label="Validation errors">
                              {r.errors.map((e, i) => <li key={i}>· {e}</li>)}
                            </ul>
                          )}
                          {r.status === 'error' && r.serverError && (
                            <p className="text-xs text-error">· {r.serverError}</p>
                          )}
                          {(r.status === 'valid' || r.status === 'success') && (
                            <span className="text-xs text-success">
                              {r.status === 'success' ? 'Imported' : 'Ready'}
                            </span>
                          )}
                          {r.status === 'importing' && (
                            <span className="text-xs text-primary">Importing…</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Done state banner */}
            {status === 'done' && (
              <div
                role="status"
                aria-live="polite"
                className={[
                  'flex items-center gap-3 rounded-2xl px-5 py-4 text-sm font-medium',
                  errorCount === 0
                    ? 'bg-success/10 text-success border border-success/20'
                    : 'bg-warning/10 text-warning border border-warning/20',
                ].join(' ')}
              >
                <span className="material-symbols-outlined icon-sm">
                  {errorCount === 0 ? 'task_alt' : 'warning'}
                </span>
                {errorCount === 0
                  ? `All ${successCount} employees imported successfully.`
                  : `${successCount} imported, ${errorCount} failed — review errors above.`}
              </div>
            )}
          </div>
        )}

        {/* Format guide */}
        {status === 'idle' && (
          <div className="rounded-2xl border border-outline-variant bg-surface p-5 space-y-3">
            <h2 className="text-sm font-semibold text-on-surface">CSV format guide</h2>
            <div className="overflow-x-auto">
              <table className="text-xs text-on-surface-variant" aria-label="CSV format guide">
                <thead>
                  <tr className="text-left">
                    <th className="pr-6 pb-2 font-semibold text-on-surface">Column</th>
                    <th className="pr-6 pb-2 font-semibold text-on-surface">Required</th>
                    <th className="pb-2 font-semibold text-on-surface">Notes</th>
                  </tr>
                </thead>
                <tbody className="space-y-1">
                  {[
                    ['full_name', 'Yes', 'Employee\'s full name'],
                    ['email', 'Yes', 'Used to send the invite email'],
                    ['role', 'No', 'employee (default), manager, hr_admin, super_admin'],
                    ['department_id', 'No', 'UUID from departments table'],
                    ['position', 'No', 'Job title / position'],
                    ['phone', 'No', 'Phone number'],
                    ['hire_date', 'No', 'YYYY-MM-DD format'],
                    ['birthday', 'No', 'YYYY-MM-DD format'],
                  ].map(([col, req, note]) => (
                    <tr key={col}>
                      <td className="pr-6 py-1 font-mono">{col}</td>
                      <td className={`pr-6 py-1 font-medium ${req === 'Yes' ? 'text-error' : 'text-on-surface-variant'}`}>{req}</td>
                      <td className="py-1">{note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {isImporting && (
          <div role="status" aria-live="polite" aria-label="Import in progress" className="sr-only">
            Importing employees, please wait…
          </div>
        )}
      </div>
    </main>
  )
}
