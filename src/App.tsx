import { RouterProvider } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'
import { router } from '@/router'
import PWAUpdatePrompt from '@/components/pwa/PWAUpdatePrompt'

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
      <PWAUpdatePrompt />
    </AuthProvider>
  )
}
