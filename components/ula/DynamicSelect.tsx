'use client'

import React from 'react'
import { useDropdownOptions } from '@/lib/dropdowns'
import { SearchableSelectField } from './ui'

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

/** Reusable centralized searchable dropdown backed by Settings -> Dropdown Management (Supabase live). */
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
    <SearchableSelectField
      label={label}
      value={value ?? ''}
      onChange={onChange}
      options={options.map((o) => ({ value: o.value, label: o.label }))}
      required={required}
      disabled={disabled}
      placeholder={placeholder || (loading ? 'Loading options…' : 'Select…')}
      searchPlaceholder={`Search ${label.toLowerCase()}…`}
      hint={hint}
      error={error}
      span2={span2}
    />
  )
}
