'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { Loader2 } from 'lucide-react'

export default function RootPage() {
  const router = useRouter()
  const { isAuthenticated, isLoading, sessionError } = useAuth()

  useEffect(() => {
    if (!isLoading) {
      // The dashboard shows the message and a retry button when the login could not be checked
      if (isAuthenticated || sessionError) {
        router.replace('/dashboard')
      } else {
        router.replace('/login')
      }
    }
  }, [isAuthenticated, isLoading, sessionError, router])

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#f4f7f9]">
      <div className="flex flex-col items-center gap-3 text-slate-600">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
        <p className="text-sm font-medium">Entering SuryaSetu Control Room...</p>
      </div>
    </div>
  )
}
