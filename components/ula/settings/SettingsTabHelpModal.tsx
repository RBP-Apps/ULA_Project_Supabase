'use client'

import React from 'react'
import {
  SlidersHorizontal,
  MapPin,
  ListChecks,
  Handshake,
  Warehouse,
  Boxes,
  Database,
  CheckCircle2,
  Lightbulb,
  AlertCircle,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react'
import { Modal, Chip } from '../ui'

export type SettingsTabName =
  | 'General & SLA'
  | 'Areas'
  | 'Dropdown Management'
  | 'Installation Partners'
  | 'Warehouses'
  | 'Items & BOM'
  | 'Data & Backup'

interface LangHelp {
  whatIsThis: string
  whatToDo: string[]
  whyImportant: string
  example: string
}

interface TabHelpDef {
  icon: LucideIcon
  connectedModules: string[]
  en: LangHelp
  hi: LangHelp
}

export const SETTINGS_TAB_HELP: Record<SettingsTabName, TabHelpDef> = {
  'General & SLA': {
    icon: SlidersHorizontal,
    connectedModules: ['Lots & Beneficiaries', 'Survey', 'Design', 'Material & Purchase', 'QC', 'Portal Update', 'Billing', 'CMC'],
    en: {
      whatIsThis:
        'Master rulebook for tender rates, stage deadlines (SLAs), LD penalty percentages, performance limits (PR/CUF), and field photo policy.',
      whatToDo: [
        'Set each system size (kW) rate in the L1 Rate Card (excl. GST) — e.g. 1 kW or 2 kW.',
        'Review and adjust stage SLA days/hours (D5 feasibility report, 25-day commissioning, QC hours, Annex G days, LD %).',
        'Set Minimum PR (%), Minimum CUF (%), CMC share (%), and Field Photo Policy (Strict or Relaxed).',
        'Click "Save settings" to store changes in the database.',
      ],
      whyImportant:
        'Every lot value, overdue badge, live LD penalty calculation, PR/CUF pass-fail check, and photo validation across the software reads directly from these values.',
      example:
        'Setting 1 kW = ₹50,370 and 2 kW = ₹88,670 lets the system automatically calculate the exact value and 1%/week LD exposure of any lot with mixed 1 kW and 2 kW beneficiaries.',
    },
    hi: {
      whatIsThis:
        'यह पूरे सॉफ्टवेयर के टेंडर रेट कार्ड, हर स्टेज की समय-सीमा (SLA), LD पेनल्टी %, परफॉर्मेंस लिमिट (PR/CUF) और फील्ड फोटो पॉलिसी की मुख्य सेटिंग है।',
      whatToDo: [
        'L1 रेट कार्ड में हर सिस्टम साइज (kW) का रेट भरें (बिना GST) — जैसे 1 kW या 2 kW।',
        'हर स्टेज के SLA दिन/घंटे जांचें (D5 रिपोर्ट, 25 दिन कमिशनिंग, QC घंटे, Annex G दिन, LD %)।',
        'न्यूनतम PR (%), न्यूनतम CUF (%), CMC शेयर (%) और फोटो पॉलिसी (Strict या Relaxed) चुनें।',
        'बदलाव सुरक्षित करने के लिए नीचे "Save settings" बटन दबाएँ।',
      ],
      whyImportant:
        'पूरे सिस्टम में लॉट की कीमत, ओवरड्यू अलर्ट, लाइव LD पेनल्टी, PR/CUF पास-फेल और फोटो चेक सीधे इन्हीं मानों से कैलकुलेट होते हैं।',
      example:
        'यदि आप 1 kW = ₹50,370 और 2 kW = ₹88,670 सेट करते हैं, तो किसी भी लॉट की कुल वैल्यू और 1%/सप्ताह LD पेनल्टी सिस्टम अपने-आप निकाल लेता है।',
    },
  },
  Areas: {
    icon: MapPin,
    connectedModules: ['Lots & Beneficiaries', 'Warehouses', 'Installation Partners', 'Dashboard Filters'],
    en: {
      whatIsThis:
        'Master list of geographical areas where tender execution takes place — Districts, Circles, and Divisions.',
      whatToDo: [
        'Type a District, Circle, or Division name and click "Add" (or press Enter).',
        'Remove any incorrect or unused entry using the delete icon on its chip.',
        'Changes save automatically to the database after every add/remove.',
      ],
      whyImportant:
        'Populates searchable dropdowns when registering Lots, adding District Warehouses, and assigning service districts to Installation Partners so spellings stay uniform across reports.',
      example:
        'Add "Raipur", "Durg", and "Raigarh" under Districts — they immediately appear in the Lot registration District dropdown and in the Installation Partner district checklist.',
    },
    hi: {
      whatIsThis:
        'यह उन सभी भौगोलिक क्षेत्रों की मास्टर सूची है जहाँ प्रोजेक्ट चल रहा है — Districts (जिले), Circles और Divisions।',
      whatToDo: [
        'District, Circle या Division का नाम टाइप करें और "Add" दबाएँ (या Enter दबाएँ)।',
        'किसी गलत या गैर-जरूरी नाम को हटाने के लिए उसके चिप पर delete आइकन क्लिक करें।',
        'हर Add/Remove के बाद बदलाव अपने-आप डेटाबेस में सेव हो जाता है।',
      ],
      whyImportant:
        'Lot रजिस्टर करते समय, District Warehouse बनाते समय और Installation Partner को जिले असाइन करते समय यही सूची dropdown में दिखती है, जिससे सभी रिपोर्ट में एक जैसा सही नाम रहता है।',
      example:
        'Districts में "Raipur", "Durg" और "Raigarh" जोड़ें — ये तुरंत Lot फॉर्म के District dropdown और IP की district checklist में दिखने लगेंगे।',
    },
  },
  'Dropdown Management': {
    icon: ListChecks,
    connectedModules: ['Contracts', 'Survey', 'Design', 'Material & Purchase', 'Payments', 'IP Payment', 'CMC & Service'],
    en: {
      whatIsThis:
        'Centralized control panel for all 21 system dropdown lists (plus any custom categories you create) stored directly in the database.',
      whatToDo: [
        'Pick a category on the left panel (e.g. Executing Entity, Roof Type, Structure Type, Payment Source).',
        'Click "Add Option" to add a new value, or use Edit / Delete / Active-Inactive toggle on existing options.',
        'Drag rows by the grip handle (⋮⋮) to change the order options appear inside forms.',
        'Use "+ New" in the left panel to create a brand-new dropdown category when needed.',
      ],
      whyImportant:
        'Forms do not rely on hardcoded lists — updating an option here immediately updates that dropdown across all open tabs and modules without changing code.',
      example:
        'If a new mounting structure like "Elevated High-Rise GI (6 ft)" is approved, add it under Structure Type — Survey and Design forms will show it right away.',
    },
    hi: {
      whatIsThis:
        'यह सिस्टम के सभी 21 dropdown मेनू (और आपकी बनाई हुई नई categories) को एक ही जगह से मैनेज करने का सेंट्रल पैनल है।',
      whatToDo: [
        'बाईं ओर से कोई category चुनें (जैसे Executing Entity, Roof Type, Structure Type, Payment Source)।',
        'नया विकल्प जोड़ने के लिए "Add Option" दबाएँ, या पुराने विकल्प पर Edit / Delete / Active-Inactive टॉगल उपयोग करें।',
        'Dropdown में क्रम बदलने के लिए row को हैंडल (⋮⋮) से ड्रैग करके ऊपर-नीचे करें।',
        'नई dropdown category बनाने के लिए बाएँ पैनल में "+ New" बटन दबाएँ।',
      ],
      whyImportant:
        'सॉफ्टवेयर के फॉर्म में options हार्डकोड नहीं हैं — यहाँ किया गया कोई भी बदलाव बिना कोडिंग के तुरंत संबंधित सभी फॉर्म और टैब में लागू हो जाता है।',
      example:
        'अगर नया माउंटिंग स्ट्रक्चर "Elevated High-Rise GI (6 ft)" मंजूर हो, तो इसे Structure Type में जोड़ दें — Survey और Design फॉर्म में तुरंत दिखने लगेगा।',
    },
  },
  'Installation Partners': {
    icon: Handshake,
    connectedModules: ['Work Orders', 'Survey', 'Dispatch & Receiving', 'Installation', 'IP Payment', 'Users & Roles'],
    en: {
      whatIsThis:
        'Registry of third-party solar installation contractors/vendors (IPs) along with their contact details, service districts, and per-kW payout rate.',
      whatToDo: [
        'Click "Onboard IP" and enter the firm name, contact person, 10-digit mobile number, and email.',
        'Enter the approved IP rate per kW (₹) used for partner billing calculations.',
        'Tick the districts served and keep the status Active.',
        'To stop assigning work to an old IP with existing records, mark it Inactive instead of deleting.',
      ],
      whyImportant:
        'Work Orders cannot be issued without an active IP, IP user logins are restricted to their own partner’s sites, and IP Payment bills calculate gross payable strictly from this IP rate per kW.',
      example:
        'Onboard "OM Renewable" with ₹6,000/kW serving Raipur & Durg. When a 3 kW site is commissioned and billed, IP Payment automatically calculates ₹18,000 gross.',
    },
    hi: {
      whatIsThis:
        'यह सभी इंस्टॉलेशन पार्टनर्स / कॉन्ट्रैक्टर्स (IP) का रजिस्टर है — इसमें उनका संपर्क विवरण, काम करने के जिले और प्रति kW पेमेंट रेट सेव होता है।',
      whatToDo: [
        '"Onboard IP" दबाएँ और फर्म का नाम, कॉन्टैक्ट पर्सन, 10 अंकों का मोबाइल नंबर और ईमेल भरें।',
        'पार्टनर बिलिंग के लिए स्वीकृत "IP rate per kW (₹)" दर्ज करें।',
        'जिन जिलों में वे काम करते हैं उन्हें टिक करें और Active चालू रखें।',
        'जिस IP के पहले से वर्क ऑर्डर हों, उसे delete करने के बजाय Inactive कर दें।',
      ],
      whyImportant:
        'Active IP के बिना Work Order जारी नहीं हो सकता, IP यूज़र को केवल अपने ही काम दिखते हैं, और IP Payment बिल की गणना इसी प्रति-kW रेट से होती है।',
      example:
        'अगर "OM Renewable" का रेट ₹6,000/kW है और वे 3 kW की साइट कमीशन करते हैं, तो IP Payment में ₹18,000 gross अपने-आप बन जाता है।',
    },
  },
  Warehouses: {
    icon: Warehouse,
    connectedModules: ['Material & Purchase (GRN)', 'Stock Balance', 'Dispatch & Receiving'],
    en: {
      whatIsThis:
        'Master directory of Central warehouses and District stores where solar material is received, held, and dispatched from.',
      whatToDo: [
        'Click "Add warehouse" and enter the store name.',
        'Choose Type: "Central" (e.g. main Raipur hub) or "District" (requires selecting a District).',
        'Add the full physical address and click "Save".',
      ],
      whyImportant:
        'Goods Receipt (GRN), opening stock entries, warehouse-wise stock balances, and Dispatch plans all require a valid warehouse to track where every item is stored.',
      example:
        'Create "Raipur Central Hub" (Central) for incoming vendor GRNs and "Raigarh District Store" (District) so dispatches can select the exact source warehouse.',
    },
    hi: {
      whatIsThis:
        'यह सभी Central वेयरहाउस और District स्टोर की मास्टर सूची है जहाँ सोलर मटेरियल प्राप्त किया जाता है, रखा जाता है और डिस्पैच किया जाता है।',
      whatToDo: [
        '"Add warehouse" दबाएँ और स्टोर का नाम भरें।',
        'Type चुनें: "Central" (मुख्य वेयरहाउस) या "District" (इसके लिए जिला चुनना जरूरी है)।',
        'स्टोर का पूरा पता भरकर "Save" करें।',
      ],
      whyImportant:
        'GRN (माल प्राप्ति), Opening Stock, वेयरहाउस के हिसाब से स्टॉक बैलेंस और Dispatch प्लान — इन सभी के लिए कम से कम एक वेयरहाउस होना अनिवार्य है।',
      example:
        '"Raipur Central Hub" (Central) और "Raigarh District Store" (District) बनाने पर आप अलग-अलग जगह का स्टॉक और डिस्पैच ट्रैक कर सकते हैं।',
    },
  },
  'Items & BOM': {
    icon: Boxes,
    connectedModules: ['Material Planning (Lot BOM)', 'Purchase Orders', 'Stock', 'Dispatch Serial Scan'],
    en: {
      whatIsThis:
        'Two-part inventory master: (1) Item Master catalog of solar components, and (2) BOM Templates defining how many items are needed per kW system size.',
      whatToDo: [
        'Click "Load standard rooftop items" (or "Add item") to register Modules, Inverters, Structures, ACDB/DCDB, Cables, Earthing, LA, and Logger.',
        'Mark Modules, Inverters, and Loggers as "Serial-numbered" so their serials must be scanned at dispatch.',
        'Click "Add template" under BOM templates for each system size in your rate card (e.g. 1 kW, 2 kW, 3 kW) and enter exact per-site quantities.',
      ],
      whyImportant:
        'Without a BOM template for a site’s kW size, Material Planning cannot calculate lot requirements or shortfalls, Material Ready cannot be sent, and Dispatch blocks loading due to missing module count.',
      example:
        'For a 2 kW template with MOD-DCR × 4 and INV-2KW × 1, a lot of 10 × 2 kW sites automatically demands 40 modules and 10 inverters in Lot BOM, and requires 4 module serial scans per site at dispatch.',
    },
    hi: {
      whatIsThis:
        'इसमें दो मुख्य मास्टर हैं: (1) Item Master — सोलर मटेरियल की सूची, और (2) BOM Templates — हर kW सिस्टम साइज में प्रति साइट लगने वाली सामग्री की मात्रा।',
      whatToDo: [
        '"Load standard rooftop items" (या "Add item") से Module, Inverter, Structure, ACDB/DCDB, Cable, Earthing, LA और Logger जोड़ें।',
        'Module, Inverter और Logger पर "Serial-numbered" चालू रखें ताकि डिस्पैच पर सीरियल स्कैन हो सके।',
        'रेट कार्ड के हर kW साइज (जैसे 1 kW, 2 kW, 3 kW) के लिए "Add template" से सही प्रति-साइट मात्रा भरें।',
      ],
      whyImportant:
        'यदि किसी kW साइज का BOM template नहीं बना है, तो Material Planning कमी (shortfall) नहीं निकाल पाएगा, Material Ready नहीं जाएगा और Dispatch पर "no module line in BOM template" एरर आएगा।',
      example:
        'अगर 2 kW टेम्पलेट में MOD-DCR × 4 और INV-2KW × 1 है, तो 10 × 2 kW साइट वाले लॉट के लिए सिस्टम अपने-आप 40 मॉड्यूल और 10 इन्वर्टर की मांग दिखाएगा और डिस्पैच पर हर साइट के 4 सीरियल स्कैन मांगेगा।',
    },
  },
  'Data & Backup': {
    icon: Database,
    connectedModules: ['All Database Modules', 'Live Sync', 'Admin Recovery'],
    en: {
      whatIsThis:
        'Live Supabase PostgreSQL connection monitor, manual data refresh tool, and Admin-only JSON backup & restore utility.',
      whatToDo: [
        'Check the Status badge ("Connected" vs "Issue Detected") and Last Synced time.',
        'Click "Refresh Live Data from Database" if you want an immediate full sync across modules.',
        'Before running major SQL changes or bulk updates, click "Export Database Backup (JSON)" to save a safe copy.',
        'Use "Restore Backup to Database" only to recover records from a valid SuryaSetu JSON backup file.',
      ],
      whyImportant:
        'The software keeps zero business records in browser storage — this tab confirms database health and lets administrators protect or restore company data safely.',
      example:
        'Before modifying SLA rules or running a database migration, download `suryasetu-ula-backup-YYYY-MM-DD.json` so you always have a clean rollback snapshot.',
    },
    hi: {
      whatIsThis:
        'यह लाइव Supabase PostgreSQL डेटाबेस की कनेक्शन स्थिति देखने, मैन्युअल डेटा रिफ्रेश करने और Admin के लिए JSON बैकअप/रिस्टोर करने का टैब है।',
      whatToDo: [
        'Status बैज ("Connected" या "Issue Detected") और Last Synced समय देखें।',
        'तुरंत नया डेटा लोड करने के लिए "Refresh Live Data from Database" बटन दबाएँ।',
        'किसी बड़े बदलाव या SQL अपडेट से पहले "Export Database Backup (JSON)" से बैकअप डाउनलोड कर लें।',
        '"Restore Backup to Database" का उपयोग केवल सही SuryaSetu JSON बैकअप फाइल से डेटा वापस लाने के लिए करें।',
      ],
      whyImportant:
        'यह सॉफ्टवेयर ब्राउज़र के localStorage में कोई बिज़नेस डेटा नहीं रखता — यह टैब डेटाबेस की सेहत जांचने और सुरक्षित बैकअप लेने के लिए जरूरी है।',
      example:
        'कोई बड़ा SQL बदलाव करने से पहले आज का बैकअप `suryasetu-ula-backup-YYYY-MM-DD.json` डाउनलोड करके सुरक्षित रख लें।',
    },
  },
}

function HelpLangCard({ lang, badge, data }: { lang: string; badge: string; data: LangHelp }) {
  return (
    <div className="sth-card">
      <div className="sth-card-head">
        <span className="sth-lang-badge">{badge}</span>
        <strong>{lang}</strong>
      </div>

      <div className="sth-block">
        <h4>{lang === 'English' ? 'What is this?' : 'यह क्या है?'}</h4>
        <p>{data.whatIsThis}</p>
      </div>

      <div className="sth-block">
        <h4>{lang === 'English' ? 'What should you do?' : 'आपको क्या करना है?'}</h4>
        <ul>
          {data.whatToDo.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ul>
      </div>

      <div className="sth-block sth-why">
        <h4>
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'English' ? 'Why is it important?' : 'यह क्यों जरूरी है?'}</span>
        </h4>
        <p>{data.whyImportant}</p>
      </div>

      <div className="sth-block sth-example">
        <h4>
          <Lightbulb className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'English' ? 'Example' : 'उदाहरण'}</span>
        </h4>
        <p>{data.example}</p>
      </div>
    </div>
  )
}

export function SettingsTabHelpModal({
  tab,
  onClose,
}: {
  tab: SettingsTabName
  onClose: () => void
}) {
  const info = SETTINGS_TAB_HELP[tab]
  const Icon = info.icon

  return (
    <Modal
      size="wide"
      eyebrow="Settings Help Guide · सेटिंग्स गाइड"
      title={tab}
      subtitle="Quick bilingual guide — click the Help (?) button anytime to reopen this popup."
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 12, flexWrap: 'wrap' }}>
          <span className="muted" style={{ fontSize: 11 }}>
            This popup opens automatically once per tab in this session.
          </span>
          <button type="button" className="primary-btn" onClick={onClose}>
            <CheckCircle2 className="w-4 h-4" /> Got It / समझ आ गया
          </button>
        </div>
      }
    >
      <div className="sth-wrap">
        <div className="sth-banner">
          <div className="sth-banner-icon">
            <Icon className="w-5 h-5" />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <strong>Connected Modules / यह सेटिंग किन पेज को प्रभावित करती है</strong>
            <div className="sth-chips">
              {info.connectedModules.map((m) => (
                <Chip key={m} tone="info">
                  <ArrowRight className="w-2.5 h-2.5" /> {m}
                </Chip>
              ))}
            </div>
          </div>
        </div>

        <div className="sth-grid">
          <HelpLangCard lang="English" badge="EN" data={info.en} />
          <HelpLangCard lang="हिंदी (Hindi)" badge="हि" data={info.hi} />
        </div>
      </div>
    </Modal>
  )
}
