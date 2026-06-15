import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import BottomNav from './BottomNav'
import ChatWidget from '@/components/ai/ChatWidget'
import { NotificationsProvider } from '@/contexts/NotificationsContext'

export default function AppShell() {
  return (
    <NotificationsProvider>
    <div className="flex h-screen overflow-hidden bg-transparent">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex">
        <Sidebar />
      </div>

      {/* Main area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar />
        {/* Main content */}
        <main className="flex-1 overflow-y-auto mt-10">
          <div className="mx-auto max-w-7xl p-4 sm:p-6">
            <Outlet />
          </div>
        </main>
        {/* Mobile bottom nav */}
        <div className="lg:hidden">
          <BottomNav />
        </div>
      </div>

      {/* Floating AI chat widget — hidden on /ai/chat */}
      <ChatWidget />
    </div>
    </NotificationsProvider>
  )
}
