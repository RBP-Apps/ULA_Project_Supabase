'use client'

import React, { useState, useEffect, useRef, Suspense } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { useAuth } from '@/lib/auth-context'
import { useDbStatus, syncWithSupabase } from '@/lib/ula/storage'
import { useAllowedPages } from '@/components/ula/users/roles'
import { isPagePermitted } from '@/lib/permissions'
import { Loader2, AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react'
import { Toaster } from '@/components/ula/ui'
import { SmartWorkflowOverlay } from '@/components/guidance/SmartWorkflowOverlay'
import { ProcessFocusBanner } from '@/components/ula/ProcessAction'

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const contentRef = useRef<HTMLElement>(null)
  const { isAuthenticated, isLoading, user, sessionError, refreshSession } = useAuth()
  const dbStatus = useDbStatus()
  const allowed = useAllowedPages()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !sessionError) {
      router.push('/login')
    }
  }, [isAuthenticated, isLoading, sessionError, router])

  // Reset scroll position on route change
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0
    }
  }, [pathname])

  // Automatically label table cells for responsive mobile and tablet card views
  useEffect(() => {
    const updateTableLabels = () => {
      const tables = document.querySelectorAll('.table-wrap table, .table-scroll table, table')
      tables.forEach((table) => {
        if (table.classList.contains('no-card-view')) return
        const headerThs = table.querySelectorAll('thead th')
        if (headerThs.length === 0) return
        const headers = Array.from(headerThs).map((th) => th.textContent?.trim() || '')
        const rows = table.querySelectorAll('tbody tr')
        rows.forEach((tr) => {
          const cells = tr.querySelectorAll('td')
          cells.forEach((td, idx) => {
            const h = headers[idx]
            if (h && td.getAttribute('data-label') !== h) {
              td.setAttribute('data-label', h)
            }
          })
        })
      })
    }

    updateTableLabels()
    const observer = new MutationObserver(updateTableLabels)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [pathname])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f4f7f9]">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
          <p className="text-sm font-medium">Verifying session with server...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated && sessionError) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f4f7f9]">
        <div role="alert" className="card p-12 text-center max-w-lg mx-auto">
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-800">Could not check your login</h2>
          <p className="text-sm text-slate-500 mt-1 mb-4">{sessionError}</p>
          <button type="button" className="primary-btn" onClick={() => void refreshSession()}>
            <RefreshCw className="w-4 h-4" /> Try again
          </button>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return null
  }

  // Enforce allowedPages (page-level & tab-level) route restriction using backend-verified permissions
  const isRouteAllowed = isPagePermitted(pathname, allowed, user?.isAdmin)

  return (
    <div className="app-shell">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="main-content">
        <Topbar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed(!collapsed)}
          onOpenMobile={() => setMobileOpen(true)}
        />

        {dbStatus.error && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '8px 20px',
              background: '#fef2f2',
              borderBottom: '1px solid #fecaca',
              color: '#991b1b',
              fontSize: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{dbStatus.error}</span>
            </div>
            <button
              type="button"
              className="outline-btn btn-sm"
              onClick={() => void syncWithSupabase(true)}
              style={{ borderColor: '#fca5a5', color: '#991b1b' }}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        )}

        <main ref={contentRef} className="content-scroll">
          {!dbStatus.isLoaded && dbStatus.isSyncing ? (
            <div className="flex items-center justify-center min-h-[360px]">
              <div className="flex flex-col items-center gap-2 text-slate-500">
                <Loader2 className="w-7 h-7 animate-spin text-teal-600" />
                <p className="text-sm font-medium">Loading live data from database...</p>
              </div>
            </div>
          ) : !isRouteAllowed ? (
            <div className="page-wrap">
              <div className="card p-12 text-center max-w-lg mx-auto">
                <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto mb-3" />
                <h2 className="text-lg font-bold text-slate-800">Access Restricted</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Your account does not have permission to open <strong>{pathname}</strong>. Contact your administrator to request access.
                </p>
              </div>
            </div>
          ) : (
            <>
              <SmartWorkflowOverlay />
              <Suspense fallback={null}>
                <ProcessFocusBanner />
              </Suspense>
              {children}
            </>
          )}
        </main>
      </div>
      <Toaster />
    </div>
  )
}
