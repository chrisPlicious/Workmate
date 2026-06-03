import { useEffect, useRef, useState } from 'react'
import {
  listKnowledgeDocuments,
  uploadKnowledgeDocument,
  toggleKnowledgeDocument,
  deleteKnowledgeDocument,
  getDocumentDownloadUrl,
} from '@/lib/knowledge'
import type { KnowledgeDocument, KnowledgeDocumentLabel } from '@/types'

const LABEL_OPTIONS: { value: KnowledgeDocumentLabel; label: string }[] = [
  { value: 'policy', label: 'Policy' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'handbook', label: 'Handbook' },
  { value: 'benefits', label: 'Benefits' },
]

const LABEL_COLORS: Record<KnowledgeDocumentLabel, string> = {
  policy: 'bg-blue-100 text-blue-700',
  onboarding: 'bg-green-100 text-green-700',
  handbook: 'bg-purple-100 text-purple-700',
  benefits: 'bg-amber-100 text-amber-700',
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState<KnowledgeDocument[]>([])
  const [loading, setLoading] = useState(true)
  const [showUpload, setShowUpload] = useState(false)
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadLabel, setUploadLabel] = useState<KnowledgeDocumentLabel>('policy')
  const [uploading, setUploading] = useState(false)
  const [filter, setFilter] = useState<KnowledgeDocumentLabel | 'all'>('all')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      setDocs(await listKnowledgeDocuments(false))
    } finally {
      setLoading(false)
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file || !uploadTitle.trim()) return
    setUploading(true)
    try {
      await uploadKnowledgeDocument(file, { title: uploadTitle.trim(), label: uploadLabel })
      setShowUpload(false)
      setUploadTitle('')
      setUploadLabel('policy')
      if (fileRef.current) fileRef.current.value = ''
      await load()
    } finally {
      setUploading(false)
    }
  }

  async function handleToggle(doc: KnowledgeDocument) {
    await toggleKnowledgeDocument(doc.id, !doc.is_active)
    setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, is_active: !d.is_active } : d)))
  }

  async function handleDelete(doc: KnowledgeDocument) {
    if (!confirm(`Delete "${doc.title}"? This cannot be undone.`)) return
    await deleteKnowledgeDocument(doc.id, doc.file_path)
    setDocs((prev) => prev.filter((d) => d.id !== doc.id))
  }

  async function handleDownload(doc: KnowledgeDocument) {
    const url = await getDocumentDownloadUrl(doc.file_path)
    window.open(url, '_blank', 'noopener')
  }

  const filtered = filter === 'all' ? docs : docs.filter((d) => d.label === filter)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Knowledge Base Manager</h1>
          <p className="text-sm text-on-surface-variant">
            Manage company policies, handbooks, and standard operating procedures.
          </p>
        </div>
        <button
          onClick={() => setShowUpload(true)}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
        >
          <span className="material-symbols-outlined text-base">upload_file</span>
          Upload Document
        </button>
      </div>

      {/* Upload form */}
      {showUpload && (
        <form
          onSubmit={handleUpload}
          className="rounded-xl border border-outline-variant bg-white p-5 space-y-3"
        >
          <h2 className="font-semibold text-on-surface">Upload Document</h2>
          <div className="space-y-2">
            <label htmlFor="doc-title" className="block text-sm font-medium text-on-surface">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              id="doc-title"
              required
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="e.g. Employee Handbook 2026"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label htmlFor="doc-label" className="block text-sm font-medium text-on-surface">
                Category
              </label>
              <select
                id="doc-label"
                value={uploadLabel}
                onChange={(e) => setUploadLabel(e.target.value as KnowledgeDocumentLabel)}
                className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {LABEL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="doc-file" className="block text-sm font-medium text-on-surface">
                File <span className="text-red-500">*</span>
              </label>
              <input
                id="doc-file"
                ref={fileRef}
                type="file"
                required
                accept=".pdf,.doc,.docx,.txt"
                className="w-full text-sm text-on-surface-variant file:mr-2 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-1 file:text-xs file:font-medium file:text-primary hover:file:bg-primary/20"
              />
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={uploading}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {uploading ? 'Uploading…' : 'Upload'}
            </button>
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="rounded-lg border border-outline-variant px-4 py-2 text-sm text-on-surface-variant hover:bg-surface-low transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Filter chips */}
      <div className="flex flex-wrap gap-2">
        {(['all', ...LABEL_OPTIONS.map((o) => o.value)] as const).map((val) => (
          <button
            key={val}
            onClick={() => setFilter(val)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              filter === val
                ? 'bg-primary text-white'
                : 'border border-outline-variant text-on-surface-variant hover:bg-surface-low'
            }`}
          >
            {val === 'all' ? 'All' : LABEL_OPTIONS.find((o) => o.value === val)?.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <span className="material-symbols-outlined animate-spin text-4xl text-primary">
            progress_activity
          </span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-white p-12 text-center">
          <span className="material-symbols-outlined text-4xl text-on-surface-variant">library_books</span>
          <p className="mt-2 text-sm text-on-surface-variant">No documents yet. Upload one to get started.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-outline-variant bg-white divide-y divide-outline-variant">
          {filtered.map((doc) => (
            <div key={doc.id} className={`flex items-center gap-3 p-4 ${!doc.is_active ? 'opacity-50' : ''}`}>
              <span className="material-symbols-outlined shrink-0 text-on-surface-variant">
                {doc.mime_type === 'application/pdf' ? 'picture_as_pdf' : 'description'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium text-on-surface">{doc.title}</p>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${LABEL_COLORS[doc.label]}`}>
                    {doc.label}
                  </span>
                  {!doc.is_active && (
                    <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">
                      Inactive
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  {doc.file_name} · {formatBytes(doc.file_size)}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  onClick={() => handleDownload(doc)}
                  className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-low transition-colors"
                  aria-label="Download document"
                >
                  <span className="material-symbols-outlined text-base">download</span>
                </button>
                <button
                  onClick={() => handleToggle(doc)}
                  className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-low transition-colors"
                  aria-label={doc.is_active ? 'Deactivate document' : 'Activate document'}
                  title={doc.is_active ? 'Deactivate' : 'Activate'}
                >
                  <span className="material-symbols-outlined text-base">
                    {doc.is_active ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
                <button
                  onClick={() => handleDelete(doc)}
                  className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 transition-colors"
                  aria-label="Delete document"
                >
                  <span className="material-symbols-outlined text-base">delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
