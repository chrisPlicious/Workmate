import { useEffect, useRef, useState, useCallback } from 'react'
import {
  listKnowledgeDocuments,
  uploadKnowledgeDocument,
  toggleKnowledgeDocument,
  deleteKnowledgeDocument,
  getDocumentDownloadUrl,
  getDocumentChunkCount,
} from '@/lib/knowledge'
import { embedDocument } from '@/lib/ai'
import type { KnowledgeDocument, KnowledgeDocumentLabel } from '@/types'

const LABEL_OPTIONS: { value: KnowledgeDocumentLabel; label: string }[] = [
  { value: 'policy', label: 'Policy' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'handbook', label: 'Handbook' },
  { value: 'benefits', label: 'Benefits' },
]

const LABEL_COLORS: Record<KnowledgeDocumentLabel, string> = {
  policy: 'bg-primary/10 text-primary',
  onboarding: 'bg-green-100 text-green-700',
  handbook: 'bg-secondary/10 text-secondary',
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
  const [chunkCounts, setChunkCounts] = useState<Record<string, number>>({})
  const [embedding, setEmbedding] = useState<string | null>(null)
  const [embedError, setEmbedError] = useState<Record<string, string>>({})
  const [dragOver, setDragOver] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      const list = await listKnowledgeDocuments(false)
      setDocs(list)
      // Fetch chunk counts for all docs in parallel
      const counts = await Promise.all(list.map((d) => getDocumentChunkCount(d.id)))
      setChunkCounts(Object.fromEntries(list.map((d, i) => [d.id, counts[i]])))
    } finally {
      setLoading(false)
    }
  }

  async function handleEmbed(doc: KnowledgeDocument) {
    setEmbedding(doc.id)
    setEmbedError((prev) => { const n = { ...prev }; delete n[doc.id]; return n })
    try {
      const result = await embedDocument(doc.id)
      setChunkCounts((prev) => ({ ...prev, [doc.id]: result.chunks_created }))
    } catch (err) {
      setEmbedError((prev) => ({
        ...prev,
        [doc.id]: err instanceof Error ? err.message : 'Embedding failed',
      }))
    } finally {
      setEmbedding(null)
    }
  }

  const handleFileDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) setSelectedFile(file)
  }, [])

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    setSelectedFile(file)
  }, [])

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault()
    const file = selectedFile
    if (!file || !uploadTitle.trim()) return
    setUploading(true)
    try {
      await uploadKnowledgeDocument(file, { title: uploadTitle.trim(), label: uploadLabel })
      setShowUpload(false)
      setUploadTitle('')
      setUploadLabel('policy')
      setSelectedFile(null)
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
          <div className="grid grid-cols-2 gap-3 items-start">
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
            <div className="space-y-2 col-span-2">
              <label className="block text-sm font-medium text-on-surface">
                File <span className="text-red-500">*</span>
              </label>
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleFileDrop}
                onClick={() => fileRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors ${
                  dragOver
                    ? 'border-primary bg-primary/5'
                    : 'border-outline-variant hover:border-primary hover:bg-surface-low'
                }`}
              >
                <span className="material-symbols-outlined text-3xl text-on-surface-variant">upload_file</span>
                {selectedFile ? (
                  <p className="text-sm font-medium text-primary">{selectedFile.name}</p>
                ) : (
                  <>
                    <p className="text-sm text-on-surface-variant">
                      Drag & drop a file here, or <span className="font-medium text-primary">choose file</span>
                    </p>
                    <p className="text-xs text-on-surface-variant">PDF, Word, or TXT · max 50 MB</p>
                  </>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>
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
                <div className="mt-0.5 flex items-center gap-2 text-xs text-on-surface-variant">
                  <span>{doc.file_name} · {formatBytes(doc.file_size)}</span>
                  {chunkCounts[doc.id] !== undefined && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${chunkCounts[doc.id] > 0 ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                      {chunkCounts[doc.id] > 0 ? `${chunkCounts[doc.id]} chunks` : 'Not embedded'}
                    </span>
                  )}
                </div>
                {embedError[doc.id] && (
                  <p className="mt-0.5 text-[10px] text-red-500">{embedError[doc.id]}</p>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  onClick={() => handleEmbed(doc)}
                  disabled={embedding === doc.id}
                  className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-low transition-colors disabled:opacity-50"
                  aria-label="Embed document for AI search"
                  title={chunkCounts[doc.id] > 0 ? 'Re-embed document' : 'Embed document'}
                >
                  <span className={`material-symbols-outlined text-base ${embedding === doc.id ? 'animate-spin' : chunkCounts[doc.id] > 0 ? 'text-green-500' : ''}`}>
                    {embedding === doc.id ? 'progress_activity' : 'neurology'}
                  </span>
                </button>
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
