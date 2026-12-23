'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  ChevronRight,
  Shield,
  AlertCircle,
} from 'lucide-react'
import { useAuth } from '@/lib/auth-context'

export function LoginForm() {
  const router = useRouter()
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const cleanIdentifier = email.trim()
    if (!cleanIdentifier || !password) {
      setError('Please provide both email/username and password.')
      return
    }

    setIsSubmitting(true)
    const result = await login(cleanIdentifier, password, rememberMe)
    setIsSubmitting(false)

    if (result.success) {
      router.push('/dashboard')
    } else {
      setError(result.error || 'Failed to sign in.')
    }
  }

  return (
    

    <div className="auth-form-container w-full flex items-center justify-center px-4 py-8">
  <div className="auth-card w-full !max-w-[580px] !p-8 sm:!p-10 !rounded-2xl shadow-xl">

    {/* Card Header */}
    <div className="auth-card-top flex items-center !gap-5 !mb-5">
      <div className="auth-icon-badge !w-16 !h-16 !rounded-2xl flex items-center justify-center bg-teal-50">
        <LockKeyhole className="w-8 h-8 text-teal-600" />
      </div>

      <div>
        <span className="auth-kicker !text-sm font-semibold tracking-widest uppercase">
          Secure Access
        </span>

        <h2 className="auth-title !text-3xl sm:!text-4xl !font-bold mt-1">
          Welcome back
        </h2>
      </div>
    </div>

    <p className="auth-subtitle !text-base !leading-relaxed !mb-8">
      Sign in to access your ULA project execution workspace.
    </p>

    {/* Error message */}
    {error && (
      <div className="auth-error-box !p-4 !rounded-xl !mb-5 flex items-center gap-3">
        <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
        <span className="text-sm font-medium">{error}</span>
      </div>
    )}

    <form onSubmit={handleSubmit} className="auth-form !space-y-6">

      {/* Email field */}
      <div className="auth-field !space-y-2">
        <label
          htmlFor="login-email"
          className="!text-base !font-semibold"
        >
          Official Email or Username
        </label>

        <div className="auth-input-wrap !h-[58px] !rounded-xl">
          <Mail className="auth-input-icon !w-5 !h-5" />

          <input
            id="login-email"
            type="text"
            placeholder="admin@suryasetu.gov.in or admin"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="!text-base !h-full w-full"
            required
          />
        </div>
      </div>

      {/* Password field */}
      <div className="auth-field !space-y-2">

        <div className="auth-field-header flex items-center justify-between gap-2">
          <label
            htmlFor="login-password"
            className="!text-base !font-semibold"
          >
            Password
          </label>

          <button
            type="button"
            onClick={() =>
              alert(
                'For password reset, contact CSPDCL IT Desk or use demo credentials.'
              )
            }
            className="auth-link-sm !text-sm !font-semibold hover:underline"
          >
            Forgot password?
          </button>
        </div>

        <div className="auth-input-wrap !h-[58px] !rounded-xl">
          <LockKeyhole className="auth-input-icon !w-5 !h-5" />

          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="!text-base !h-full w-full"
            required
          />

          <button
            type="button"
            className="auth-input-toggle !p-3"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={
              showPassword ? 'Hide password' : 'Show password'
            }
          >
            {showPassword ? (
              <EyeOff className="w-5 h-5" />
            ) : (
              <Eye className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Remember me */}
      <div className="auth-options !py-1">
        <label className="auth-checkbox flex items-center !gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="!w-5 !h-5 accent-teal-600 cursor-pointer"
          />

          <span className="!text-base font-medium">
            Remember this session
          </span>
        </label>
      </div>

      {/* Submit button */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="auth-submit-btn w-full !h-[58px] !rounded-xl !text-lg !font-semibold flex items-center justify-center gap-3 transition-all duration-300 hover:shadow-lg active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
      >
        <span>
          {isSubmitting ? 'Signing in...' : 'Sign in to Dashboard'}
        </span>

        <ChevronRight className="w-5 h-5" />
      </button>
    </form>

    {/* Switch to Signup */}
    <div className="auth-switch-foot !mt-8 !pt-6 border-t border-gray-200 text-center">
      <p className="!text-base">
        Don't have an account yet?{' '}

        <Link
          href="/signup"
          className="auth-switch-link !text-base !font-bold hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>

  </div>
</div>
  )
}
