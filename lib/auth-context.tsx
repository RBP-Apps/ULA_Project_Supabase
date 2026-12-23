'use client'

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { User } from './types'
import { startRealtimeSync, stopRealtimeSync } from './ula/storage'

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (identifier: string, password: string, rememberMe?: boolean) => Promise<{ success: boolean; error?: string }>
  signup: (data: {
    name: string
    email: string
    password: string
    role?: string
    entity?: string
    mobile?: string
  }) => Promise<{ success: boolean; error?: string }>
  logout: () => Promise<void>
  refreshSession: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', {
        credentials: 'include',
        cache: 'no-store',
      })
      if (res.ok) {
        const json = await res.json()
        if (json.user) {
          setUser(json.user as User)
          startRealtimeSync()
          return
        }
      }
      setUser(null)
      stopRealtimeSync()
    } catch (e) {
      console.error('Error verifying server session', e)
      setUser(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshSession()
  }, [refreshSession])

  const login = async (
    identifier: string,
    password: string,
    rememberMe = true
  ): Promise<{ success: boolean; error?: string }> => {
    const cleanIdentifier = (identifier || '').trim()
    if (!cleanIdentifier || !password) {
      return { success: false, error: 'Please provide both email/username and password.' }
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier: cleanIdentifier, password, rememberMe }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.user) {
        return { success: false, error: json.error || 'Invalid credentials.' }
      }
      setUser(json.user as User)
      startRealtimeSync()
      return { success: true }
    } catch (e: any) {
      return { success: false, error: e?.message || 'Unable to reach authentication server.' }
    }
  }

  const signup = async (data: {
    name: string
    email: string
    password: string
    role?: string
    entity?: string
    mobile?: string
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.user) {
        return { success: false, error: json.error || 'Failed to create account.' }
      }
      setUser(json.user as User)
      startRealtimeSync()
      return { success: true }
    } catch (e: any) {
      return { success: false, error: e?.message || 'Unable to reach registration server.' }
    }
  }

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    } catch {
      /* ignore */
    }
    setUser(null)
    stopRealtimeSync()
    if (typeof window !== 'undefined') {
      window.location.href = '/login'
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        signup,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
