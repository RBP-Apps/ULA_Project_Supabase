'use client'

import React from 'react'
import { useDropdownOptions } from '@/lib/dropdowns'

interface DynamicSelectProps {
  category: string
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  disabled?: boolean
  placeholder?: string
  hint?: string
  error?: string
  span2?: boolean
}

/** Reusable centralized dropdown backed by Settings -> Dropdown Management (Supabase live). */
export function DynamicSelect({
  category,
  label,
  value,
  onChange,
  required,
  disabled,
  placeholder,
  hint,
  error,
  span2,
}: DynamicSelectProps) {
  const { options, loading } = useDropdownOptions(category, value)

  return (
    <label className={`field ${span2 ? 'span-2' : ''}`}>
      <span>
        {label}
        {required && ' *'}
      </span>
      <select
        value={value ?? ''}
        disabled={disabled}
        required={required}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{placeholder || (loading ? 'Loading options…' : 'Select…')}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error ? <small className="err">{error}</small> : hint ? <small className="hint">{hint}</small> : null}
    </label>
  )
}
