import { useRegisterSW } from 'virtual:pwa-register/react'

export default function PWAUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      if (r) {
        setInterval(() => r.update(), 60 * 60 * 1000)
      }
    },
  })

  if (!needRefresh) return null

  return (
    <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-xl bg-on-surface px-4 py-3 shadow-xl lg:bottom-6">
      <span className="material-symbols-outlined text-white icon-sm">system_update</span>
      <p className="text-sm text-white">New version available</p>
      <button
        onClick={() => updateServiceWorker(true)}
        className="rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-white hover:bg-primary-700 transition-colors"
      >
        Update
      </button>
      <button
        onClick={() => setNeedRefresh(false)}
        className="text-white/60 hover:text-white transition-colors"
      >
        <span className="material-symbols-outlined icon-sm">close</span>
      </button>
    </div>
  )
}
