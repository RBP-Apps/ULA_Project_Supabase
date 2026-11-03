import { MODULES_1_TO_7 } from './modules-1-to-7'
import { MODULES_8_TO_14 } from './modules-8-to-14'
import { MODULES_15_TO_21 } from './modules-15-to-21'
import type { GuidanceModule, Language, LocalizedString } from './types'

export * from './types'

export const GUIDANCE_MODULES: GuidanceModule[] = [
  ...MODULES_1_TO_7,
  ...MODULES_8_TO_14,
  ...MODULES_15_TO_21,
]

export function getLocalizedText(item: LocalizedString | undefined, lang: Language, fallback = ''): string {
  if (!item) return fallback
  return item[lang] || item.en || fallback
}

