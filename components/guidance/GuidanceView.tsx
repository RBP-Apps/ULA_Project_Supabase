'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import {
  GraduationCap,
  BookOpen,
  CheckCircle2,
  Circle,
  Search,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  Sparkles,
  AlertTriangle,
  FileText,
  Paperclip,
  Check,
  ChevronRight,
  ChevronDown,
  RotateCcw,
  Info,
  Clock,
  Layers,
  LayoutDashboard,
  FileCheck2,
  BriefcaseBusiness,
  ClipboardList,
  ClipboardCheck,
  BarChart3,
  ShoppingCart,
  Truck,
  HardHat,
  ShieldCheck,
  PackageCheck,
  WalletCards,
  Gauge,
  Settings2,
  Users,
  Languages,
  Copy,
  Table as TableIcon,
  HelpCircle,
  Building,
  Calendar,
  DollarSign,
  Compass,
} from 'lucide-react'
import {
  GUIDANCE_MODULES,
  type GuidanceModule,
  type Language,
  type LocalizedString,
  getLocalizedText,
} from '@/lib/guidance'

const ICON_MAP: Record<string, React.ElementType> = {
  LayoutDashboard,
  FileCheck2,
  BriefcaseBusiness,
  ClipboardList,
  ClipboardCheck,
  BarChart3,
  ShoppingCart,
  Truck,
  HardHat,
  ShieldCheck,
  FileText,
  PackageCheck,
  WalletCards,
  Gauge,
  Settings2,
  Users,
  GraduationCap,
}

const UI_STRINGS = {
  en: {
    pageTitle: 'Interactive Project Guidance & Training Manual',
    pageSubtitle: 'End-to-end practical walkthrough for executing CSPDCL Rooftop Solar Tenders from Contract to Final Payment.',
    searchPlaceholder: 'Search modules, buttons, fields, documents, or troubleshooting...',
    allGroups: 'All Modules',
    completedCount: 'Modules Completed',
    resetProgress: 'Reset Progress',
    prevStep: 'Previous Step',
    nextStep: 'Next Step',
    goToModule: 'Go to Module',
    markDone: 'Mark as Done',
    completed: 'Completed',
    stepOf: 'Step',
    of: 'of',
    tabOverview: '📋 Purpose & Overview',
    tabDataSources: '📁 Where Do I Get This Data?',
    tabFields: '📝 Field-by-Field Guide',
    tabExamples: '💡 Practical Example',
    tabTutorial: '🚀 Step-by-Step Tutorial',
    tabMistakes: '⚠️ Mistakes & FAQs',
    whyRequired: 'Why is this required?',
    whereToFind: 'Where to find it?',
    howToFill: 'How to fill it?',
    exampleValue: 'Example Value',
    mandatory: 'Mandatory',
    optional: 'Optional',
    commonMistakes: 'Common Mistakes',
    copyExample: 'Copy',
    copied: 'Copied!',
    whoFills: 'Who Fills It',
    whenToUse: 'When to Open',
    dataSource: 'Data Source',
    documentSource: 'Document Source',
    dependency: 'Prerequisites / Dependency',
    expectedResult: 'Expected Result',
    nextAction: 'Next Action',
    keyButtons: 'Key Action Buttons',
    stepBadge: 'Step',
    tutorialStep: 'Tutorial Step',
    tip: 'Pro-Tip',
    solution: 'Solution',
    impact: 'Impact',
    noModulesFound: 'No guidance modules found matching your search.',
    switchLang: 'Language / भाषा',
    viewTable: 'BOM / Configuration Table',
    finishTour: 'Finish Tour & Go to Dashboard',
  },
  hi: {
    pageTitle: 'इंटरैक्टिव प्रोजेक्ट मार्गदर्शन एवं व्यावहारिक प्रशिक्षण नियमावली',
    pageSubtitle: 'अनुबंध (Contract) से अंतिम भुगतान (Final Payment) तक CSPDCL रूफटॉप सोलर टेंडर निष्पादन की संपूर्ण चरण-दर-चरण गाइड।',
    searchPlaceholder: 'मॉड्यूल, बटन, फील्ड, दस्तावेज़ या समस्या समाधान खोजें...',
    allGroups: 'सभी मॉड्यूल्स',
    completedCount: 'मॉड्यूल पूर्ण',
    resetProgress: 'प्रगति रीसेट करें',
    prevStep: 'पिछला चरण',
    nextStep: 'अगला चरण',
    goToModule: 'मॉड्यूल खोलें',
    markDone: 'पूर्ण चिह्नित करें',
    completed: 'पूर्ण',
    stepOf: 'चरण',
    of: 'का',
    tabOverview: '📋 उद्देश्य एवं 10 मुख्य बिंदु',
    tabDataSources: '📁 यह जानकारी मुझे कहाँ से मिलेगी?',
    tabFields: '📝 प्रत्येक फील्ड का विवरण',
    tabExamples: '💡 व्यावहारिक उदाहरण एवं BOM',
    tabTutorial: '🚀 चरण-दर-चरण ट्यूटोरियल',
    tabMistakes: '⚠️ सामान्य गलतियाँ एवं सावधानियाँ',
    whyRequired: 'यह क्यों आवश्यक है?',
    whereToFind: 'यह कहाँ मिलेगा?',
    howToFill: 'इसे कैसे भरें?',
    exampleValue: 'उदाहरण मान',
    mandatory: 'अनिवार्य',
    optional: 'वैकल्पिक',
    commonMistakes: 'सामान्य गलतियाँ',
    copyExample: 'कॉपी करें',
    copied: 'कॉपी हुआ!',
    whoFills: 'कौन भरता है (Who Fills It)',
    whenToUse: 'कब खोलें (When to Open)',
    dataSource: 'डेटा स्रोत (Data Source)',
    documentSource: 'दस्तावेज़ स्रोत (Document Source)',
    dependency: 'पूर्व-शर्तें / निर्भरता (Dependency)',
    expectedResult: 'अपेक्षित परिणाम (Expected Result)',
    nextAction: 'अगला कदम (Next Action)',
    keyButtons: 'मुख्य एक्शन बटन',
    stepBadge: 'चरण',
    tutorialStep: 'ट्यूटोरियल चरण',
    tip: 'विशेष सुझाव (Pro-Tip)',
    solution: 'समाधान',
    impact: 'प्रभाव',
    noModulesFound: 'आपकी खोज के अनुसार कोई मार्गदर्शन मॉड्यूल नहीं मिला।',
    switchLang: 'भाषा / Language',
    viewTable: 'BOM / विन्यास तालिका',
    finishTour: 'ट्रेनिंग समाप्त करें और डैशबोर्ड पर जाएं',
  },
}

export function GuidanceView() {
  const [lang, setLang] = useState<Language>('en')
  const [langMenuOpen, setLangMenuOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string>('dashboard')
  const [searchQuery, setSearchQuery] = useState('')
  const [groupFilter, setGroupFilter] = useState<string>('All')
  const [activeTab, setActiveTab] = useState<'overview' | 'datasources' | 'fields' | 'examples' | 'tutorial' | 'mistakes'>('overview')
  const [tutorialIndex, setTutorialIndex] = useState(0)
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({})
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const langMenuRef = useRef<HTMLDivElement>(null)

  // Load language and progress from localStorage
  useEffect(() => {
    try {
      const savedLang = localStorage.getItem('surya_guidance_lang') as Language
      if (savedLang === 'en' || savedLang === 'hi') {
        setLang(savedLang)
      }
      const savedProgress = localStorage.getItem('surya_guidance_progress')
      if (savedProgress) {
        setCompletedSteps(JSON.parse(savedProgress))
      }
    } catch (e) {
      console.error('Failed to load guidance settings from storage', e)
    }
  }, [])

  // Close language menu on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLanguageChange = (newLang: Language) => {
    setLang(newLang)
    setLangMenuOpen(false)
    try {
      localStorage.setItem('surya_guidance_lang', newLang)
    } catch (e) {
      console.error('Failed to save language', e)
    }
  }

  const toggleCompleted = (id: string) => {
    setCompletedSteps((prev) => {
      const updated = { ...prev, [id]: !prev[id] }
      try {
        localStorage.setItem('surya_guidance_progress', JSON.stringify(updated))
      } catch (e) {
        console.error('Failed to persist progress', e)
      }
      return updated
    })
  }

  const resetAllProgress = () => {
    if (confirm(lang === 'hi' ? 'क्या आप पूरी ट्रेनिंग प्रगति रीसेट करना चाहते हैं?' : 'Are you sure you want to reset all guidance progress?')) {
      setCompletedSteps({})
      localStorage.removeItem('surya_guidance_progress')
    }
  }

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const t = UI_STRINGS[lang]

  // Filter modules
  const filteredModules = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    return GUIDANCE_MODULES.filter((m) => {
      const matchesGroup = groupFilter === 'All' || m.group === groupFilter
      if (!matchesGroup) return false
      if (!q) return true

      const titleEn = m.title.en.toLowerCase()
      const titleHi = m.title.hi.toLowerCase()
      const purposeEn = m.purpose.en.toLowerCase()
      const purposeHi = m.purpose.hi.toLowerCase()
      const badgeEn = m.badge.en.toLowerCase()
      const badgeHi = m.badge.hi.toLowerCase()

      const matchesBasic =
        titleEn.includes(q) ||
        titleHi.includes(q) ||
        purposeEn.includes(q) ||
        purposeHi.includes(q) ||
        badgeEn.includes(q) ||
        badgeHi.includes(q)

      if (matchesBasic) return true

      // Field names matching
      const fieldMatch = m.formFields?.some(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.label.en.toLowerCase().includes(q) ||
          f.label.hi.toLowerCase().includes(q) ||
          f.meaning.en.toLowerCase().includes(q) ||
          f.meaning.hi.toLowerCase().includes(q)
      )

      return !!fieldMatch
    })
  }, [searchQuery, groupFilter])

  const currentModule = useMemo(() => {
    return GUIDANCE_MODULES.find((m) => m.id === selectedId) || GUIDANCE_MODULES[0]
  }, [selectedId])

  // Reset micro-tutorial index when switching module
  useEffect(() => {
    setTutorialIndex(0)
  }, [selectedId])

  const totalSteps = GUIDANCE_MODULES.length
  const completedCount = Object.values(completedSteps).filter(Boolean).length
  const progressPercent = Math.round((completedCount / totalSteps) * 100)

  const CurrentIcon = ICON_MAP[currentModule.iconName] || BookOpen

  // Navigation indices
  const currentIndex = GUIDANCE_MODULES.findIndex((m) => m.id === currentModule.id)
  const prevModule = currentIndex > 0 ? GUIDANCE_MODULES[currentIndex - 1] : null
  const nextModule = currentIndex < totalSteps - 1 ? GUIDANCE_MODULES[currentIndex + 1] : null

  return (
    <div className="page-wrap guidance-page" style={{ paddingBottom: 60 }}>
      {/* Top Header Card */}
      <section className="card section-card" style={{ marginBottom: 18, background: 'linear-gradient(to right, #ffffff, #f7fafb)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #168e80 0%, #0d5f55 100%)',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                boxShadow: '0 4px 12px rgba(22, 142, 128, 0.25)',
                flexShrink: 0,
              }}
            >
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="eyebrow" style={{ color: '#168e80', fontWeight: 700 }}>
                  SuryaSetu CSPDCL ULA · Training Academy
                </span>
                <span className="chip good" style={{ fontSize: 10, padding: '1px 8px' }}>
                  21 Complete Stages
                </span>
              </div>
              <h1 style={{ fontSize: 20, color: '#13323c', margin: '4px 0 0' }}>{t.pageTitle}</h1>
              <p className="text-xs text-slate-500" style={{ margin: '4px 0 0', maxWidth: 760 }}>
                {t.pageSubtitle}
              </p>
            </div>
          </div>

          {/* Right Side Controls: Language Switcher + Progress */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {/* Language Switcher Dropdown (Google Translator Style) */}
            <div className="relative" ref={langMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="outline-btn"
                onClick={() => setLangMenuOpen(!langMenuOpen)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  borderColor: '#168e80',
                  color: '#106f62',
                  background: '#f0f9f8',
                  fontWeight: 600,
                  fontSize: 12,
                  padding: '7px 12px',
                  borderRadius: 8,
                }}
                aria-label="Switch Language"
              >
                <Languages className="w-4 h-4 text-teal-700" />
                <span>{lang === 'en' ? '🇬🇧 English' : '🇮🇳 हिंदी'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {langMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    right: 0,
                    zIndex: 100,
                    background: '#ffffff',
                    border: '1px solid #d4e2e5',
                    borderRadius: 8,
                    boxShadow: '0 8px 24px rgba(19, 50, 60, 0.15)',
                    minWidth: 150,
                    overflow: 'hidden',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('en')}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: lang === 'en' ? '#eef7f6' : 'transparent',
                      color: lang === 'en' ? '#168e80' : '#223c46',
                      fontWeight: lang === 'en' ? 700 : 500,
                      border: 0,
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontSize: 12,
                    }}
                  >
                    <span>🇬🇧 English</span>
                    {lang === 'en' && <Check className="w-4 h-4 text-teal-700" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('hi')}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: lang === 'hi' ? '#eef7f6' : 'transparent',
                      color: lang === 'hi' ? '#168e80' : '#223c46',
                      fontWeight: lang === 'hi' ? 700 : 500,
                      border: 0,
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontSize: 12,
                      borderTop: '1px solid #edf2f4',
                    }}
                  >
                    <span>🇮🇳 हिंदी (Hindi)</span>
                    {lang === 'hi' && <Check className="w-4 h-4 text-teal-700" />}
                  </button>
                </div>
              )}
            </div>

            {/* Overall Training Progress Bar Widget */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #dbe6e9',
                borderRadius: 8,
                padding: '8px 14px',
                minWidth: 200,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 5 }}>
                <span style={{ fontWeight: 600, color: '#274751' }}>{t.completedCount}</span>
                <strong style={{ color: '#168e80' }}>
                  {completedCount} / {totalSteps} ({progressPercent}%)
                </strong>
              </div>
              <div style={{ width: '100%', height: 6, background: '#e5ecef', borderRadius: 4, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${progressPercent}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #168e80, #22c55e)',
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>

            {completedCount > 0 && (
              <button
                type="button"
                className="outline-btn btn-sm"
                onClick={resetAllProgress}
                title={t.resetProgress}
                style={{ padding: '7px 10px', fontSize: 11 }}
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>{t.resetProgress}</span>
              </button>
            )}
          </div>
        </div>

        {/* Real-Time Search Bar */}
        <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
            <Search
              className="w-4 h-4"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#7a8e96' }}
            />
            <input
              type="text"
              placeholder={t.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                paddingLeft: 36,
                paddingRight: 14,
                paddingTop: 8,
                paddingBottom: 8,
                fontSize: 12,
                borderRadius: 7,
                border: '1px solid #d0dfe3',
                background: '#ffffff',
                outline: 'none',
              }}
            />
          </div>
        </div>

        {/* Group Filter Chips */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
          {['All', 'Main', 'Project Setup', 'Execution', 'CSPDCL Process', 'Billing & Payment', 'CMC & Monitoring', 'Administration'].map((grp) => (
            <button
              key={grp}
              type="button"
              className={`chip ${groupFilter === grp ? 'good' : ''}`}
              style={{
                cursor: 'pointer',
                fontSize: 10.5,
                padding: '3px 10px',
                border: groupFilter === grp ? '1px solid #168e80' : '1px solid #d9e5e8',
                background: groupFilter === grp ? '#eaf5f3' : '#ffffff',
                color: groupFilter === grp ? '#106f62' : '#496670',
                fontWeight: groupFilter === grp ? 700 : 500,
              }}
              onClick={() => setGroupFilter(grp)}
            >
              {grp === 'All' ? t.allGroups : grp}
            </button>
          ))}
        </div>
      </section>

      {/* Main Layout: Left Stepper Navigation + Right Detailed Panel */}
      <div className="primary-grid" style={{ gridTemplateColumns: 'minmax(280px, 340px) minmax(0, 1fr)', gap: 18 }}>
        {/* Left Side: Sequential Workflow Stepper */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 160px)', overflow: 'hidden' }}>
          <div className="card-head" style={{ borderBottom: '1px solid #edf2f4', padding: '12px 14px' }}>
            <div>
              <h2 style={{ fontSize: 13, margin: 0 }}>
                {lang === 'hi' ? 'क्रमबद्ध परियोजना कार्यप्रवाह' : 'Sequential Project Workflow'}
              </h2>
              <p style={{ fontSize: 10, margin: '2px 0 0', color: '#687f88' }}>
                {lang === 'hi' ? 'चरण 1 से 21 तक टेंडर निष्पादन क्रम' : 'Step 1 through Step 21 in tender execution order'}
              </p>
            </div>
            <span className="chip info" style={{ fontSize: 10 }}>
              {filteredModules.length} {lang === 'hi' ? 'मॉड्यूल' : 'Modules'}
            </span>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {filteredModules.map((m) => {
              const isSelected = m.id === currentModule.id
              const isDone = !!completedSteps[m.id]
              const StepIcon = ICON_MAP[m.iconName] || BookOpen
              const titleText = getLocalizedText(m.shortLabel, lang)
              const badgeText = getLocalizedText(m.badge, lang)

              return (
                <div
                  key={m.id}
                  onClick={() => setSelectedId(m.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid',
                    borderColor: isSelected ? '#168e80' : isDone ? '#cbe7e1' : '#e5edef',
                    background: isSelected ? '#f0f9f8' : isDone ? '#fafefe' : '#ffffff',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {/* Step Number Circle */}
                  <div
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      background: isDone ? '#168e80' : isSelected ? '#168e8020' : '#eef3f5',
                      color: isDone ? '#ffffff' : isSelected ? '#168e80' : '#69808a',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 10.5,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5" /> : m.stepNumber}
                  </div>

                  {/* Title & Group */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong
                        style={{
                          fontSize: 11.5,
                          color: isSelected ? '#106f62' : '#223c46',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {titleText}
                      </strong>
                    </div>
                    <span
                      style={{
                        fontSize: 9.5,
                        color: '#7e929a',
                        display: 'block',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {m.group} · {badgeText}
                    </span>
                  </div>

                  {/* Toggle Read check */}
                  <button
                    type="button"
                    aria-label={`Mark ${titleText} as completed`}
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleCompleted(m.id)
                    }}
                    style={{
                      background: 'transparent',
                      border: 0,
                      padding: 4,
                      color: isDone ? '#168e80' : '#bdcbd0',
                      cursor: 'pointer',
                    }}
                    title={isDone ? 'Mark as unread' : 'Mark as completed'}
                  >
                    {isDone ? <CheckCircle2 className="w-4 h-4 text-teal-600" /> : <Circle className="w-4 h-4" />}
                  </button>
                </div>
              )
            })}

            {filteredModules.length === 0 && (
              <div style={{ padding: 24, textAlign: 'center', color: '#8fa0a6', fontSize: 11 }}>
                {t.noModulesFound}
              </div>
            )}
          </div>
        </section>

        {/* Right Side: Detailed Guidance Interactive Workspace */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', minHeight: 650 }}>
          {/* Module Banner */}
          <div
            style={{
              padding: '18px 22px',
              borderBottom: '1px solid #e5ecef',
              background: 'linear-gradient(135deg, #f9fbfb 0%, #ffffff 100%)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  style={{
                    background: '#168e80',
                    color: '#fff',
                    borderRadius: 6,
                    padding: '2px 8px',
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                >
                  {t.stepBadge} {currentModule.stepNumber} {t.of} {totalSteps}
                </span>
                <span className="chip good" style={{ fontSize: 10.5 }}>
                  {currentModule.group}
                </span>
                <span className="chip info" style={{ fontSize: 10.5 }}>
                  {getLocalizedText(currentModule.badge, lang)}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="outline-btn btn-sm"
                  onClick={() => toggleCompleted(currentModule.id)}
                  style={{
                    color: completedSteps[currentModule.id] ? '#168e80' : '#557078',
                    borderColor: completedSteps[currentModule.id] ? '#bfe5dc' : '#d9e4e7',
                  }}
                >
                  {completedSteps[currentModule.id] ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                  ) : (
                    <Circle className="w-3.5 h-3.5" />
                  )}
                  <span>{completedSteps[currentModule.id] ? t.completed : t.markDone}</span>
                </button>

                <Link href={currentModule.path} className="primary-btn btn-sm">
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t.goToModule}</span>
                </Link>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 10,
                  background: '#e4f5f1',
                  color: '#138f81',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  marginTop: 2,
                }}
              >
                <CurrentIcon className="w-5 h-5" />
              </div>
              <div style={{ flex: 1 }}>
                <h2 style={{ fontSize: 18, color: '#13323c', margin: 0 }}>
                  {getLocalizedText(currentModule.title, lang)}
                </h2>
                <p style={{ fontSize: 12, color: '#59717b', margin: '4px 0 0', lineHeight: 1.5 }}>
                  {getLocalizedText(currentModule.purpose, lang)}
                </p>
              </div>
            </div>
          </div>

          {/* Detailed Content Tabs */}
          <div
            style={{
              padding: '0 20px',
              borderBottom: '1px solid #e8eff1',
              background: '#fafcfc',
              display: 'flex',
              gap: 4,
              overflowX: 'auto',
            }}
          >
            <button
              type="button"
              className={`detail-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
              style={{
                border: 0,
                background: 'transparent',
                padding: '11px 12px',
                fontSize: 11.5,
                fontWeight: 700,
                color: activeTab === 'overview' ? '#168e80' : '#69818b',
                borderBottom: activeTab === 'overview' ? '2.5px solid #168e80' : '2.5px solid transparent',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
              onClick={() => setActiveTab('overview')}
            >
              {t.tabOverview}
            </button>

            <button
              type="button"
              className={`detail-tab-btn ${activeTab === 'datasources' ? 'active' : ''}`}
              style={{
                border: 0,
                background: 'transparent',
                padding: '11px 12px',
                fontSize: 11.5,
                fontWeight: 700,
                color: activeTab === 'datasources' ? '#168e80' : '#69818b',
                borderBottom: activeTab === 'datasources' ? '2.5px solid #168e80' : '2.5px solid transparent',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
              onClick={() => setActiveTab('datasources')}
            >
              {t.tabDataSources}
            </button>

            {currentModule.formFields && currentModule.formFields.length > 0 && (
              <button
                type="button"
                className={`detail-tab-btn ${activeTab === 'fields' ? 'active' : ''}`}
                style={{
                  border: 0,
                  background: 'transparent',
                  padding: '11px 12px',
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: activeTab === 'fields' ? '#168e80' : '#69818b',
                  borderBottom: activeTab === 'fields' ? '2.5px solid #168e80' : '2.5px solid transparent',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
                onClick={() => setActiveTab('fields')}
              >
                {t.tabFields} ({currentModule.formFields.length})
              </button>
            )}

            {currentModule.practicalExample && (
              <button
                type="button"
                className={`detail-tab-btn ${activeTab === 'examples' ? 'active' : ''}`}
                style={{
                  border: 0,
                  background: 'transparent',
                  padding: '11px 12px',
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: activeTab === 'examples' ? '#168e80' : '#69818b',
                  borderBottom: activeTab === 'examples' ? '2.5px solid #168e80' : '2.5px solid transparent',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
                onClick={() => setActiveTab('examples')}
              >
                {t.tabExamples}
              </button>
            )}

            <button
              type="button"
              className={`detail-tab-btn ${activeTab === 'tutorial' ? 'active' : ''}`}
              style={{
                border: 0,
                background: 'transparent',
                padding: '11px 12px',
                fontSize: 11.5,
                fontWeight: 700,
                color: activeTab === 'tutorial' ? '#168e80' : '#69818b',
                borderBottom: activeTab === 'tutorial' ? '2.5px solid #168e80' : '2.5px solid transparent',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
              onClick={() => setActiveTab('tutorial')}
            >
              {t.tabTutorial} ({currentModule.tutorialSteps.length})
            </button>

            <button
              type="button"
              className={`detail-tab-btn ${activeTab === 'mistakes' ? 'active' : ''}`}
              style={{
                border: 0,
                background: 'transparent',
                padding: '11px 12px',
                fontSize: 11.5,
                fontWeight: 700,
                color: activeTab === 'mistakes' ? '#168e80' : '#69818b',
                borderBottom: activeTab === 'mistakes' ? '2.5px solid #168e80' : '2.5px solid transparent',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
              onClick={() => setActiveTab('mistakes')}
            >
              {t.tabMistakes} ({currentModule.commonMistakes.length})
            </button>
          </div>

          {/* Tab Content Display Area */}
          <div style={{ padding: '20px 24px', flex: 1, overflowY: 'auto' }}>
            {/* 1. OVERVIEW & 10 CORE PURPOSE ATTRIBUTES TAB */}
            {activeTab === 'overview' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
                  {/* Attribute 1: Purpose */}
                  <div style={{ background: '#f8fafb', border: '1px solid #e5ecef', borderRadius: 8, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <HelpCircle className="w-4 h-4 text-teal-600" />
                      <strong style={{ fontSize: 12, color: '#13323c' }}>1. {t.whyRequired}</strong>
                    </div>
                    <p style={{ fontSize: 11.5, color: '#4b636d', margin: 0, lineHeight: 1.5 }}>
                      {getLocalizedText(currentModule.purpose, lang)}
                    </p>
                  </div>

                  {/* Attribute 2: When to Open */}
                  <div style={{ background: '#f8fafb', border: '1px solid #e5ecef', borderRadius: 8, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Clock className="w-4 h-4 text-amber-600" />
                      <strong style={{ fontSize: 12, color: '#13323c' }}>2. {t.whenToUse}</strong>
                    </div>
                    <p style={{ fontSize: 11.5, color: '#4b636d', margin: 0, lineHeight: 1.5 }}>
                      {getLocalizedText(currentModule.whenToOpen, lang)}
                    </p>
                  </div>

                  {/* Attribute 3: Who Fills It */}
                  <div style={{ background: '#f8fafb', border: '1px solid #e5ecef', borderRadius: 8, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Users className="w-4 h-4 text-blue-600" />
                      <strong style={{ fontSize: 12, color: '#13323c' }}>3. {t.whoFills}</strong>
                    </div>
                    <p style={{ fontSize: 11.5, color: '#4b636d', margin: 0, lineHeight: 1.5 }}>
                      {getLocalizedText(currentModule.whoFillsIt, lang)}
                    </p>
                  </div>

                  {/* Attribute 4: Data Source */}
                  <div style={{ background: '#f8fafb', border: '1px solid #e5ecef', borderRadius: 8, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Compass className="w-4 h-4 text-indigo-600" />
                      <strong style={{ fontSize: 12, color: '#13323c' }}>4. {t.dataSource}</strong>
                    </div>
                    <p style={{ fontSize: 11.5, color: '#4b636d', margin: 0, lineHeight: 1.5 }}>
                      {getLocalizedText(currentModule.dataSourceSummary, lang)}
                    </p>
                  </div>

                  {/* Attribute 5: How to Fill */}
                  <div style={{ background: '#f8fafb', border: '1px solid #e5ecef', borderRadius: 8, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <FileText className="w-4 h-4 text-emerald-600" />
                      <strong style={{ fontSize: 12, color: '#13323c' }}>5. {t.howToFill}</strong>
                    </div>
                    <p style={{ fontSize: 11.5, color: '#4b636d', margin: 0, lineHeight: 1.5 }}>
                      {getLocalizedText(currentModule.howToFillSummary, lang)}
                    </p>
                  </div>

                  {/* Attribute 6: Example Summary */}
                  <div style={{ background: '#f8fafb', border: '1px solid #e5ecef', borderRadius: 8, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Sparkles className="w-4 h-4 text-teal-600" />
                      <strong style={{ fontSize: 12, color: '#13323c' }}>6. {t.exampleValue}</strong>
                    </div>
                    <p style={{ fontSize: 11.5, color: '#4b636d', margin: 0, lineHeight: 1.5 }}>
                      {getLocalizedText(currentModule.exampleSummary, lang)}
                    </p>
                  </div>

                  {/* Attribute 7: Document Source */}
                  <div style={{ background: '#f8fafb', border: '1px solid #e5ecef', borderRadius: 8, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Paperclip className="w-4 h-4 text-rose-600" />
                      <strong style={{ fontSize: 12, color: '#13323c' }}>7. {t.documentSource}</strong>
                    </div>
                    <p style={{ fontSize: 11.5, color: '#4b636d', margin: 0, lineHeight: 1.5 }}>
                      {getLocalizedText(currentModule.documentSourceSummary, lang)}
                    </p>
                  </div>

                  {/* Attribute 8: Dependency */}
                  <div style={{ background: '#f8fafb', border: '1px solid #e5ecef', borderRadius: 8, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Layers className="w-4 h-4 text-violet-600" />
                      <strong style={{ fontSize: 12, color: '#13323c' }}>8. {t.dependency}</strong>
                    </div>
                    <p style={{ fontSize: 11.5, color: '#4b636d', margin: 0, lineHeight: 1.5 }}>
                      {getLocalizedText(currentModule.dependency, lang)}
                    </p>
                  </div>

                  {/* Attribute 9: Expected Result */}
                  <div style={{ background: '#f8fafb', border: '1px solid #e5ecef', borderRadius: 8, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <strong style={{ fontSize: 12, color: '#13323c' }}>9. {t.expectedResult}</strong>
                    </div>
                    <p style={{ fontSize: 11.5, color: '#4b636d', margin: 0, lineHeight: 1.5 }}>
                      {getLocalizedText(currentModule.expectedResult, lang)}
                    </p>
                  </div>

                  {/* Attribute 10: Next Action */}
                  <div style={{ background: '#f8fafb', border: '1px solid #e5ecef', borderRadius: 8, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <ArrowRight className="w-4 h-4 text-teal-600" />
                      <strong style={{ fontSize: 12, color: '#13323c' }}>10. {t.nextAction}</strong>
                    </div>
                    <p style={{ fontSize: 11.5, color: '#4b636d', margin: 0, lineHeight: 1.5 }}>
                      {getLocalizedText(currentModule.nextAction, lang)}
                    </p>
                  </div>
                </div>

                {/* Key Action Buttons on Page */}
                {currentModule.keyActionButtons && currentModule.keyActionButtons.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <h3 style={{ fontSize: 13, color: '#13323c', marginBottom: 10 }}>
                      {t.keyButtons} ({getLocalizedText(currentModule.title, lang)})
                    </h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 10 }}>
                      {currentModule.keyActionButtons.map((btn, idx) => (
                        <div
                          key={idx}
                          style={{
                            border: '1px solid #dbe6e9',
                            borderRadius: 8,
                            padding: '10px 14px',
                            background: '#ffffff',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span className="primary-btn btn-sm" style={{ pointerEvents: 'none', padding: '3px 8px', fontSize: 10.5 }}>
                              {btn.label}
                            </span>
                            <span style={{ fontSize: 9.5, color: '#7a8e96' }}>
                              📍 {getLocalizedText(btn.location, lang)}
                            </span>
                          </div>
                          <p style={{ fontSize: 11, color: '#4e6771', margin: '6px 0 0', lineHeight: 1.4 }}>
                            {getLocalizedText(btn.action, lang)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2. WHERE DO I GET THIS DATA? TAB */}
            {activeTab === 'datasources' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <h3 style={{ fontSize: 14, color: '#13323c', margin: '0 0 4px' }}>
                    {lang === 'hi' ? '📁 यह जानकारी मुझे कहाँ से मिलेगी?' : '📁 Where Do I Get This Data?'}
                  </h3>
                  <p style={{ fontSize: 11.5, color: '#5b737d', margin: 0 }}>
                    {lang === 'hi'
                      ? 'आधिकारिक टेंडर दस्तावेज़, सरकारी आदेश एवं पिछले चरण जहाँ से इस मॉड्यूल के डेटा प्राप्त होते हैं:'
                      : 'Official government tender documents, approval orders, and upstream modules providing source data for this page:'}
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
                  {currentModule.dataSources.map((ds, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #d8e5e8',
                        borderRadius: 10,
                        padding: '16px 18px',
                        boxShadow: '0 2px 8px rgba(19, 50, 60, 0.04)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                          <strong style={{ fontSize: 13, color: '#106f62' }}>
                            {getLocalizedText(ds.docName, lang)}
                          </strong>
                          <span className="chip good" style={{ fontSize: 9.5 }}>
                            {ds.badge}
                          </span>
                        </div>
                        <p style={{ fontSize: 11.5, color: '#44606b', margin: 0, lineHeight: 1.5 }}>
                          {getLocalizedText(ds.description, lang)}
                        </p>
                      </div>

                      <div style={{ background: '#f5f9fa', borderRadius: 7, padding: '8px 12px', fontSize: 10.5 }}>
                        <strong style={{ color: '#274751', display: 'block', marginBottom: 4 }}>
                          {lang === 'hi' ? 'संबंधित फील्ड्स (Relevant Fields):' : 'Relevant Fields Provided:'}
                        </strong>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {ds.relevantFields.map((f, fIdx) => (
                            <span
                              key={fIdx}
                              style={{
                                background: '#ffffff',
                                border: '1px solid #dce8ea',
                                borderRadius: 4,
                                padding: '1px 6px',
                                color: '#1e404a',
                              }}
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                        {ds.sampleReference && (
                          <div style={{ marginTop: 6, color: '#68808a', fontSize: 10 }}>
                            <em>{lang === 'hi' ? 'उदाहरण संदर्भ:' : 'Reference:'} {ds.sampleReference}</em>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. FIELD-BY-FIELD PRACTICAL GUIDE TAB */}
            {activeTab === 'fields' && currentModule.formFields && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <h3 style={{ fontSize: 14, color: '#13323c', margin: '0 0 4px' }}>
                    {lang === 'hi' ? '📝 प्रत्येक फील्ड का व्यावहारिक विवरण' : '📝 Field-by-Field Practical Guidance'}
                  </h3>
                  <p style={{ fontSize: 11.5, color: '#5b737d', margin: 0 }}>
                    {lang === 'hi'
                      ? 'प्रत्येक इनपुट फील्ड का अर्थ, आवश्यकता, डेटा स्रोत और नमूना मान:'
                      : 'Detailed explanation for every form field, where to obtain its value, how to enter it, and sample values:'}
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {currentModule.formFields.map((field, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #dbe6e9',
                        borderRadius: 10,
                        padding: '16px 18px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span
                            style={{
                              background: '#168e80',
                              color: '#fff',
                              borderRadius: '50%',
                              width: 22,
                              height: 22,
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: 10,
                              fontWeight: 700,
                            }}
                          >
                            {idx + 1}
                          </span>
                          <strong style={{ fontSize: 13, color: '#14333d' }}>
                            {getLocalizedText(field.label, lang)}
                          </strong>
                          <code style={{ fontSize: 10, color: '#66808a', background: '#eef4f5', padding: '1px 5px', borderRadius: 4 }}>
                            {field.name}
                          </code>
                        </div>

                        <span
                          className={`chip ${field.required ? 'bad' : 'info'}`}
                          style={{ fontSize: 9.5, padding: '1px 8px' }}
                        >
                          {field.required ? t.mandatory : t.optional}
                        </span>
                      </div>

                      {/* Meaning */}
                      <p style={{ fontSize: 11.5, color: '#44606b', margin: 0 }}>
                        <strong>{lang === 'hi' ? 'मतलब (Meaning):' : 'Meaning:'}</strong>{' '}
                        {getLocalizedText(field.meaning, lang)}
                      </p>

                      {/* 4 Details Grid */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                        <div style={{ background: '#f8fafb', padding: '8px 12px', borderRadius: 6, fontSize: 11 }}>
                          <strong style={{ color: '#137a6e', display: 'block', marginBottom: 2 }}>
                            {t.whyRequired}
                          </strong>
                          <span style={{ color: '#425a63' }}>{getLocalizedText(field.whyRequired, lang)}</span>
                        </div>

                        <div style={{ background: '#f8fafb', padding: '8px 12px', borderRadius: 6, fontSize: 11 }}>
                          <strong style={{ color: '#854d0e', display: 'block', marginBottom: 2 }}>
                            {t.whereToFind}
                          </strong>
                          <span style={{ color: '#425a63' }}>{getLocalizedText(field.whereToFind, lang)}</span>
                        </div>

                        <div style={{ background: '#f8fafb', padding: '8px 12px', borderRadius: 6, fontSize: 11 }}>
                          <strong style={{ color: '#1d4ed8', display: 'block', marginBottom: 2 }}>
                            {t.howToFill}
                          </strong>
                          <span style={{ color: '#425a63' }}>{getLocalizedText(field.howToFill, lang)}</span>
                        </div>

                        <div style={{ background: '#fef2f2', padding: '8px 12px', borderRadius: 6, fontSize: 11 }}>
                          <strong style={{ color: '#b91c1c', display: 'block', marginBottom: 2 }}>
                            {t.commonMistakes}
                          </strong>
                          <span style={{ color: '#7f1d1d' }}>{getLocalizedText(field.commonMistakes, lang)}</span>
                        </div>
                      </div>

                      {/* Sample Value with Copy button */}
                      {field.sampleValue && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            background: '#f2f8f7',
                            border: '1px dashed #bfe1da',
                            borderRadius: 6,
                            padding: '6px 12px',
                            fontSize: 11,
                          }}
                        >
                          <div>
                            <strong style={{ color: '#106f62', marginRight: 6 }}>{t.exampleValue}:</strong>
                            <code style={{ color: '#164e63', fontWeight: 600 }}>{field.sampleValue}</code>
                          </div>
                          <button
                            type="button"
                            className="outline-btn btn-sm"
                            style={{ padding: '2px 8px', fontSize: 10 }}
                            onClick={() => handleCopy(field.sampleValue, `${field.name}-${idx}`)}
                          >
                            {copiedKey === `${field.name}-${idx}` ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>{t.copied}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>{t.copyExample}</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. PRACTICAL EXAMPLES & BOM TABLES TAB */}
            {activeTab === 'examples' && currentModule.practicalExample && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <h3 style={{ fontSize: 14, color: '#13323c', margin: '0 0 4px' }}>
                    💡 {getLocalizedText(currentModule.practicalExample.title, lang)}
                  </h3>
                  <p style={{ fontSize: 11.5, color: '#5b737d', margin: 0 }}>
                    {getLocalizedText(currentModule.practicalExample.scenario, lang)}
                  </p>
                </div>

                {/* Step-by-Step Practical Walkthrough */}
                <div style={{ background: '#ffffff', border: '1px solid #dce8eb', borderRadius: 10, padding: '16px 20px' }}>
                  <h4 style={{ fontSize: 12.5, color: '#13323c', margin: '0 0 12px' }}>
                    {lang === 'hi' ? 'व्यावहारिक चरण-दर-चरण प्रक्रिया:' : 'Step-by-Step Practical Execution:'}
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {currentModule.practicalExample.stepByStep.map((st, sIdx) => (
                      <div key={sIdx} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 11.5 }}>
                        <span
                          style={{
                            background: '#e6f4f2',
                            color: '#127b6f',
                            borderRadius: '50%',
                            width: 20,
                            height: 20,
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: 10,
                            fontWeight: 700,
                            flexShrink: 0,
                            marginTop: 1,
                          }}
                        >
                          {sIdx + 1}
                        </span>
                        <p style={{ margin: 0, color: '#38535e', lineHeight: 1.45 }}>
                          {getLocalizedText(st, lang)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Practical Table (e.g. Settings BOM templates table) */}
                {currentModule.practicalExample.table && (
                  <div style={{ background: '#ffffff', border: '1px solid #dce8eb', borderRadius: 10, padding: '16px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <TableIcon className="w-4 h-4 text-teal-600" />
                      <h4 style={{ fontSize: 12.5, color: '#13323c', margin: 0 }}>
                        {t.viewTable}
                      </h4>
                    </div>

                    <div className="table-wrap" style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                        <thead>
                          <tr style={{ background: '#f5f9fa', borderBottom: '1px solid #d8e5e8' }}>
                            {currentModule.practicalExample.table.headers.map((h, hIdx) => (
                              <th key={hIdx} style={{ padding: '8px 12px', textAlign: 'left', color: '#13323c', fontWeight: 700 }}>
                                {getLocalizedText(h, lang)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {currentModule.practicalExample.table.rows.map((row, rIdx) => (
                            <tr key={rIdx} style={{ borderBottom: '1px solid #edf2f4' }}>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} style={{ padding: '8px 12px', color: cIdx === 0 ? '#106f62' : '#334e58', fontWeight: cIdx === 0 ? 600 : 400 }}>
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {currentModule.practicalExample.table.caption && (
                      <p style={{ fontSize: 10, color: '#7a8e96', margin: '8px 0 0', fontStyle: 'italic' }}>
                        * {getLocalizedText(currentModule.practicalExample.table.caption, lang)}
                      </p>
                    )}
                  </div>
                )}

                {/* Explanation & System Impact */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
                  <div style={{ background: '#f0f9f8', border: '1px solid #cbe7e1', borderRadius: 8, padding: '12px 14px' }}>
                    <strong style={{ color: '#106f62', fontSize: 11.5, display: 'block', marginBottom: 4 }}>
                      {lang === 'hi' ? 'प्रक्रिया स्पष्टीकरण (Process Explanation):' : 'Process Explanation:'}
                    </strong>
                    <p style={{ fontSize: 11, color: '#274751', margin: 0, lineHeight: 1.45 }}>
                      {getLocalizedText(currentModule.practicalExample.explanation, lang)}
                    </p>
                  </div>

                  <div style={{ background: '#f4f6fa', border: '1px solid #d6deeb', borderRadius: 8, padding: '12px 14px' }}>
                    <strong style={{ color: '#2563eb', fontSize: 11.5, display: 'block', marginBottom: 4 }}>
                      {lang === 'hi' ? 'सिस्टम पर प्रभाव (System Impact):' : 'System Impact:'}
                    </strong>
                    <p style={{ fontSize: 11, color: '#1e3a5f', margin: 0, lineHeight: 1.45 }}>
                      {getLocalizedText(currentModule.practicalExample.systemImpact, lang)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* 5. INTERACTIVE STEP-BY-STEP TUTORIAL TAB */}
            {activeTab === 'tutorial' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <h3 style={{ fontSize: 14, color: '#13323c', margin: '0 0 4px' }}>
                    🚀 {t.tabTutorial}
                  </h3>
                  <p style={{ fontSize: 11.5, color: '#5b737d', margin: 0 }}>
                    {lang === 'hi'
                      ? 'इस मॉड्यूल को संचालित करने के चरण-दर-चरण निर्देश:'
                      : 'Follow these micro-steps sequentially to execute tasks in this module:'}
                  </p>
                </div>

                {/* Stepper Dots Bar */}
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {currentModule.tutorialSteps.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Jump to step ${idx + 1}`}
                      onClick={() => setTutorialIndex(idx)}
                      style={{
                        flex: 1,
                        height: 6,
                        borderRadius: 3,
                        background: idx === tutorialIndex ? '#168e80' : idx < tutorialIndex ? '#22c55e' : '#e0eaec',
                        border: 0,
                        cursor: 'pointer',
                        transition: 'background 0.2s',
                      }}
                    />
                  ))}
                </div>

                {/* Active Micro-Step Card */}
                {currentModule.tutorialSteps[tutorialIndex] && (
                  <div
                    style={{
                      background: '#ffffff',
                      border: '1px solid #d7e4e7',
                      borderRadius: 10,
                      padding: '20px 24px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span className="chip good" style={{ fontSize: 10.5 }}>
                        {t.tutorialStep} {tutorialIndex + 1} {t.of} {currentModule.tutorialSteps.length}
                      </span>
                      {currentModule.tutorialSteps[tutorialIndex].buttonOrAction && (
                        <span className="primary-btn btn-sm" style={{ pointerEvents: 'none', padding: '2px 8px', fontSize: 10.5 }}>
                          {getLocalizedText(currentModule.tutorialSteps[tutorialIndex].buttonOrAction, lang)}
                        </span>
                      )}
                    </div>

                    <h4 style={{ fontSize: 15, color: '#12313b', margin: 0 }}>
                      {getLocalizedText(currentModule.tutorialSteps[tutorialIndex].title, lang)}
                    </h4>

                    <p style={{ fontSize: 12, color: '#3c5661', margin: 0, lineHeight: 1.6 }}>
                      {getLocalizedText(currentModule.tutorialSteps[tutorialIndex].instruction, lang)}
                    </p>

                    {currentModule.tutorialSteps[tutorialIndex].tip && (
                      <div style={{ background: '#fefce8', border: '1px solid #fef08a', borderRadius: 7, padding: '8px 12px', fontSize: 11, color: '#854d0e' }}>
                        💡 <strong>{t.tip}:</strong> {getLocalizedText(currentModule.tutorialSteps[tutorialIndex].tip, lang)}
                      </div>
                    )}

                    {/* Tutorial Stepper Controls */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, borderTop: '1px solid #f0f4f5', paddingTop: 12 }}>
                      <button
                        type="button"
                        className="outline-btn btn-sm"
                        disabled={tutorialIndex === 0}
                        onClick={() => setTutorialIndex((i) => Math.max(0, i - 1))}
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{t.prevStep}</span>
                      </button>

                      {tutorialIndex < currentModule.tutorialSteps.length - 1 ? (
                        <button
                          type="button"
                          className="primary-btn btn-sm"
                          onClick={() => setTutorialIndex((i) => Math.min(currentModule.tutorialSteps.length - 1, i + 1))}
                        >
                          <span>{t.nextStep}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <Link href={currentModule.path} className="primary-btn btn-sm">
                          <span>{t.goToModule}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 6. COMMON MISTAKES & FAQS TAB */}
            {activeTab === 'mistakes' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <h3 style={{ fontSize: 14, color: '#13323c', margin: '0 0 4px' }}>
                    ⚠️ {t.tabMistakes}
                  </h3>
                  <p style={{ fontSize: 11.5, color: '#5b737d', margin: 0 }}>
                    {lang === 'hi'
                      ? 'अक्सर होने वाली गलतियाँ, उनके दुष्परिणाम और समाधान:'
                      : 'Common pitfalls that breach SLAs, trigger penalties, or fail audits, and their exact solutions:'}
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {currentModule.commonMistakes.map((m, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #fee2e2',
                        borderRadius: 10,
                        padding: '16px 18px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <AlertTriangle className="w-4 h-4 text-rose-600" />
                        <strong style={{ fontSize: 12.5, color: '#991b1b' }}>
                          {getLocalizedText(m.mistake, lang)}
                        </strong>
                      </div>

                      <div style={{ fontSize: 11, color: '#7f1d1d', background: '#fef2f2', padding: '6px 10px', borderRadius: 6 }}>
                        <strong>{t.impact}:</strong> {getLocalizedText(m.impact, lang)}
                      </div>

                      <div style={{ fontSize: 11, color: '#065f46', background: '#ecfdf5', padding: '6px 10px', borderRadius: 6 }}>
                        <strong>{t.solution}:</strong> {getLocalizedText(m.solution, lang)}
                      </div>
                    </div>
                  ))}

                  {/* Pro-Tips Section */}
                  {currentModule.proTips && currentModule.proTips.length > 0 && (
                    <div style={{ background: '#fefce8', border: '1px solid #fef08a', borderRadius: 10, padding: '14px 18px', marginTop: 8 }}>
                      <strong style={{ fontSize: 12, color: '#854d0e', display: 'block', marginBottom: 6 }}>
                        💡 {t.tip}s:
                      </strong>
                      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 11.5, color: '#713f12' }}>
                        {currentModule.proTips.map((tip, idx) => (
                          <li key={idx} style={{ marginBottom: 4 }}>
                            {getLocalizedText(tip, lang)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Footer Navigation Bar */}
          <div
            style={{
              padding: '14px 24px',
              borderTop: '1px solid #e5ecef',
              background: '#f8fafb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            {prevModule ? (
              <button
                type="button"
                className="outline-btn"
                onClick={() => setSelectedId(prevModule.id)}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>
                  {t.prevStep}: {t.stepBadge} {prevModule.stepNumber} ({getLocalizedText(prevModule.shortLabel, lang)})
                </span>
              </button>
            ) : (
              <div />
            )}

            <div style={{ fontSize: 11, color: '#7a8e96' }}>
              {t.stepBadge} <strong>{currentModule.stepNumber}</strong> {t.of} <strong>{totalSteps}</strong>
            </div>

            {nextModule ? (
              <button
                type="button"
                className="primary-btn"
                onClick={() => setSelectedId(nextModule.id)}
              >
                <span>
                  {t.nextStep}: {t.stepBadge} {nextModule.stepNumber} ({getLocalizedText(nextModule.shortLabel, lang)})
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <Link href="/dashboard" className="primary-btn">
                <span>{t.finishTour}</span>
                <Check className="w-4 h-4" />
              </Link>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
