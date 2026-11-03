export type Language = 'en' | 'hi'

export interface LocalizedString {
  en: string
  hi: string
}

export interface FormFieldGuide {
  name: string
  label: LocalizedString
  meaning: LocalizedString
  whyRequired: LocalizedString
  whereToFind: LocalizedString
  howToFill: LocalizedString
  sampleValue: string
  required: boolean
  commonMistakes: LocalizedString
}

export interface DataSourceGuide {
  docName: LocalizedString
  badge: string
  description: LocalizedString
  relevantFields: string[]
  sampleReference?: string
}

export interface PracticalExampleTable {
  headers: LocalizedString[]
  rows: string[][]
  caption?: LocalizedString
}

export interface PracticalExampleGuide {
  title: LocalizedString
  scenario: LocalizedString
  stepByStep: LocalizedString[]
  table?: PracticalExampleTable
  explanation: LocalizedString
  systemImpact: LocalizedString
}

export interface MistakeGuide {
  mistake: LocalizedString
  impact: LocalizedString
  solution: LocalizedString
}

export interface TutorialMicroStep {
  step: number
  title: LocalizedString
  instruction: LocalizedString
  buttonOrAction?: LocalizedString
  screenOrField?: LocalizedString
  tip?: LocalizedString
}

export interface GuidanceModule {
  id: string
  stepNumber: number
  title: LocalizedString
  shortLabel: LocalizedString
  group: 'Main' | 'Project Setup' | 'Execution' | 'CSPDCL Process' | 'Billing & Payment' | 'CMC & Monitoring' | 'Administration'
  path: string
  iconName: string
  badge: LocalizedString

  // 10 Key Module Purpose Attributes
  purpose: LocalizedString
  whenToOpen: LocalizedString
  whoFillsIt: LocalizedString
  dataSourceSummary: LocalizedString
  howToFillSummary: LocalizedString
  exampleSummary: LocalizedString
  documentSourceSummary: LocalizedString
  dependency: LocalizedString
  expectedResult: LocalizedString
  nextAction: LocalizedString

  // Detailed Sections
  formModalName?: LocalizedString
  keyActionButtons: { label: string; action: LocalizedString; location: LocalizedString }[]
  dataSources: DataSourceGuide[]
  formFields?: FormFieldGuide[]
  practicalExample?: PracticalExampleGuide
  tutorialSteps: TutorialMicroStep[]
  postSubmissionFlow: LocalizedString[]
  nextModule: { name: string; path: string; reason: LocalizedString }
  commonMistakes: MistakeGuide[]
  proTips: LocalizedString[]
}

