'use client'

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { User } from './types'
import { startRealtimeSync, stopRealtimeSync } from './ula/storage'

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  /** The login could not be checked (server or database not reachable). Nobody was signed out. */
  sessionError: string | null
  login: (identifier: string, password: string, rememberMe?: boolean) => Promise<{ success: boolean; error?: string }>
  logout: () => Promise<void>
  refreshSession: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionError, setSessionError] = useState<string | null>(null)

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
          setSessionError(null)
          startRealtimeSync()
          return
        }
      }
      // Only 401 means "not signed in". Any other failure leaves the login as it is.
      if (res.status !== 401) {
        const json = await res.json().catch(() => null)
        setSessionError(json?.error || `Your login could not be checked (HTTP ${res.status}). Please try again.`)
        return
      }
      setUser(null)
      setSessionError(null)
      stopRealtimeSync()
    } catch (e) {
      console.error('Error verifying server session', e)
      setSessionError('The server could not be reached to check your login. Please try again.')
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
        sessionError,
        login,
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
