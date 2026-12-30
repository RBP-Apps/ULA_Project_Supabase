'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  SolarPanel,
  Building2,
  LogOut,
  X,
  ChevronRight,
  Sparkles,
} from 'lucide-react'
import { navItems, navGroups } from '@/lib/nav-config'
import { useAuth } from '@/lib/auth-context'
import { useAllowedPages } from '@/components/ula/users/roles'
import { isPagePermitted } from '@/lib/permissions'

interface SidebarProps {
  collapsed: boolean
  mobileOpen: boolean
  onCloseMobile: () => void
}

export function Sidebar({ collapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname()
  const { user, logout } = useAuth()
  const navRef = React.useRef<HTMLElement>(null)

  const allowed = useAllowedPages()

  // Pages low in the menu: keep the open one in view
  React.useEffect(() => {
    const nav = navRef.current
    const item = nav?.querySelector<HTMLElement>('.nav-item.active')
    if (!nav || !item) return
    const n = nav.getBoundingClientRect()
    const i = item.getBoundingClientRect()
    if (i.bottom > n.bottom) nav.scrollTop += i.bottom - n.bottom + 12
    else if (i.top < n.top) nav.scrollTop -= n.top - i.top + 12
  }, [pathname, allowed, mobileOpen])

  const isAllowed = (path: string) => isPagePermitted(path, allowed, user?.isAdmin)

  const handleSidebarWheel = (e: React.WheelEvent<HTMLElement>) => {
    // Stop the wheel event from bubbling out to any parent container
    e.stopPropagation()

    // If mouse is wheeling over brand header or bottom card, smoothly forward scroll to nav items
    if (navRef.current && !navRef.current.contains(e.target as Node)) {
      navRef.current.scrollTop += e.deltaY
    }
  }

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        onWheel={handleSidebarWheel}
        className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''
          }`}
      >
        {/* Brand Row */}
        <div className="sidebar-brand">
          <Link href="/dashboard" className="brand-lockup" onClick={onCloseMobile}>
            <span className="brand-mark">
              <SolarPanel className="w-5 h-5 text-white" />
            </span>
            {!collapsed && (
              <span className="brand-name">
                surya<span>setu</span>
              </span>
            )}
          </Link>
          <button
            className="mobile-close"
            aria-label="Close navigation"
            onClick={onCloseMobile}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Project Switcher */}
        <div className="project-switcher">
          <Building2 className="project-icon shrink-0 w-4 h-4" />
          {!collapsed && (
            <div className="project-copy">
              <strong>ULA · Chhattisgarh</strong>
              <span>CSPDCL Solar Control</span>
            </div>
          )}
        </div>

        {/* Nav Items Grouped */}
        <nav ref={navRef} className="side-nav">
          {navGroups.map((group) => {
            const items = navItems.filter((n) => n.group === group && isAllowed(n.path))
            if (items.length === 0) return null

            return (
              <div className="nav-group" key={group}>
                {!collapsed && <p className="nav-label">{group}</p>}
                {items.map(({ label, path, icon: Icon }) => {
                  const isActive =
                    path === '/dashboard'
                      ? pathname === '/dashboard' || pathname === '/'
                      : pathname.startsWith(path)

                  return (
                    <Link
                      key={path}
                      href={path}
                      onClick={onCloseMobile}
                      className={`nav-item ${isActive ? 'active' : ''}`}
                      title={collapsed ? label : undefined}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!collapsed && <span>{label}</span>}
                    </Link>
                  )
                })}
              </div>
            )
          })}
        </nav>

        {/* Sidebar Bottom: User card & Logout */}
        <div className="sidebar-bottom">
          <button
            className="nav-item sign-out-btn !text-red-600 !bg-red-50 hover:!bg-red-100 hover:!text-red-700 transition-colors duration-200"
            onClick={logout}
            title="Sign out"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>

          <div className="user-mini">
            <span className="avatar">{user?.avatar || ''}</span>
            {!collapsed && (
              <div className="user-info-text">
                <strong>{user?.name || ''}</strong>
                <small>{user?.role || ''}</small>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  )
}
