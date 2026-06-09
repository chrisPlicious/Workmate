import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { markNotificationRead } from '@/lib/notifications'
import type { Notification } from '@/types'

interface PayslipMeta {
  from_email?: string
  from_name?: string
  subject?: string
  html_body?: string
  received_at?: string
}

const IFRAME_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:;"

export default function PayslipViewerPage() {
  const { notificationId } = useParams<{ notificationId: string }>()
  const navigate = useNavigate()
  const [notification, setNotification] = useState<Notification | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (notificationId) load(notificationId)
  }, [notificationId])

  async function load(id: string) {
    setLoading(true)
    try {
      const { data, error: fetchErr } = await supabase
        .from('notifications')
        .select('*')
        .eq('id', id)
        .single()

      if (fetchErr || !data) {
        setError('Payslip not found')
        return
      }
      if (data.type !== 'payslip') {
        setError('This notification is not a payslip')
        return
      }
      setNotification(data as Notification)
      if (!data.is_read) await markNotificationRead(id)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load payslip')
    } finally {
      setLoading(false)
    }
  }

  const meta = (notification?.metadata ?? null) as PayslipMeta | null
  const htmlBody = meta?.html_body ?? ''
  const srcDoc = htmlBody
    ? `<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="${IFRAME_CSP}"></head><body style="margin:0;padding:16px;font-family:sans-serif;">${htmlBody}</body></html>`
    : ''

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-sm text-on-surface-variant hover:text-on-surface transition-colors"
          aria-label="Go back"
        >
          <span className="material-symbols-outlined text-base">arrow_back</span>
          Back
        </button>
        <h1 className="text-xl font-bold text-on-surface">Payslip Viewer</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <span className="material-symbols-outlined animate-spin text-4xl text-primary">
            progress_activity
          </span>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center">
          <span className="material-symbols-outlined text-4xl text-red-500">error</span>
          <p className="mt-2 text-sm text-red-600">{error}</p>
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-outline-variant bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <span className="material-symbols-outlined text-primary">payments</span>
                <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary">
                  <span className="material-symbols-outlined text-white" style={{ fontSize: '10px' }}>
                    mail
                  </span>
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-on-surface">
                  {meta?.subject ?? notification?.title ?? 'Payslip'}
                </p>
                <p className="mt-0.5 text-sm text-on-surface-variant">
                  From:{' '}
                  {meta?.from_name ? `${meta.from_name} ` : ''}
                  {meta?.from_email ? `<${meta.from_email}>` : 'Unknown'}
                </p>
                <p className="mt-0.5 text-sm text-on-surface-variant">
                  Received:{' '}
                  {meta?.received_at
                    ? new Date(meta.received_at).toLocaleString()
                    : new Date(notification!.created_at).toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          {srcDoc ? (
            <div className="overflow-hidden rounded-xl border border-outline-variant bg-white">
              <iframe
                title="Payslip content"
                srcDoc={srcDoc}
                sandbox=""
                referrerPolicy="no-referrer"
                className="h-[600px] w-full border-0"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-outline-variant bg-white p-12 text-center">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant">
                inbox
              </span>
              <p className="mt-2 text-sm text-on-surface-variant">No payslip content available</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
