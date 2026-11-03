import React from 'react'
import type { Metadata } from 'next'
import { GuidanceView } from '@/components/guidance/GuidanceView'

export const metadata: Metadata = {
  title: 'Interactive Project Guidance & Training Manual · SuryaSetu CSPDCL ULA',
  description: 'Comprehensive step-by-step interactive workflow training manual and user guide for end-to-end solar project execution.',
}

export default function GuidancePage() {
  return <GuidanceView />
}
