import type { GuidanceModule } from './types'

export const MODULES_15_TO_21: GuidanceModule[] = [
  // 15. Payment Tracker
  {
    id: 'payment-tracker',
    stepNumber: 15,
    title: {
      en: 'CSPDCL Payment Tracker & Receivables',
      hi: 'CSPDCL भुगतान ट्रैकर एवं प्राप्य राशि (Receivables)',
    },
    shortLabel: {
      en: 'Payment Tracker',
      hi: 'भुगतान ट्रैकर',
    },
    group: 'Billing & Payment',
    path: '/payment-tracker',
    iconName: 'WalletCards',
    badge: {
      en: 'Stage 14 · Cash Flow & Tranche Realization',
      hi: 'चरण 14 · नकदी प्रवाह एवं किश्त प्राप्ति',
    },
    purpose: {
      en: 'Tracks government disbursements from CSPDCL across contractual payment milestones: Tranche 1 (80% upon commissioning), Tranche 2 (10% after 6 months), and Tranche 3 (10% after 5 years or against CMC PBG). Records bank RTGS/NEFT UTR numbers, tax deductions at source (TDS / GST-TDS), liquidated damages (LD) offsets, and file idle alerts.',
      hi: 'अनुबंधानुसार CSPDCL से मिलने वाली किश्तों को ट्रैक करता है: किश्त 1 (कमीशनिंग पर 80%), किश्त 2 (6 माह बाद 10%), और किश्त 3 (5 वर्ष बाद या बैंक गारंटी पर 10%)। बैंक RTGS UTR नंबर, टीडीएस (TDS) कटौती, पेनल्टी समायोजन और फाइल की गति पर नजर रखता है।',
    },
    whenToOpen: {
      en: 'Whenever submitting invoices, checking Discom file processing status, or reconciling bank credit statements.',
      hi: 'इनवॉइस जमा करने पर, डिस्कॉम में फाइल की स्थिति जांचते समय, या बैंक स्टेटमेंट का मिलान करते समय।',
    },
    whoFillsIt: {
      en: 'Finance Manager, Chief Accounts Officer, or Commercial Head.',
      hi: 'वित्त प्रबंधक, मुख्य लेखा अधिकारी अथवा वाणिज्यिक प्रमुख।',
    },
    dataSourceSummary: {
      en: 'Company Bank Statements, Bank RTGS UTR Advice Slips, CSPDCL Treasury Payment Vouchers, and Form 16A TDS Certificates.',
      hi: 'कंपनी बैंक स्टेटमेंट, बैंक RTGS यूटीआर पर्ची, CSPDCL ट्रेजरी भुगतान वाउचर, और फॉर्म 16A टीडीएस प्रमाणपत्र।',
    },
    howToFillSummary: {
      en: 'Select the billed Lot invoice, click "Record Payment Receipt", enter Tranche (80% / 10% / 10%), Amount Credited, TDS Deducted, Bank UTR Number, and Credit Date, and save.',
      hi: 'बिल किए गए लॉट का इनवॉइस चुनें, "Record Payment Receipt" पर क्लिक करें, किश्त (80% / 10% / 10%), बैंक में आई राशि, टीडीएस कटौती, बैंक UTR नंबर व तारीख दर्ज करें, और सेव करें।',
    },
    exampleSummary: {
      en: 'Receiving Tranche 1 (80%) of Invoice INV-2026-004: ₹30,68,000 received via SBI RTGS UTR SBIN2026022800912; TDS ₹76,700 deducted.',
      hi: 'इनवॉइस INV-2026-004 की किश्त 1 (80%) प्राप्ति: SBI RTGS UTR SBIN2026022800912 द्वारा ₹30,68,000 प्राप्त; ₹76,700 टीडीएस काटा गया।',
    },
    documentSourceSummary: {
      en: 'Official Bank Credit Advice, Discom Payment Disbursement Voucher, and Income Tax Form 26AS.',
      hi: 'बैंक क्रेडिट एडवाइस, डिस्कॉम भुगतान वाउचर, और आयकर फॉर्म 26AS।',
    },
    dependency: {
      en: 'Requires lot tax invoice generated in Lot Docket & Billing (/invoicing).',
      hi: 'Lot Docket & Billing (/invoicing) में टैक्स इनवॉइस का बना होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'Outstanding receivable reduces, cash flow ledger updates, and the lot advances toward financial closeout.',
      hi: 'बकाया प्राप्य राशि कम होती है, कैश फ्लो लेजर अपडेट होता है, और लॉट वित्तीय समापन की ओर बढ़ता है।',
    },
    nextAction: {
      en: 'Navigate to IP Payment (/ip-payment) to release contractual payments to Installation Partners.',
      hi: 'इंस्टॉलेशन पार्टनर्स को उनके भुगतान जारी करने हेतु IP Payment (/ip-payment) पर जाएं।',
    },
    formModalName: {
      en: 'Record Payment Receipt / Tranche Clearance',
      hi: 'भुगतान प्राप्ति / किश्त निकासी दर्ज करें',
    },
    keyActionButtons: [
      {
        label: 'Record Receipt',
        action: { en: 'Opens modal to record bank receipt against an outstanding CSPDCL invoice.', hi: 'बकाया इनवॉइस के विरुद्ध बैंक में प्राप्त राशि दर्ज करने का फॉर्म खोलता है।' },
        location: { en: 'Payment table row action', hi: 'भुगतान तालिका पंक्ति एक्शन' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Bank Account Credit Statement (UTR Slip)', hi: 'बैंक खाता क्रेडिट स्टेटमेंट (UTR पर्ची)' },
        badge: 'Financial Record',
        description: {
          en: 'Bank statement line item confirming credited funds with unique 16-22 digit RTGS/NEFT UTR reference.',
          hi: 'बैंक स्टेटमेंट जो 16-22 अंकों के विशिष्ट RTGS/NEFT UTR संदर्भ के साथ जमा राशि की पुष्टि करता है।',
        },
        relevantFields: ['UTR Number', 'Credited Amount', 'Value Date', 'Remitter Name'],
        sampleReference: 'SBI RTGS UTR SBIN2026022800912',
      },
    ],
    formFields: [
      {
        name: 'utrNo',
        label: { en: 'Bank UTR / Transaction Reference Number', hi: 'बैंक UTR / लेनदेन संदर्भ क्रमांक' },
        meaning: { en: 'Unique Transaction Reference assigned by Reserve Bank of India / Commercial Bank to the RTGS transfer.', hi: 'RTGS ट्रांसफर को बैंक द्वारा दिया गया विशिष्ट लेनदेन संदर्भ नंबर।' },
        whyRequired: { en: 'Auditable legal evidence confirming funds have actually settled in company bank account.', hi: 'ऑडिट हेतु कानूनी प्रमाण जो पुष्टि करता है कि राशि वास्तव में कंपनी खाते में आ चुकी है।' },
        whereToFind: { en: 'Corporate net-banking statement or bank credit SMS.', hi: 'कॉर्पोरेट नेट बैंकिंग स्टेटमेंट या बैंक एसएमएस से।' },
        howToFill: { en: 'Type complete alphanumeric UTR string.', hi: 'पूरा यूटीआर (UTR) नंबर दर्ज करें।' },
        sampleValue: 'SBIN2026022800912',
        required: true,
        commonMistakes: { en: 'Entering internal check numbers instead of bank RTGS UTR reference.', hi: 'बैंक यूटीआर के स्थान पर कंपनी का चेक नंबर भर देना।' },
      },
      {
        name: 'creditedAmount',
        label: { en: 'Amount Credited in Bank (₹)', hi: 'बैंक में जमा हुई राशि (₹)' },
        meaning: { en: 'Net money received after CSPDCL deductions (TDS, GST-TDS, LD).', hi: 'कटौती (टीडीएस आदि) के बाद बैंक में प्राप्त शुद्ध राशि।' },
        whyRequired: { en: 'Reconciles bank balances with the accounting ledger.', hi: 'बैंक बैलेंस का अकाउंटिंग लेजर से मिलान करने के लिए।' },
        whereToFind: { en: 'Exact credit figure shown on bank advice.', hi: 'बैंक स्टेटमेंट में प्रदर्शित शुद्ध क्रेडिट राशि से।' },
        howToFill: { en: 'Enter numeric value in Rupees.', hi: 'रुपयों में संख्या दर्ज करें।' },
        sampleValue: '3068000',
        required: true,
        commonMistakes: { en: 'Entering gross invoice amount instead of actual net credited amount.', hi: 'वास्तविक प्राप्त राशि के स्थान पर कुल इनवॉइस राशि भर देना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Recording 80% First Tranche Payment from CSPDCL',
        hi: 'CSPDCL से 80% प्रथम किश्त भुगतान दर्ज करना',
      },
      scenario: {
        en: 'Invoice INV-2026-004 (Total ₹38,35,000) was submitted. CSPDCL processes 80% milestone (₹30,68,000) via SBI RTGS, deducting ₹76,700 TDS (2%).',
        hi: 'इनवॉइस INV-2026-004 (कुल ₹38,35,000) जमा किया गया था। CSPDCL ने 2% टीडीएस काटकर ₹30,68,000 की 80% किश्त बैंक में भेजी।',
      },
      stepByStep: [
        { en: 'Open Payment Tracker module -> locate Invoice INV-2026-004.', hi: 'Payment Tracker खोलें -> इनवॉइस INV-2026-004 खोजें।' },
        { en: 'Click "Record Receipt" button on the row.', hi: 'पंक्ति में "Record Receipt" बटन दबाएं।' },
        { en: 'Select Tranche: "Milestone 1 (80% on Commissioning)".', hi: 'किश्त चुनें: "Milestone 1 (80% on Commissioning)"।' },
        { en: 'Enter Amount Credited: "3068000", TDS Deducted: "76700".', hi: 'जमा राशि "3068000" और टीडीएस "76700" भरें।' },
        { en: 'Enter UTR: "SBIN2026022800912" and Credit Date: "2026-02-28".', hi: 'UTR "SBIN2026022800912" और तारीख "2026-02-28" भरें।' },
        { en: 'Click "Save Receipt". Balance updates to remaining 20%.', hi: '"Save Receipt" दबाएं। शेष बकाया राशि 20% हो जाती है।' },
      ],
      explanation: {
        en: 'Recording the receipt clears the primary receivable and unlocks funds for vendor settlements.',
        hi: 'भुगतान दर्ज होने से मुख्य प्राप्य राशि कम होती है और वेंडरों को भुगतान करने का रास्ता खुलता है।'
      },
      systemImpact: {
        en: 'The lot payment progress bar advances to 80% green.',
        hi: 'लॉट भुगतान प्रगति बार 80% हरा हो जाता है।'
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Review Invoiced Lots', hi: 'बिल किए गए लॉट देखें' },
        instruction: { en: 'Inspect outstanding invoices and days elapsed since docket submission.', hi: 'बकाया इनवॉइस और सबमिशन के बाद बीते दिनों की समीक्षा करें।' },
      },
      {
        step: 2,
        title: { en: 'Record Bank UTR', hi: 'बैंक UTR दर्ज करें' },
        instruction: { en: 'Enter credited amount, TDS deductions, and bank transaction number.', hi: 'जमा राशि, टीडीएस कटौती और बैंक यूटीआर नंबर दर्ज करें।' },
      },
      {
        step: 3,
        title: { en: 'Monitor Remaining Tranches', hi: 'शेष किश्तों पर नजर रखें' },
        instruction: { en: 'Track Tranche 2 (10% at 6 months) and Tranche 3 (10% CMC PBG).', hi: 'किश्त 2 (6 माह बाद 10%) और किश्त 3 (CMC गारंटी पर 10%) की निगरानी करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Ledger reflects real-time bank realization.', hi: 'लेजर में वास्तविक बैंक प्राप्ति प्रदर्शित होती है।' },
      { en: 'Triggers readiness to release contractor installation fees in IP Payment.', hi: 'IP Payment में वेंडरों को स्थापना शुल्क जारी करने की प्रक्रिया शुरू होती है।' },
    ],
    nextModule: {
      name: 'IP Payment',
      path: '/ip-payment',
      reason: {
        en: 'To clear installation partner invoices, deduct statutory TDS and retention money, and release vendor payouts.',
        hi: 'पार्टनर इनवॉइस की जांच करने, टीडीएस व सुरक्षा राशि काटने और वेंडर भुगतान जारी करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Ignoring file idle alerts when an invoice sits in CSPDCL accounts without payment for over 15 days.', hi: 'CSPDCL में 15 दिनों से अधिक फाइल अटकी रहने पर भी अलर्ट की अनदेखी करना।' },
        impact: { en: 'Severely impairs working capital and delays vendor payments.', hi: 'कार्यशील पूंजी प्रभावित होती है और वेंडर भुगतान में देरी होती है।' },
        solution: { en: 'SuryaSetu raises automated idle file alerts after 7 days; send liaison officer to clear queries immediately.', hi: 'SuryaSetu 7 दिन बाद अलर्ट देता है; तुरंत लाइजनिंग अधिकारी भेजकर फाइल आगे बढ़वाएं।' },
      },
    ],
    proTips: [
      { en: 'Always reconcile monthly bank credits against Form 26AS quarterly to ensure CSPDCL deposits TDS on time.', hi: 'सुनिश्चित करें कि CSPDCL द्वारा काटा गया टीडीएस समय पर आयकर 26AS में जमा हो रहा है।' },
    ],
  },

  // 16. IP Payment
  {
    id: 'ip-payment',
    stepNumber: 16,
    title: {
      en: 'Installation Partner (IP) Billing & Payment',
      hi: 'इंस्टॉलेशन पार्टनर (IP) बिलिंग एवं भुगतान',
    },
    shortLabel: {
      en: 'IP Payment',
      hi: 'पार्टनर भुगतान',
    },
    group: 'Billing & Payment',
    path: '/ip-payment',
    iconName: 'WalletCards',
    badge: {
      en: 'Stage 15 · Subcontractor Settlement',
      hi: 'चरण 15 · वेंडर भुगतान एवं निपटारा',
    },
    purpose: {
      en: 'Audits and processes commercial bills submitted by empaneled Installation Partners (IPs) against verified QC-passed and commissioned sites. Calculates billable capacity based on agreed work order rate cards, deducts 5% retention money (held for workmanship warranty) and statutory TDS (1% or 2%), adjusts material damage or shortage penalties, and approves payment disbursement.',
      hi: 'सत्यापित QC-पास और कमीशन साइटों के आधार पर इंस्टॉलेशन पार्टनर्स (IPs) के बिलों का ऑडिट करता है। वर्क ऑर्डर दरों अनुसार बिल योग्य क्षमता की गणना करता है, 5% सुरक्षा राशि (Retention) और टीडीएस काटता है, सामग्री क्षति पेनल्टी घटाता है और भुगतान स्वीकृत करता है।',
    },
    whenToOpen: {
      en: 'When Installation Partners submit work invoices following site commissioning or QC acceptance.',
      hi: 'जब इंस्टॉलेशन पार्टनर साइट कमीशनिंग या QC स्वीकृति के बाद अपने इनवॉइस प्रस्तुत करें।',
    },
    whoFillsIt: {
      en: 'Accounts Officer, Commercial Manager, or Project Head.',
      hi: 'लेखा अधिकारी, वाणिज्यिक प्रबंधक अथवा प्रोजेक्ट हेड।',
    },
    dataSourceSummary: {
      en: 'IP Tax Invoice, Work Order agreed rate per kW, verified QC-passed site count, and warehouse shortage/damage reports.',
      hi: 'पार्टनर टैक्स इनवॉइस, वर्क ऑर्डर की तय दर, सत्यापित कमीशन साइट संख्या, और वेयरहाउस क्षति/कमी रिपोर्ट।',
    },
    howToFillSummary: {
      en: 'Select IP work order, click "Verify & Create IP Bill", verify billable kW, review automated retention (5%) and TDS (1%/2%) deductions, enter IP Invoice Number, and click "Approve Payment".',
      hi: 'पार्टनर वर्क ऑर्डर चुनें, "Verify & Create IP Bill" पर क्लिक करें, बिल योग्य क्षमता जांचें, स्वतः कटी 5% सुरक्षा राशि व टीडीएस देखें, इनवॉइस नंबर भरें और "Approve Payment" दबाएं।',
    },
    exampleSummary: {
      en: 'Clearing bill for Ankity Solar Solutions for 50 kW commissioned under Lot 1 @ ₹4,500/kW = Gross ₹2,25,000. Retention (5%): ₹11,250, TDS (1%): ₹2,250. Net Payable: ₹2,11,500.',
      hi: 'Ankity Solar Solutions का 50 kW का बिल: 50 kW @ ₹4,500 = कुल ₹2,25,000। सुरक्षा राशि (5%): ₹11,250, TDS (1%): ₹2,250। शुद्ध देय राशि: ₹2,11,500।',
    },
    documentSourceSummary: {
      en: 'IP Commercial Tax Invoice with GSTIN, Site Commissioning Sign-off List, and Subcontractor Work Order Copy.',
      hi: 'पार्टनर का जीएसटी टैक्स इनवॉइस, साइट कमीशनिंग सूची, और वर्क ऑर्डर की प्रति।',
    },
    dependency: {
      en: 'Requires Work Order in Work Orders (/work-orders) and sites with status "QC Passed" or "Commissioned".',
      hi: 'वर्क ऑर्डर का होना और साइट्स का "QC Passed" या "Commissioned" होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'Vendor payable voucher is created. 5% retention is segregated in retention ledger, and payment advice is sent to accounts for bank transfer.',
      hi: 'वेंडर देय वाउचर बन जाता है। 5% सुरक्षा राशि अलग लेजर में जमा होती है और बैंक ट्रांसफर हेतु एडवाइस जारी होती है।',
    },
    nextAction: {
      en: 'Proceed to CMC & Service (/cmc) to monitor 5-year post-commissioning maintenance and breakdown service tickets.',
      hi: '5-वर्षीय रखरखाव और शिकायत निवारण हेतु CMC & Service (/cmc) पर जाएं।',
    },
    formModalName: {
      en: 'Verify & Approve IP Installation Bill',
      hi: 'पार्टनर स्थापना बिल सत्यापित एवं स्वीकृत करें',
    },
    keyActionButtons: [
      {
        label: 'Create IP Bill',
        action: { en: 'Launches bill verification drawer matching claimed sites against system QC records.', hi: 'दावा की गई साइटों का सिस्टम रिकॉर्ड से मिलान कर बिल बनाने का फॉर्म खोलता है।' },
        location: { en: 'IP payment table toolbar', hi: 'पार्टनर भुगतान तालिका टूलबार' },
      },
      {
        label: 'Approve Payment',
        action: { en: 'Approves audited net amount and marks voucher ready for bank disbursement.', hi: 'ऑडिट की गई शुद्ध राशि को मंजूरी देकर बैंक भुगतान हेतु तैयार करता है।' },
        location: { en: 'Bill modal footer', hi: 'बिल फॉर्म फुटर' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Installation Partner Tax Invoice', hi: 'पार्टनर टैक्स इनवॉइस' },
        badge: 'Vendor Invoice',
        description: {
          en: 'Commercial invoice issued by IP stating total installed capacity in kW, rate per kW, and GST calculation.',
          hi: 'पार्टनर द्वारा जारी बिल जिसमें कुल क्षमता kW, प्रति kW दर और जीएसटी का विवरण होता है।',
        },
        relevantFields: ['IP Invoice No', 'Invoice Date', 'Total kW Claimed', 'Gross Amount'],
        sampleReference: 'INV-ANKITY-2026-018',
      },
    ],
    formFields: [
      {
        name: 'ipInvoiceNo',
        label: { en: 'IP Invoice Number', hi: 'पार्टनर इनवॉइस क्रमांक' },
        meaning: { en: 'Invoice reference number submitted by the vendor.', hi: 'वेंडर द्वारा प्रस्तुत बिल का नंबर।' },
        whyRequired: { en: 'Tracks contractor payments and prevents duplicate bill claims.', hi: 'वेंडर भुगतानों पर नजर रखने और दोहरे दावों को रोकने हेतु।' },
        whereToFind: { en: 'Header of vendor physical tax invoice.', hi: 'वेंडर के टैक्स इनवॉइस के शीर्ष पर।' },
        howToFill: { en: 'Type string exactly as printed.', hi: 'बिल पर लिखे अनुसार सटीक दर्ज करें।' },
        sampleValue: 'INV-ANKITY-2026-018',
        required: true,
        commonMistakes: { en: 'Approving invoices without matching GSTIN.', hi: 'जीएसटी नंबर का मिलान किए बिना बिल स्वीकृत करना।' },
      },
      {
        name: 'retentionPercent',
        label: { en: 'Retention Deduction (%)', hi: 'सुरक्षा राशि कटौती (%)' },
        meaning: { en: 'Contractual warranty guarantee retained from vendor bill (typically 5%).', hi: 'कार्य गुणवत्ता गारंटी हेतु वेंडर के बिल से रोकी गई राशि (सामान्यतः 5%)।' },
        whyRequired: { en: 'Ensures the partner returns to fix workmanship defects during the initial warranty period.', hi: 'यह सुनिश्चित करता है कि वारंटी अवधि में खराबी आने पर पार्टनर उसे ठीक करने आए।' },
        whereToFind: { en: 'Subcontract agreement terms.', hi: 'उप-अनुबंध की शर्तों से।' },
        howToFill: { en: 'Auto-set to 5%; can be adjusted if agreement specifies different %.', hi: 'स्वतः 5% सेट होता है; अनुबंध अनुसार बदला जा सकता है।' },
        sampleValue: '5.0',
        required: true,
        commonMistakes: { en: 'Releasing 100% payout without retaining warranty deposit.', hi: 'सुरक्षा राशि रोके बिना पूरा 100% भुगतान कर देना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Auditing and Approving IP Bill for Ankity Solar Solutions',
        hi: 'Ankity Solar Solutions के बिल का ऑडिट और स्वीकृति',
      },
      scenario: {
        en: 'Ankity Solar Solutions submits bill for 50 kW installed under Lot 1 at agreed rate of ₹4,500/kW. Gross bill is ₹2,25,000. System deducts 5% retention and 1% TDS.',
        hi: 'Ankity Solar Solutions ने ₹4,500/kW की दर से 50 kW का ₹2,25,000 का बिल दिया। सिस्टम 5% सुरक्षा राशि और 1% टीडीएस काटता है।',
      },
      stepByStep: [
        { en: 'Open IP Payment module -> click "Create IP Bill".', hi: 'IP Payment खोलें -> "Create IP Bill" पर क्लिक करें।' },
        { en: 'Select Partner: "Ankity Solar Solutions", Lot: "LOT-0001".', hi: 'पार्टनर: "Ankity Solar Solutions", लॉट: "LOT-0001" चुनें।' },
        { en: 'System verifies 50 sites are commissioned, totaling 50 kW.', hi: 'सिस्टम पुष्टि करता है कि 50 साइटें कमीशन हैं (कुल 50 kW)।' },
        { en: 'Enter IP Invoice No "INV-ANKITY-2026-018".', hi: 'पार्टनर इनवॉइस नंबर "INV-ANKITY-2026-018" भरें।' },
        { en: 'Notice gross calculation: 50 kW × ₹4,500 = ₹2,25,000.', hi: 'कुल गणना देखें: 50 kW × ₹4,500 = ₹2,25,000।' },
        { en: 'System deducts Retention (₹11,250) and TDS (₹2,250). Net Payable: ₹2,11,500.', hi: 'सिस्टम सुरक्षा राशि (₹11,250) और TDS (₹2,250) घटाता है। शुद्ध देय: ₹2,11,500।' },
        { en: 'Click "Approve Payment" -> Status turns to "Approved for Disbursement".', hi: '"Approve Payment" दबाएं -> स्थिति "Approved for Disbursement" हो जाती है।' },
      ],
      explanation: {
        en: 'Automated auditing prevents over-billing and ensures retention money is safeguarded.',
        hi: 'स्वचालित ऑडिट अधिक बिलिंग रोकता है और सुरक्षा राशि को सुरक्षित रखता है।'
      },
      systemImpact: {
        en: 'Generates bank payout advice and updates vendor financial ledger.',
        hi: 'बैंक भुगतान एडवाइस तैयार होती है और वेंडर का खाता अपडेट होता है।'
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Select Subcontractor', hi: 'सब-कॉन्ट्रैक्टर चुनें' },
        instruction: { en: 'Pick installation partner and associated lot with completed sites.', hi: 'पार्टनर और पूर्ण साइटों वाले संबंधित लॉट का चयन करें।' },
      },
      {
        step: 2,
        title: { en: 'Audit Billable Capacity', hi: 'बिल योग्य क्षमता की जांच करें' },
        instruction: { en: 'Cross-check claimed sites against system QC-passed and commissioned sites.', hi: 'दावा की गई साइटों का सिस्टम में पास साइटों से मिलान करें।' },
      },
      {
        step: 3,
        title: { en: 'Deduct Retention & TDS', hi: 'सुरक्षा राशि व टीडीएस काटें' },
        instruction: { en: 'Confirm 5% retention and statutory tax deductions before approving payout.', hi: 'भुगतान स्वीकृत करने से पहले 5% सुरक्षा राशि और टैक्स कटौती की पुष्टि करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Voucher moves to accounts for electronic fund transfer (NEFT/RTGS).', hi: 'वाउचर बैंक ट्रांसफर (NEFT/RTGS) हेतु लेखा विभाग में पहुँच जाता है।' },
      { en: '5% retention is scheduled for release after 12 months satisfactory operation.', hi: '12 महीने के संतोषजनक संचालन के बाद 5% सुरक्षा राशि जारी करने हेतु शेड्यूल हो जाती है।' },
    ],
    nextModule: {
      name: 'CMC & Service',
      path: '/cmc',
      reason: {
        en: 'To manage the 5-year Comprehensive Maintenance Contract (CMC), quarterly visits, and customer complaint tickets.',
        hi: '5-वर्षीय व्यापक रखरखाव अनुबंध (CMC), त्रैमासिक दौरों और ग्राहक शिकायतों के प्रबंधन के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Paying IP bills before sites have achieved official "QC Passed" status.', hi: 'साइटों के "QC Passed" होने से पहले ही वेंडर बिलों का भुगतान कर देना।' },
        impact: { en: 'If defective sites fail discom inspection, the company has no financial leverage to compel partner to rectify.', hi: 'यदि खराब साइट सरकारी जांच में फेल होती है, तो वेंडर से काम कराने हेतु कोई वित्तीय दबाव नहीं बचता।' },
        solution: { en: 'SuryaSetu strictly blocks unverified sites from appearing in billable calculations.', hi: 'SuryaSetu असत्यापित साइटों को बिलिंग गणना में शामिल होने से पूरी तरह रोकता है।' },
      },
    ],
    proTips: [
      { en: 'Link warehouse damaged material debit notes directly to the IP bill to recover costs for transit breakages caused by vendor mishandling.', hi: 'वेंडर की लापरवाही से टूटे सामान की वसूली हेतु वेयरहाउस डेबिट नोट सीधे बिल से जोड़ें।' },
    ],
  },

  // 17. CMC & Service
  {
    id: 'cmc',
    stepNumber: 17,
    title: {
      en: 'Comprehensive Maintenance Contract (CMC) & Service',
      hi: 'व्यापक रखरखाव अनुबंध (CMC) एवं सर्विस प्रबंधन',
    },
    shortLabel: {
      en: 'CMC & Service',
      hi: 'CMC एवं सर्विस',
    },
    group: 'CMC & Monitoring',
    path: '/cmc',
    iconName: 'Gauge',
    badge: {
      en: 'Stage 16 · 5-Year Operation & Warranty',
      hi: 'चरण 16 · 5-वर्षीय संचालन एवं वारंटी',
    },
    purpose: {
      en: 'Manages the mandatory 5-year Comprehensive Maintenance Contract (CMC) mandated by CSPDCL tender terms. Schedules mandatory quarterly preventive maintenance visits (panel cleaning, bolt torque checks, inverter health, generation logging), resolves consumer breakdown tickets within 72 hours, tracks generation CUF / PR performance, and prepares annual CMC billing dockets for Discom reimbursement.',
      hi: 'CSPDCL टेंडर के अनुसार अनिवार्य 5-वर्षीय व्यापक रखरखाव अनुबंध (CMC) का प्रबंधन करता है। त्रैमासिक निवारक रखरखाव (सफाई, नट-बोल्ट जांच, उत्पादन लॉगिंग) तय करता है, 72 घंटे में उपभोक्ता शिकायतों का निवारण करता है, और वार्षिक CMC बिलिंग डॉकेट तैयार करता है।',
    },
    whenToOpen: {
      en: 'Throughout the 5-year operational lifecycle following plant commissioning, whenever consumer service tickets are logged, or during scheduled quarterly maintenance cycles.',
      hi: 'कमीशनिंग के बाद 5 वर्षों के दौरान, उपभोक्ता शिकायतें आने पर, अथवा त्रैमासिक रखरखाव चक्र के समय।',
    },
    whoFillsIt: {
      en: 'O&M Engineer, Customer Support Executive, or Field Service Technician.',
      hi: 'O&M इंजीनियर, कस्टमर सपोर्ट एग्जीक्यूटिव अथवा फील्ड सर्विस तकनीशियन।',
    },
    dataSourceSummary: {
      en: 'Consumer Helpline phone calls, IoT Solar Inverter Cloud Monitoring portals, field service technician visit logs, and Discom CUF generation criteria.',
      hi: 'उपभोक्ता हेल्पलाइन कॉल, इन्वर्टर क्लाउड मॉनिटरिंग पोर्टल, फील्ड तकनीशियन विजिट लॉग, और डिस्कॉम उत्पादन मानक।',
    },
    howToFillSummary: {
      en: 'To log a complaint: Click "Log Service Ticket", select Consumer, record issue (e.g. Inverter Error / Zero Generation). To record visit: Open ticket, enter technician findings, replace parts if needed, upload consumer satisfaction sign-off, and click "Resolve Ticket".',
      hi: 'शिकायत दर्ज करने हेतु: "Log Service Ticket" पर क्लिक करें, उपभोक्ता चुनें, समस्या लिखें। विजिट दर्ज करने हेतु: टिकट खोलें, निष्कर्ष लिखें, आवश्यकतानुसार पार्ट बदलें, संतुष्टि हस्ताक्षर अपलोड करें और "Resolve Ticket" दबाएं।',
    },
    exampleSummary: {
      en: 'Resolving Ticket TKT-2026-042 for Consumer PM-2582152: Inverter showing grid under-voltage error. Technician visits on 28-Feb-2026, re-terminates AC connection, logs generation, collects consumer sign-off within 48 hours (well under 72h SLA).',
      hi: 'उपभोक्ता PM-2582152 की शिकायत TKT-2026-042: इन्वर्टर में ग्रिड अंडर-वोल्टेज त्रुटि। तकनीशियन ने 48 घंटे (72 घंटे के SLA से पहले) में कनेक्शन ठीक कर उपभोक्ता हस्ताक्षर सहित टिकट बंद किया।',
    },
    documentSourceSummary: {
      en: 'Quarterly Preventive Maintenance Visit Report (PMR), Breakdown Service Slip signed by Consumer, and Inverter Monthly Generation Log Sheet.',
      hi: 'त्रैमासिक रखरखाव रिपोर्ट (PMR), उपभोक्ता हस्ताक्षरित सर्विस स्लिप, और इन्वर्टर मासिक उत्पादन लॉग शीट।',
    },
    dependency: {
      en: 'Requires site to be officially in "Commissioned" status.',
      hi: 'साइट का आधिकारिक रूप से "Commissioned" स्थिति में होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'Service ticket is closed, maintaining plant uptime > 95% to protect the company from CSPDCL performance penalties.',
      hi: 'शिकायत बंद हो जाती है, प्लांट उपलब्धता 95% से अधिक बनी रहती है जिससे पेनल्टी से बचाव होता है।',
    },
    nextAction: {
      en: 'Navigate to System Info (/system-info) or Reports (/reports) to inspect overall project fleet analytics.',
      hi: 'परियोजना के समग्र विश्लेषण हेतु System Info (/system-info) अथवा Reports (/reports) पर जाएं।',
    },
    formModalName: {
      en: 'Log / Resolve Customer Service Ticket',
      hi: 'ग्राहक सेवा शिकायत दर्ज करें / निवारण करें',
    },
    keyActionButtons: [
      {
        label: 'Log Ticket',
        action: { en: 'Opens modal to register a new breakdown or performance complaint.', hi: 'नई खराबी या कार्यक्षमता शिकायत दर्ज करने का फॉर्म खोलता है।' },
        location: { en: 'Tickets tab toolbar', hi: 'Tickets टैब टूलबार' },
      },
      {
        label: 'Record Visit',
        action: { en: 'Records scheduled quarterly preventive maintenance visit data and photos.', hi: 'त्रैमासिक निवारक रखरखाव दौरे का डेटा और तस्वीरें दर्ज करता है।' },
        location: { en: 'Handover & Schedule tab action', hi: 'Handover & Schedule टैब एक्शन' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Customer Service Report & Sign-off', hi: 'ग्राहक सेवा रिपोर्ट एवं हस्ताक्षर' },
        badge: 'O&M Field Slip',
        description: {
          en: 'Service visit sheet signed by beneficiary confirming the technician attended the site, cleaned modules, verified voltages, and restored generation.',
          hi: 'उपभोक्ता द्वारा हस्ताक्षरित पर्ची जो पुष्टि करती है कि तकनीशियन ने आकर मॉड्यूल साफ किए, वोल्टेज जांचा और प्लांट चालू किया।',
        },
        relevantFields: ['Ticket ID', 'Visit Date', 'Generation Meter Reading', 'Consumer Rating'],
        sampleReference: 'SR-2026-0812.jpg',
      },
    ],
    formFields: [
      {
        name: 'issueType',
        label: { en: 'Complaint Category / Nature of Issue', hi: 'शिकायत की श्रेणी / समस्या का प्रकार' },
        meaning: { en: 'Classification of the reported defect (Zero Generation, Inverter Offline, Physical Damage, MC4 Burnt).', hi: 'खराबी का वर्गीकरण (उत्पादन शून्य, इन्वर्टर बंद, भौतिक टूट-फूट आदि)।' },
        whyRequired: { en: 'Routes ticket to appropriate specialist technician and tracks failure trends.', hi: 'सही तकनीशियन को कार्य सौंपने और खराबी के कारणों के विश्लेषण हेतु।' },
        whereToFind: { en: 'Customer phone call or inverter cloud error code.', hi: 'ग्राहक की शिकायत या इन्वर्टर एरर कोड से।' },
        howToFill: { en: 'Select from dropdown.', hi: 'ड्रॉपडाउन से चुनें।' },
        sampleValue: 'Inverter Offline / Grid Error',
        required: true,
        commonMistakes: { en: 'Selecting "Other" without writing description.', hi: 'विवरण लिखे बिना केवल "Other" चुन लेना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Resolving Consumer Breakdown Ticket within 72 Hours',
        hi: '72 घंटे के भीतर उपभोक्ता की खराबी का निवारण करना',
      },
      scenario: {
        en: 'Consumer PM-2582152 calls helpline on 26-Feb reporting red warning light on inverter. Ticket TKT-2026-042 is raised. Technician visits, replaces blown DC fuse, restores generation, and collects consumer sign-off.',
        hi: 'उपभोक्ता ने इन्वर्टर में लाल बत्ती जलने की सूचना दी। टिकट TKT-2026-042 बना। तकनीशियन ने जाकर DC फ्यूज बदला, प्लांट चालू किया और हस्ताक्षर लिए।',
      },
      stepByStep: [
        { en: 'Open CMC & Service module -> "Tickets" tab.', hi: 'CMC & Service खोलें -> "Tickets" टैब पर जाएं।' },
        { en: 'Click "Log Ticket", select consumer PM-2582152, issue "Inverter Red Light".', hi: '"Log Ticket" दबाएं, उपभोक्ता PM-2582152 चुनें, समस्या "Inverter Red Light" भरें।' },
        { en: 'Assign ticket to Field Technician "Suresh Patel".', hi: 'फील्ड तकनीशियन "सुरेश पटेल" को टिकट सौंपें।' },
        { en: 'Technician visits within 24 hours, diagnoses blown fuse, replaces it.', hi: 'तकनीशियन 24 घंटे में पहुंचकर फ्यूज बदलता है।' },
        { en: 'Uploads photo of working inverter display and signed service slip.', hi: 'चालू इन्वर्टर डिस्प्ले और हस्ताक्षरित पर्ची की फोटो अपलोड करता है।' },
        { en: 'Clicks "Resolve Ticket". Ticket closes at 32 hours (well within 72-hour SLA).', hi: '"Resolve Ticket" दबाता है। टिकट 32 घंटे में बंद हो जाता है (72 घंटे के SLA से बहुत पहले)।' },
      ],
      explanation: {
        en: 'Resolving complaints under 72 hours fulfills CSPDCL CMC agreement conditions and maintains 95% guaranteed plant uptime.',
        hi: '72 घंटे में शिकायत सुलझाने से CSPDCL अनुबंध का पालन होता है और 95% प्लांट उपलब्धता बनी रहती है।'
      },
      systemImpact: {
        en: 'Consumer site status returns to Healthy (Green), preventing any penalty deductions from the annual CMC bill.',
        hi: 'साइट स्थिति पुनः सामान्य (हरी) हो जाती है, जिससे वार्षिक CMC बिल से कटौती नहीं होती।'
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Inspect O&M Queue', hi: 'O&M कतार की जांच करें' },
        instruction: { en: 'Check open tickets sorted by elapsed hours against the 72-hour cutoff.', hi: '72 घंटे की सीमा के आधार पर खुली हुई शिकायतों की समीक्षा करें।' },
      },
      {
        step: 2,
        title: { en: 'Dispatch Service Tech', hi: 'सर्विस तकनीशियन भेजें' },
        instruction: { en: 'Assign field technician with required replacement spares (fuses, MC4, SPD).', hi: 'आवश्यक स्पेयर पार्ट्स (फ्यूज, कनेक्टर आदि) देकर तकनीशियन को भेजें।' },
      },
      {
        step: 3,
        title: { en: 'Close Ticket with Evidence', hi: 'साक्ष्य सहित टिकट बंद करें' },
        instruction: { en: 'Upload customer sign-off and generation meter photo to close ticket.', hi: 'ग्राहक के हस्ताक्षर और मीटर रीडिंग की फोटो लगाकर टिकट बंद करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Ticket history is permanently stored in the site lifecycle archive.', hi: 'शिकायत का इतिहास हमेशा के लिए साइट रिकॉर्ड में दर्ज हो जाता है।' },
      { en: 'Calculates performance score for the annual CSPDCL CMC subsidy claim.', hi: 'वार्षिक CSPDCL CMC सब्सिडी दावे हेतु परफॉर्मेंस स्कोर की गणना करता है।' },
    ],
    nextModule: {
      name: 'Reports',
      path: '/reports',
      reason: {
        en: 'To generate executive project analytics, lot progress scorecards, and audit reports.',
        hi: 'परियोजना सारांश, प्रगति रिपोर्ट और ऑडिट दस्तावेज़ तैयार करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Allowing service tickets to stay open beyond 72 hours without logging an official delay reason.', hi: 'कारण दर्ज किए बिना 72 घंटे से अधिक समय तक शिकायतों को खुला छोड़ना।' },
        impact: { en: 'CSPDCL slashes CMC quarterly maintenance payouts by 10% per delayed ticket.', hi: 'CSPDCL प्रत्येक विलंबित शिकायत पर त्रैमासिक CMC भुगतान में 10% कटौती करता है।' },
        solution: { en: 'If parts require manufacturer replacement, log an interim status with courier tracking number.', hi: 'यदि निर्माता से पार्ट मंगाना हो, तो कूरियर ट्रैकिंग नंबर सहित अंतरिम स्थिति दर्ज करें।' },
      },
    ],
    proTips: [
      { en: 'Schedule routine quarterly cleaning visits right after the harvest and pre-monsoon dust seasons to maintain peak CUF generation.', hi: 'अधिकतम उत्पादन बनाए रखने हेतु फसल कटाई और आंधी-तूफान के मौसम के तुरंत बाद सफाई का दौरा तय करें।' },
    ],
  },

  // 18. System Info
  {
    id: 'system-info',
    stepNumber: 18,
    title: {
      en: 'System Architecture & Data Health',
      hi: 'सिस्टम आर्किटेक्चर एवं डेटा स्वास्थ्य',
    },
    shortLabel: {
      en: 'System Info',
      hi: 'सिस्टम जानकारी',
    },
    group: 'Administration',
    path: '/system-info',
    iconName: 'Gauge',
    badge: {
      en: 'Diagnostics & Storage Telemetry',
      hi: 'निदान एवं स्टोरेज टेलीमेट्री',
    },
    purpose: {
      en: 'Provides technical telemetry regarding local browser storage (IndexedDB / localStorage usage), cloud synchronization status with the Supabase PostgreSQL cluster, file attachment cache size, offline queue integrity, and client environment diagnostics.',
      hi: 'स्थानीय ब्राउज़र स्टोरेज (IndexedDB), सुपाबेस (Supabase) क्लाउड डेटाबेस सिंक स्थिति, फाइल अटैचमेंट आकार, ऑफलाइन कतार और तकनीकी पर्यावरण के संबंध में जानकारी देता है।',
    },
    whenToOpen: {
      en: 'When diagnosing data synchronization issues, checking storage consumption, or verifying that all offline field surveys have uploaded.',
      hi: 'डेटा सिंक समस्याओं के निदान, स्टोरेज खपत जांचने, या ऑफलाइन सर्वे अपलोड की पुष्टि करने के लिए।',
    },
    whoFillsIt: {
      en: 'System Administrator, IT Support Engineer, or Technical Lead.',
      hi: 'सिस्टम एडमिनिस्ट्रेटर, आईटी सपोर्ट इंजीनियर अथवा तकनीकी प्रमुख।',
    },
    dataSourceSummary: {
      en: 'Browser Client Web Storage API, IndexedDB transaction registers, and Supabase REST/PostgREST connection status.',
      hi: 'ब्राउज़र वेब स्टोरेज API, IndexedDB ट्रांजैक्शन रजिस्टर, और Supabase डेटाबेस कनेक्शन स्थिति।',
    },
    howToFillSummary: {
      en: 'Read-only diagnostic screen. Click "Force Cloud Sync" if local changes are pending, or "Verify Database Integrity" to check table linkages.',
      hi: 'केवल-पठन स्क्रीन। लंबित बदलावों को भेजने हेतु "Force Cloud Sync" पर क्लिक करें, या तालिकाओं के मिलान हेतु "Verify Database Integrity" दबाएं।',
    },
    exampleSummary: {
      en: 'Checking system storage: 12.4 MB used in IndexedDB across 50 lots, 100% records synchronized with Supabase cloud cluster, zero pending mutations.',
      hi: 'सिस्टम जांच: 50 लॉट्स का 12.4 MB डेटा सुरक्षित, सुपाबेस क्लाउड के साथ 100% डेटा सिंक, शून्य पेंडिंग कार्य।',
    },
    documentSourceSummary: {
      en: 'Client-side runtime environment metrics and database transaction logs.',
      hi: 'क्लाइंट-साइड रनटाइम पर्यावरण मेट्रिक्स और डेटाबेस ट्रांजैक्शन लॉग।',
    },
    dependency: {
      en: 'None. Diagnostic tool accessible at all times.',
      hi: 'कोई पूर्व शर्त नहीं। हर समय उपलब्ध नैदानिक टूल।',
    },
    expectedResult: {
      en: 'Confirms that all field data collected on laptops and mobile devices is safely stored and backed up.',
      hi: 'पुष्टि करता है कि लैपटॉप और मोबाइल पर एकत्र किया गया सभी फील्ड डेटा सुरक्षित और बैकअप है।',
    },
    nextAction: {
      en: 'Navigate to Reports (/reports) for business reporting or Settings (/settings) for administrative masters.',
      hi: 'व्यावसायिक रिपोर्ट हेतु Reports (/reports) या मास्टर सेटिंग्स हेतु Settings (/settings) पर जाएं।',
    },
    keyActionButtons: [
      {
        label: 'Force Cloud Sync',
        action: { en: 'Immediately flushes all local offline transactions to the remote cloud database.', hi: 'सभी स्थानीय ऑफलाइन ट्रांजैक्शंस को तुरंत रिमोट क्लाउड डेटाबेस में सिंक करता है।' },
        location: { en: 'System health card action', hi: 'सिस्टम स्वास्थ्य कार्ड एक्शन' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Supabase Cloud Database Cluster Telemetry', hi: 'सुपाबेस (Supabase) क्लाउड डेटाबेस टेलीमेट्री' },
        badge: 'System Architecture',
        description: {
          en: 'Real-time heartbeat monitoring PostgreSQL cloud replication, connection pooling, and REST endpoint latency.',
          hi: 'पोस्टग्रेस (PostgreSQL) क्लाउड डेटाबेस कनेक्टिविटी और सिंक स्थिति की वास्तविक समय निगरानी।',
        },
        relevantFields: ['Storage Footprint', 'Pending Sync Mutations', 'API Connection Status'],
        sampleReference: 'Telemetry Log Session #4412',
      },
    ],
    practicalExample: {
      title: {
        en: 'Verifying Offline Survey Sync to Supabase Cloud',
        hi: 'ऑफलाइन सर्वे डेटा के सुपाबेस क्लाउड सिंक का सत्यापन',
      },
      scenario: {
        en: 'A field surveyor returns from a remote rural area with 15 completed surveys recorded offline. System Info confirms all 15 records have synchronized to the central database.',
        hi: 'सर्वेक्षक ग्रामीण क्षेत्र से 15 ऑफलाइन सर्वे करके लौटे। System Info पुष्टि करता है कि सभी 15 रिकॉर्ड केंद्रीय डेटाबेस में सिंक हो चुके हैं।',
      },
      stepByStep: [
        { en: 'Open System Info module from sidebar.', hi: 'साइडबार से System Info मॉड्यूल खोलें।' },
        { en: 'Observe "Sync Status" widget; verify it shows "Connected · 0 Pending".', hi: '"Sync Status" विजेट देखें; जांचें कि "Connected · 0 Pending" दिख रहा है।' },
        { en: 'Check "IndexedDB Usage" card showing active storage utilization.', hi: 'सक्रिय स्टोरेज उपयोग दर्शाने वाला "IndexedDB Usage" कार्ड देखें।' },
        { en: 'If any pending items exist, click "Force Cloud Sync".', hi: 'यदि कोई पेंडिंग कार्य हो, तो "Force Cloud Sync" दबाएं।' },
      ],
      explanation: {
        en: 'Ensures data collected in low-connectivity rural districts is safely archived in the cloud repository.',
        hi: 'सुनिश्चित करता है कि बिना इंटरनेट वाले क्षेत्रों में लिया गया डेटा क्लाउड में सुरक्षित पहुँच चुका है।'
      },
      systemImpact: {
        en: 'Guarantees zero data loss across field operations.',
        hi: 'फील्ड कार्यों में डेटा हानि की शून्य संभावना सुनिश्चित करता है।'
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Inspect Telemetry Cards', hi: 'टेलीमेट्री कार्ड्स देखें' },
        instruction: { en: 'Review connection status, local storage size, and cloud sync indicators.', hi: 'कनेक्शन स्थिति, लोकल स्टोरेज साइज और क्लाउड सिंक संकेतक देखें।' },
      },
      {
        step: 2,
        title: { en: 'Trigger Manual Sync', hi: 'मैनुअल सिंक चलाएं' },
        instruction: { en: 'Click Force Cloud Sync if working across multiple network shifts.', hi: 'नेटवर्क बदलने पर तुरंत Force Cloud Sync पर क्लिक करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'System health logs are updated.', hi: 'सिस्टम स्वास्थ्य लॉग अपडेट हो जाते हैं।' },
    ],
    nextModule: {
      name: 'Reports',
      path: '/reports',
      reason: {
        en: 'To view high-level project analytics, milestone trackers, and export data spreadsheets.',
        hi: 'उच्च-स्तरीय प्रोजेक्ट रिपोर्ट, माइलस्टोन ट्रैकर और एक्सेल शीट निर्यात करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Clearing browser cache/cookies on offline devices before cloud sync finishes.', hi: 'क्लाउड सिंक पूरा होने से पहले ही ऑफलाइन डिवाइस का ब्राउज़र डेटा/कैश साफ कर देना।' },
        impact: { en: 'Permanently destroys unsynchronized field survey photographs and measurements.', hi: 'अनसिंक फील्ड सर्वे की तस्वीरें और माप हमेशा के लिए नष्ट हो जाते हैं।' },
        solution: { en: 'Always verify "0 Pending Sync" in System Info before clearing browser application data.', hi: 'ब्राउज़र साफ करने से पहले हमेशा जांचें कि System Info में 0 Pending दिख रहा हो।' },
      },
    ],
    proTips: [
      { en: 'Use the Data & Backup tab in Settings to take a complete weekly JSON backup for off-site disaster recovery.', hi: 'सुरक्षा हेतु प्रति सप्ताह Settings के Data & Backup टैब से पूरा JSON बैकअप लेकर सुरक्षित रखें।' },
    ],
  },

  // 19. Reports
  {
    id: 'reports',
    stepNumber: 19,
    title: {
      en: 'Executive Reports & Project Analytics',
      hi: 'एग्जीक्यूटिव रिपोर्ट्स एवं प्रोजेक्ट एनालिटिक्स',
    },
    shortLabel: {
      en: 'Reports',
      hi: 'रिपोर्ट्स',
    },
    group: 'Administration',
    path: '/reports',
    iconName: 'BarChart3',
    badge: {
      en: 'Business Intelligence & Dossier Export',
      hi: 'बिजनेस इंटेलिजेंस एवं डॉकेट निर्यात',
    },
    purpose: {
      en: 'Generates comprehensive business intelligence reports and audit spreadsheets across all tender operations: Package & Lot Progress Scorecard, Installation Partner Workmanship Rankings, CSPDCL Billing & Docket Reconciliation, and Liquidated Damages (LD) Exposure Risk Report.',
      hi: 'टेंडर कार्यों की विस्तृत व्यावसायिक रिपोर्ट और एक्सेल शीट तैयार करता है: पैकेज व लॉट प्रगति स्कोरकार्ड, इंस्टॉलेशन पार्टनर रैंकिंग, CSPDCL बिलिंग व डॉकेट समाधान, और एलडी (LD) पेनल्टी जोखिम विश्लेषण।',
    },
    whenToOpen: {
      en: 'Weekly for management review meetings, monthly for CSPDCL coordination meetings, and prior to financial audits.',
      hi: 'प्रबंधन समीक्षा बैठकों के लिए साप्ताहिक, CSPDCL बैठकों हेतु मासिक, और वित्तीय ऑडिट से पहले।',
    },
    whoFillsIt: {
      en: 'Project Director, MIS Executive, Commercial Lead, or General Manager.',
      hi: 'प्रोजेक्ट डायरेक्टर, एमआईएस एग्जीक्यूटिव, कमर्शियल लीड अथवा महाप्रबंधक।',
    },
    dataSourceSummary: {
      en: 'Aggregated relational database across all project phases: contracts, lots, surveys, dispatches, JCRs, invoices, and payments.',
      hi: 'परियोजना के सभी चरणों का संकलित डेटाबेस: अनुबंध, लॉट, सर्वे, डिस्पैच, JCR, इनवॉइस और भुगतान।',
    },
    howToFillSummary: {
      en: 'Select desired report tab (e.g. Lot Progress / Partner Ranking / LD Risk), choose Package and Circle filters, review graphical metrics, and click "Export to CSV" or "Download PDF Dossier".',
      hi: 'वांछित रिपोर्ट टैब चुनें (जैसे Lot Progress/Partner Ranking), पैकेज व सर्किल फ़िल्टर लगाएं, ग्राफ देखें और "Export to CSV" या "Download PDF Dossier" दबाएं।',
    },
    exampleSummary: {
      en: 'Exporting the Monthly Executive Review for CSPDCL Chief Engineer: 850 kW awarded, 450 kW surveyed, 300 kW installed, 200 kW commissioned, ₹76 Lakhs billed, zero LD incurred.',
      hi: 'CSPDCL मुख्य अभियंता हेतु मासिक रिपोर्ट: 850 kW स्वीकृत, 450 kW सर्वेक्षित, 300 kW स्थापित, 200 kW कमीशन, ₹76 लाख बिल प्रस्तुत, शून्य पेनल्टी।',
    },
    documentSourceSummary: {
      en: 'CSPDCL Review Meeting Format, Monthly Progress Report (MPR), and Chartered Accountant Audit Formats.',
      hi: 'CSPDCL समीक्षा बैठक प्रारूप, मासिक प्रगति रिपोर्ट (MPR), और सीए ऑडिट प्रारूप।',
    },
    dependency: {
      en: 'Pulls data from all previous modules in the software.',
      hi: 'सॉफ्टवेयर के अन्य सभी मॉड्यूल्स से डेटा प्राप्त करता है।',
    },
    expectedResult: {
      en: 'Instant generation of audit-proof executive reports with zero manual calculation errors.',
      hi: 'मानवीय त्रुटि के बिना तत्काल ऑडिट-सत्यापित कार्यकारी रिपोर्ट तैयार होती है।',
    },
    nextAction: {
      en: 'Navigate to Settings (/settings) to configure system rate cards, SLAs, warehouses, and BOM templates.',
      hi: 'रेट कार्ड, SLA, वेयरहाउस और BOM टेम्पलेट्स सेट करने हेतु Settings (/settings) पर जाएं।',
    },
    keyActionButtons: [
      {
        label: 'Export to CSV',
        action: { en: 'Downloads raw report data formatted for Microsoft Excel.', hi: 'एक्सेल में विश्लेषण हेतु कच्चा रिपोर्ट डेटा डाउनलोड करता है।' },
        location: { en: 'Report view toolbar', hi: 'रिपोर्ट टूलबार' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'CSPDCL Monthly Review Agenda Format', hi: 'CSPDCL मासिक समीक्षा एजेंडा प्रारूप' },
        badge: 'Discom Reporting Standard',
        description: {
          en: 'Official agenda matrix required by CSPDCL Superintending Engineers for inter-departmental review meetings.',
          hi: 'CSPDCL अधीक्षण अभियंताओं द्वारा समीक्षा बैठकों हेतु निर्धारित आधिकारिक प्रारूप।',
        },
        relevantFields: ['Total Lots', 'Installed Sites', 'Commissioned kW', 'Pending Meter Testing'],
        sampleReference: 'MPR-CSPDCL-FEB-2026',
      },
    ],
    practicalExample: {
      title: {
        en: 'Generating Package Executive Summary for Management Review',
        hi: 'प्रबंधन समीक्षा हेतु पैकेज का कार्यकारी सारांश बनाना',
      },
      scenario: {
        en: 'Project Director needs a comprehensive progress report for Package 3 (Raipur). Filters the report by circle, inspects stage progression, and downloads the CSV report for the board meeting.',
        hi: 'प्रोजेक्ट डायरेक्टर को पैकेज 3 (रायपुर) की विस्तृत प्रगति रिपोर्ट चाहिए। सर्किल अनुसार फ़िल्टर कर बैठक हेतु CSV रिपोर्ट डाउनलोड करते हैं।',
      },
      stepByStep: [
        { en: 'Open Reports module from sidebar.', hi: 'साइडबार से Reports मॉड्यूल खोलें।' },
        { en: 'Select Package filter: "ULA Rooftop Solar — Package 3 (Raipur)".', hi: 'पैकेज फ़िल्टर चुनें: "ULA Rooftop Solar — Package 3 (Raipur)"।' },
        { en: 'Review pipeline chart showing progression from Survey -> Install -> JCR -> Commissioned.', hi: 'सर्वे -> इंस्टॉलेशन -> JCR -> कमीशनिंग की प्रगति दर्शाने वाला पाइपलाइन चार्ट देखें।' },
        { en: 'Click "Export to CSV" to generate Excel spreadsheet.', hi: 'एक्सेल शीट बनाने हेतु "Export to CSV" पर क्लिक करें।' },
      ],
      explanation: {
        en: 'Eliminates hours of manual data collation across spreadsheets, delivering instant verified figures.',
        hi: 'घंटों की मैन्युअल एक्सेल मेहनत को समाप्त कर तत्काल सत्यापित आंकड़े उपलब्ध कराता है।'
      },
      systemImpact: {
        en: 'Enables high-level executive decision-making and bottleneck resolution.',
        hi: 'उच्च-स्तरीय रणनीतिक निर्णय लेने और अड़चनों को दूर करने में सहायता करता है।'
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Select Analytics Tab', hi: 'एनालिटिक्स टैब चुनें' },
        instruction: { en: 'Choose between Lot Tracker, Partner Rankings, and Financial Exposure.', hi: 'लॉट ट्रैकर, पार्टनर रैंकिंग और वित्तीय विश्लेषण में से चुनें।' },
      },
      {
        step: 2,
        title: { en: 'Apply Filters', hi: 'फ़िल्टर लगाएं' },
        instruction: { en: 'Filter by specific package, district, or date range.', hi: 'विशिष्ट पैकेज, जिले या तिथि अनुसार फ़िल्टर करें।' },
      },
      {
        step: 3,
        title: { en: 'Download Excel Dossier', hi: 'एक्सेल शीट डाउनलोड करें' },
        instruction: { en: 'Click Export to CSV to share report with stakeholders.', hi: 'अधिकारियों से साझा करने हेतु Export to CSV पर क्लिक करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Report is downloaded to user computer as spreadsheet.', hi: 'रिपोर्ट एक्सेल स्प्रेडशीट के रूप में डाउनलोड हो जाती है।' },
    ],
    nextModule: {
      name: 'Settings',
      path: '/settings',
      reason: {
        en: 'To configure master rate cards, SLAs, installation partners, warehouses, and BOM templates per system size.',
        hi: 'मास्टर रेट कार्ड, SLA, पार्टनर्स, वेयरहाउस और क्षमता-वार BOM टेम्पलेट्स कॉन्फ़िगर करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Failing to check the "Overdue Lots" filter before submitting monthly progress reports to CSPDCL.', hi: 'CSPDCL को रिपोर्ट भेजने से पहले विलंबित (Overdue) लॉट की जांच न करना।' },
        impact: { en: 'Leads to discrepancies when Discom detects overdue lots during review meetings.', hi: 'समीक्षा बैठक में विसंगतियां सामने आती हैं जब डिस्कॉम विलंबित लॉट पकड़ता है।' },
        solution: { en: 'Always review the LD Risk Report first to prepare justifications for any delayed lots.', hi: 'विलंबित लॉट के वैध कारणों की तैयारी हेतु हमेशा पहले LD Risk रिपोर्ट देखें।' },
      },
    ],
    proTips: [
      { en: 'The Partner Ranking tab clearly highlights which installation partners maintain the fastest turnaround times and lowest rejection rates.', hi: 'पार्टनर रैंकिंग टैब स्पष्ट रूप से दर्शाता है कि किस वेंडर का काम सबसे तेज और गुणवत्तायुक्त है।' },
    ],
  },

  // 20. Settings
  {
    id: 'settings',
    stepNumber: 20,
    title: {
      en: 'System Settings, Masters & BOM Templates',
      hi: 'सिस्टम सेटिंग्स, मास्टर डेटा एवं क्षमता-वार BOM टेम्पलेट्स',
    },
    shortLabel: {
      en: 'Settings',
      hi: 'सेटिंग्स',
    },
    group: 'Administration',
    path: '/settings',
    iconName: 'Settings2',
    badge: {
      en: 'Master Configurations & Rate Cards',
      hi: 'मास्टर कॉन्फ़िगरेशन एवं रेट कार्ड',
    },
    purpose: {
      en: 'Configures foundational master parameters used across every single module: commercial rate cards per kW, SLA day cutoffs (D5 Feasibility, D6 Design, D7 Material Ready, D20 Install, D30 Commission), CSPDCL district and circle master tables, empaneled Installation Partners (IPs), Central/District Warehouses, standard Item Master catalog, and BOM Templates per System Size (1 kW, 2 kW, 3 kW, 5 kW) that govern automatic material calculations in Material Planning & Purchase.',
      hi: 'प्रत्येक मॉड्यूल में उपयोग होने वाले आधारभूत मापदंडों को कॉन्फ़िगर करता है: प्रति kW कमर्शियल रेट कार्ड, SLA समय-सीमाएं (D5 सर्वे, D6 डिजाइन, D7 सामग्री, D20 इंस्टॉलेशन, D30 कमीशन), जिले व सर्किल, पंजीकृत पार्टनर्स (IPs), वेयरहाउस, मानक सामग्री सूची, और क्षमता-वार BOM टेम्पलेट्स (1, 2, 3, 5 kW) जो सामग्री योजना में स्वतः गणना को नियंत्रित करते हैं।',
    },
    whenToOpen: {
      en: 'During initial software onboarding, whenever tender rate cards or SLA days are amended by CSPDCL, when onboarding a new installation partner or warehouse, or when Engineering updates technical BOM item templates.',
      hi: 'शुरुआती सॉफ्टवेयर सेटअप के समय, CSPDCL द्वारा दरें या नियम बदलने पर, नया पार्टनर या वेयरहाउस जोड़ने पर, या इंजीनियरिंग द्वारा BOM टेम्पलेट अपडेट करने पर।',
    },
    whoFillsIt: {
      en: 'System Administrator, Project Director, or Engineering Lead.',
      hi: 'सिस्टम एडमिनिस्ट्रेटर, प्रोजेक्ट डायरेक्टर अथवा इंजीनियरिंग प्रमुख।',
    },
    dataSourceSummary: {
      en: 'CSPDCL Master Tender NIT Contract Clauses, Approved Technical GTP Specifications, Company Financial Rate Card, and Central/District Warehouse Lease Agreements.',
      hi: 'CSPDCL टेंडर शर्तें, अनुमोदित तकनीकी GTP मानक, कंपनी की दर सूची, और वेयरहाउस अनुबंध।',
    },
    howToFillSummary: {
      en: 'Navigate across the 6 tabs: General & SLA, Areas, Installation Partners, Warehouses, Items & BOM, and Data & Backup. For BOM templates, go to "Items & BOM", click "Add template", input kW rating (e.g. 2 or 3 kW), add items with quantities and units from the standard master, and click "Save".',
      hi: 'सभी 6 टैब देखें: General & SLA, Areas, Installation Partners, Warehouses, Items & BOM, Data & Backup। BOM टेम्पलेट हेतु "Items & BOM" में जाएं, "Add template" दबाएं, kW क्षमता लिखें, मानक सूची से सामग्री व मात्रा जोड़ें, और "Save" करें।',
    },
    exampleSummary: {
      en: 'Creating standard 3 kW BOM Template: 6 × 540 Wp DCR Modules, 1 × 3 kW Inverter, 1 MMS Set, 3 Earthing Pits, 1 Lightning Arrester, 40m DC Cable, 25m AC Cable, 1 Data Logger. Saved and active for Material Planning.',
      hi: '3 kW का मानक BOM टेम्पलेट बनाना: 6 × 540 Wp DCR मॉड्यूल, 1 × 3 kW इन्वर्टर, 1 स्ट्रक्चर सेट, 3 अर्थिंग किट, 1 लाइटनिंग अरेस्टर, 40 मी DC केबल, 25 मी AC केबल, 1 डेटा लॉगर। सुरक्षित व सक्रिय।',
    },
    documentSourceSummary: {
      en: 'Approved Company Bill of Materials (BOM) Standard Sheet, CSPDCL Approved Technical Drawing Package, and Vendor Price Contracts.',
      hi: 'कंपनी की स्वीकृत मानक सामग्री सूची (BOM), CSPDCL अनुमोदित ड्राइंग पैकेज, और वेंडर अनुबंध।',
    },
    dependency: {
      en: 'This is the master configuration module for the whole application. Must be set up before lots and purchase orders are executed.',
      hi: 'यह पूरे एप्लिकेशन का मास्टर मॉड्यूल है। लॉट और खरीद आदेश चलाने से पहले इसका सेटअप होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'All operational forms, dropdowns, and automated shortfall calculations reflect the saved master parameters.',
      hi: 'सभी फॉर्म, ड्रॉपडाउन और स्वचालित सामग्री गणनाएं इन मास्टर सेटिंग्स के अनुसार चलने लगती हैं।',
    },
    nextAction: {
      en: 'Navigate to Users & Roles (/users-roles) to manage team logins, or Material Planning & Purchase (/material-purchase) to see the BOM templates calculate real requirements.',
      hi: 'टीम लॉगिन हेतु Users & Roles (/users-roles) पर जाएं, या सामग्री मांग देखने हेतु Material Planning & Purchase (/material-purchase) पर जाएं।',
    },
    formModalName: {
      en: 'Add / Edit BOM Template per System Size',
      hi: 'क्षमता-वार BOM टेम्पलेट जोड़ें / संपादित करें',
    },
    keyActionButtons: [
      {
        label: 'Add template',
        action: { en: 'Opens modal to create a new Bill of Materials template for a specific system capacity (kW).', hi: 'विशिष्ट क्षमता (kW) के लिए नया सामग्री सूची (BOM) टेम्पलेट बनाने का फॉर्म खोलता है।' },
        location: { en: 'Items & BOM tab -> BOM templates per system size section', hi: 'Items & BOM टैब -> BOM templates per system size सेक्शन' },
      },
      {
        label: 'Load suggested items',
        action: { en: 'Populates the standard rooftop kit item codes (Modules, Inverter, Structure, ACDB, DCDB, Earthing, LA, Cables, Logger).', hi: 'मानक सोलर किट उपकरण कोड (पैनल, इन्वर्टर, स्ट्रक्चर, बॉक्स, अर्थिंग, केबल आदि) स्वतः भरता है।' },
        location: { en: 'Items & BOM tab toolbar', hi: 'Items & BOM टैब टूलबार' },
      },
      {
        label: 'Save settings',
        action: { en: 'Persists General & SLA configurations to local storage and Supabase database.', hi: 'General & SLA सेटिंग्स को डेटाबेस में सुरक्षित करता है।' },
        location: { en: 'General & SLA tab footer', hi: 'General & SLA टैब फुटर' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Engineering Approved Standard BOM Configuration', hi: 'इंजीनियरिंग अनुमोदित मानक BOM विन्यास' },
        badge: 'Engineering Specification',
        description: {
          en: 'Approved material specification document signed by Engineering Head detailing exact component quantities per system size (1, 2, 3, 5 kW).',
          hi: 'इंजीनियरिंग प्रमुख द्वारा हस्ताक्षरित दस्तावेज़ जिसमें प्रत्येक क्षमता (1, 2, 3, 5 kW) के लिए आवश्यक सामग्री की सटीक मात्रा दर्ज होती है।',
        },
        relevantFields: ['System Capacity kW', 'Item Code', 'Quantity', 'Unit', 'Category'],
        sampleReference: 'BOM-ENG-STD-2026-REV3',
      },
    ],
    formFields: [
      {
        name: 'kw',
        label: { en: 'System Size / Capacity (kW)', hi: 'सिस्टम क्षमता (kW)' },
        meaning: { en: 'The rated solar power capacity for this template in kilo-Watts (e.g. 1, 2, 3, or 5).', hi: 'इस टेम्पलेट के लिए निर्धारित सोलर क्षमता kW में (जैसे 1, 2, 3 या 5)।' },
        whyRequired: { en: 'Material Planning matches consumer sanction capacity to this exact kW template to auto-calculate required stock.', hi: 'सामग्री योजना उपभोक्ता की स्वीकृत क्षमता का इस kW टेम्पलेट से मिलान कर आवश्यक स्टॉक की गणना करती है।' },
        whereToFind: { en: 'Tender capacity categories and beneficiary sanction loads.', hi: 'टेंडर क्षमता श्रेणियों और उपभोक्ता स्वीकृत लोड से।' },
        howToFill: { en: 'Enter positive number (e.g. 1, 2, 3, 5).', hi: 'धनात्मक संख्या दर्ज करें (जैसे 1, 2, 3, 5)।' },
        sampleValue: '3',
        required: true,
        commonMistakes: { en: 'Creating multiple duplicate templates for the same kW rating.', hi: 'एक ही kW क्षमता के लिए एक से अधिक डुप्लिकेट टेम्पलेट बनाना।' },
      },
      {
        name: 'lines',
        label: { en: 'BOM Item Lines (Code, Quantity, Unit)', hi: 'सामग्री लाइनें (कोड, मात्रा, इकाई)' },
        meaning: { en: 'Table of components required to execute one rooftop plant of this capacity.', hi: 'इस क्षमता का एक रूफटॉप प्लांट लगाने हेतु आवश्यक उपकरणों की सूची।' },
        whyRequired: { en: 'If an item is missing from the template, dispatch will flag an error preventing vehicle loading.', hi: 'यदि टेम्पलेट में कोई वस्तु छूट जाती है, तो डिस्पैच में त्रुटि आएगी और गाड़ी लोड नहीं होगी।' },
        whereToFind: { en: 'Engineering bill of materials and tender technical schedule.', hi: 'इंजीनियरिंग सामग्री सूची और टेंडर तकनीकी अनुसूची से।' },
        howToFill: { en: 'Add line, select Item Code from master, specify Quantity > 0.', hi: 'लाइन जोड़ें, मास्टर से आइटम कोड चुनें, 0 से अधिक मात्रा भरें।' },
        sampleValue: 'MOD-DCR (6 Nos), INV-3KW (1 Nos), STR-SET (1 Set)',
        required: true,
        commonMistakes: { en: 'Entering quantity 0 or adding duplicate lines of the same item.', hi: 'मात्रा 0 लिखना या एक ही उपकरण को दो बार जोड़ देना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Step-by-Step: Creating a 3 kW BOM Template per System Size',
        hi: 'चरण-दर-चरण: 3 kW क्षमता का मानक BOM टेम्पलेट बनाना',
      },
      scenario: {
        en: 'The project receives a new lot containing 3 kW consumer rooftop sites. Before Material Planning can calculate purchase requirements, the Engineering Admin must define the approved 3 kW BOM Template.',
        hi: 'परियोजना को 3 kW की साइटों वाला नया लॉट मिला। सामग्री योजना द्वारा खरीद गणना करने से पहले, इंजीनियरिंग एडमिन को स्वीकृत 3 kW BOM टेम्पलेट बनाना होगा।',
      },
      stepByStep: [
        { en: 'Step 1: Open Settings from the left sidebar navigation.', hi: 'चरण 1: बाईं साइडबार नेविगेशन से Settings खोलें।' },
        { en: 'Step 2: Click the "Items & BOM" tab on the top tab bar.', hi: 'चरण 2: शीर्ष टैब बार से "Items & BOM" टैब पर क्लिक करें।' },
        { en: 'Step 3: If standard item codes are missing, click "Load suggested items" to populate standard rooftop kit codes (MOD-DCR, INV, STR-SET, ACDB, DCDB, EARTH-KIT, LA, CABLES, LOGGER).', hi: 'चरण 3: यदि उपकरण कोड न हों, तो "Load suggested items" दबाकर मानक कोड (पैनल, इन्वर्टर, स्ट्रक्चर आदि) लोड करें।' },
        { en: 'Step 4: Scroll down to the "BOM templates per system size" section.', hi: 'चरण 4: नीचे "BOM templates per system size" सेक्शन पर जाएं।' },
        { en: 'Step 5: Click the "Add template" button (exact button name in UI).', hi: 'चरण 5: "Add template" बटन पर क्लिक करें (UI में वास्तविक बटन नाम)।' },
        { en: 'Step 6: Enter System Size kW: "3".', hi: 'चरण 6: सिस्टम क्षमता kW में "3" दर्ज करें।' },
        { en: 'Step 7: Click "+ Add line" to add each approved component with its quantity and unit.', hi: 'चरण 7: प्रत्येक अनुमोदित उपकरण, मात्रा और इकाई जोड़ने हेतु "+ Add line" दबाएं।' },
        { en: 'Step 8: Cross-verify quantities against the approved technical design (e.g. 6 panels, 1 inverter, 1 structure set, 3 earthing pits).', hi: 'चरण 8: अनुमोदित इंजीनियरिंग डिजाइन से मात्राओं का मिलान करें (जैसे 6 पैनल, 1 इन्वर्टर, 1 स्ट्रक्चर, 3 अर्थिंग)।' },
        { en: 'Step 9: Click "Save template". The modal closes and the 3 kW template appears in the templates list.', hi: 'चरण 9: "Save template" पर क्लिक करें। फॉर्म बंद होगा और 3 kW टेम्पलेट सूची में दिखने लगेगा।' },
        { en: 'Step 10: Open Material Planning & Purchase -> Lot BOM tab; notice all 3 kW sites in the lot now automatically calculate their exact material requirements without any manual entry!', hi: 'चरण 10: Material Planning खोलें -> देखें कि लॉट की सभी 3 kW साइटें बिना किसी मैन्युअल एंट्री के स्वतः अपनी सही सामग्री गणना कर रही हैं!' },
      ],
      table: {
        headers: [
          { en: 'Material / Component', hi: 'सामग्री / उपकरण' },
          { en: 'Item Code', hi: 'आइटम कोड' },
          { en: 'Example Quantity', hi: 'उदाहरण मात्रा' },
          { en: 'Unit', hi: 'इकाई' },
          { en: 'Data Source', hi: 'डेटा स्रोत' },
        ],
        rows: [
          ['Solar PV Module (ALMM DCR Mono PERC)', 'MOD-DCR', '6', 'Nos', 'Approved Technical Design / GTP'],
          ['Grid-Tie Inverter 3 kW', 'INV-3KW', '1', 'Nos', 'Technical Specification / GTP'],
          ['Module Mounting Structure (MMS Set)', 'STR-SET', '1', 'Set', 'Approved Structural Drawings'],
          ['AC Distribution Box (ACDB)', 'ACDB', '1', 'Nos', 'Standard Rooftop Kit Specification'],
          ['DC Distribution Box (DCDB)', 'DCDB', '1', 'Nos', 'Standard Rooftop Kit Specification'],
          ['Chemical Earthing Kit (3 pits)', 'EARTH-KIT', '1', 'Set', 'MNRE Quality Standard (3 Pits)'],
          ['Lightning Arrester with Mast', 'LA', '1', 'Nos', 'MNRE Lightning Protection Norms'],
          ['Solar DC Cable (4 sq mm UV resistant)', 'DC-CABLE', '40', 'm', 'Site Layout / String Distance'],
          ['AC Cable (6 sq mm copper/aluminium)', 'AC-CABLE', '25', 'm', 'Inverter to Main Meter Distance'],
          ['Data Logger with M2M SIM', 'LOGGER', '1', 'Nos', 'CSPDCL Telemetry Requirement'],
        ],
        caption: {
          en: 'Illustrative 3 kW BOM Template. Actual quantities must strictly follow approved tender engineering design and CSPDCL GTP.',
          hi: '3 kW BOM टेम्पलेट का उदाहरणात्मक विवरण। वास्तविक मात्राएं अनुमोदित टेंडर डिजाइन और CSPDCL GTP के अनुसार ही होनी चाहिए।',
        },
      },
      explanation: {
        en: 'BOM templates eliminate repetitive data entry. Instead of typing 10 materials for every single consumer, the system multiplies the template by the number of sites of that kW rating in the lot.',
        hi: 'BOM टेम्पलेट्स बार-बार डेटा भरने की झंझट खत्म करते हैं। प्रत्येक उपभोक्ता के लिए अलग से 10 सामान लिखने के बजाय, सिस्टम उस kW के सभी उपभोक्ताओं के लिए टेम्पलेट को स्वतः गुणा कर देता है।'
      },
      systemImpact: {
        en: 'If a 3 kW template is saved, the moment a 3 kW beneficiary is added to a lot, Material Planning immediately calculates: 50 sites × 6 modules = 300 modules needed, automatically detecting any warehouse inventory shortfall.',
        hi: 'यदि 3 kW टेम्पलेट सुरक्षित है, तो लॉट में 3 kW का उपभोक्ता जुड़ते ही सामग्री योजना स्वतः गणना करती है: 50 साइटें × 6 पैनल = 300 पैनल की आवश्यकता, और वेयरहाउस की कमी तुरंत सामने आ जाती है।'
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Open Settings Masters', hi: 'सेटिंग्स मास्टर खोलें' },
        instruction: { en: 'Click Settings from sidebar and select the relevant configuration tab.', hi: 'साइडबार से Settings पर क्लिक करें और संबंधित टैब चुनें।' },
      },
      {
        step: 2,
        title: { en: 'Set General & SLA Thresholds', hi: 'General एवं SLA समय-सीमाएं तय करें' },
        instruction: { en: 'Configure commercial rate card per kW and milestone days (D5, D6, D7, D20, D30).', hi: 'प्रति kW रेट कार्ड और माइलस्टोन दिन (D5, D6, D7, D20, D30) कॉन्फ़िगर करें।' },
      },
      {
        step: 3,
        title: { en: 'Manage Partners & Warehouses', hi: 'पार्टनर्स एवं वेयरहाउस प्रबंधित करें' },
        instruction: { en: 'Register authorized installation partners and central/district warehouses.', hi: 'अधिकृत इंस्टॉलेशन पार्टनर्स और वेयरहाउस का पंजीकरण करें।' },
      },
      {
        step: 4,
        title: { en: 'Configure BOM Templates per kW', hi: 'क्षमता-वार BOM टेम्पलेट्स बनाएं' },
        instruction: { en: 'Go to Items & BOM tab, click Add template, define kW capacity, and add standard components.', hi: 'Items & BOM टैब में जाएं, Add template दबाएं, kW क्षमता लिखें और मानक उपकरण जोड़ें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Masters update in local IndexedDB and sync to remote Supabase database.', hi: 'मास्टर डेटा स्थानीय IndexedDB में अपडेट होता है और सुपाबेस डेटाबेस में सिंक हो जाता है।' },
      { en: 'All downstream modules immediately use the newly saved rates and templates.', hi: 'आगे के सभी मॉड्यूल्स तुरंत नई दरों और टेम्पलेट्स का उपयोग करने लगते हैं।' },
    ],
    nextModule: {
      name: 'Users & Roles',
      path: '/users-roles',
      reason: {
        en: 'To manage team user accounts, role assignments, and page access permissions.',
        hi: 'टीम के यूजर अकाउंट, भूमिकाएं और पेज देखने की अनुमतियाँ प्रबंधित करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Omitting a BOM template for a system size that exists in the beneficiary list (e.g. creating 1 kW and 3 kW templates, but forgetting 2 kW).', hi: 'हितग्राही सूची में मौजूद किसी क्षमता का BOM टेम्पलेट बनाना भूल जाना (जैसे 1 kW और 3 kW बनाया, पर 2 kW भूल गए)।' },
        impact: { en: 'Dispatch module throws error: "no module line in the 2 kW BOM template" and blocks vehicle dispatch.', hi: 'डिस्पैच मॉड्यूल में त्रुटि आती है: "no module line in the 2 kW BOM template" और वाहन डिस्पैच रुक जाता है।' },
        solution: { en: 'Always create BOM templates for every kW rating represented in the lot (1, 2, 3, 5 kW) before dispatching.', hi: 'डिस्पैच करने से पहले हमेशा लॉट में शामिल प्रत्येक kW (1, 2, 3, 5 kW) के लिए BOM टेम्पलेट अवश्य बनाएं।' },
      },
    ],
    proTips: [
      { en: 'Use the "Load suggested items" button on first run to automatically seed the standard ALMM module, inverter, structure, cable, and BOS catalog items.', hi: 'पहली बार सेटअप करते समय "Load suggested items" बटन का उपयोग करके मानक उपकरणों की सूची स्वतः भरें।' },
    ],
  },

  // 21. Users & Roles
  {
    id: 'users-roles',
    stepNumber: 21,
    title: {
      en: 'Users, Roles & Permission Matrix',
      hi: 'उपयोगकर्ता, भूमिकाएं (Roles) एवं अनुमति मैट्रिक्स',
    },
    shortLabel: {
      en: 'Users & Roles',
      hi: 'उपयोगकर्ता एवं भूमिकाएं',
    },
    group: 'Administration',
    path: '/users-roles',
    iconName: 'Users',
    badge: {
      en: 'Security & Role-Based Access Control (RBAC)',
      hi: 'सुरक्षा एवं भूमिका-आधारित पहुंच नियंत्रण (RBAC)',
    },
    purpose: {
      en: 'Manages user accounts, login credentials, and strict Role-Based Access Control (RBAC) across project departments: Director/Management, Project Head, Project Coordinator, Field Surveyor, Engineering, Purchase/Stores, Dispatch Team, Installation Partner, QC Team, Portal Team, Liaison Officer, Accounts/Billing, and O&M Team. Restricts sensitive operations such as rate card edits, dispatch approval, write-offs, and payment approvals.',
      hi: 'यूजर अकाउंट, लॉगिन और विभाग-वार भूमिका-आधारित सुरक्षा (RBAC) का प्रबंधन करता है: डायरेक्टर, प्रोजेक्ट हेड, कोऑर्डिनेटर, सर्वेक्षक, इंजीनियरिंग, परचेज, डिस्पैच, पार्टनर, QC, पोर्टल, लाइजनिंग, बिलिंग और O&M टीम। संवेदनशील कार्यों जैसे दर में बदलाव, डिस्पैच स्वीकृति और भुगतान मंजूरी को नियंत्रित करता है।',
    },
    whenToOpen: {
      en: 'When onboarding new staff, assigning roles to field teams, updating access permissions, or offboarding employees.',
      hi: 'नए कर्मचारियों को जोड़ने पर, फील्ड टीम को भूमिकाएं सौंपने पर, पहुंच अनुमतियाँ बदलने पर, या कर्मचारियों को हटाने पर।',
    },
    whoFillsIt: {
      en: 'System Administrator or HR/Operations Lead.',
      hi: 'सिस्टम एडमिनिस्ट्रेटर अथवा एचआर/ऑपरेशंस प्रमुख।',
    },
    dataSourceSummary: {
      en: 'Company Organization Chart, Official Staff Employment Records, and Departmental Responsibility Matrix.',
      hi: 'कंपनी का संगठनात्मक ढांचा, कर्मचारी रिकॉर्ड, और विभागीय जिम्मेदारी मैट्रिक्स।',
    },
    howToFillSummary: {
      en: 'Click "Add User", enter Full Name, Email, Mobile, select Role (e.g. QC Team, Dispatch team, Project Coordinator), specify allowed pages if custom, set active status, and save.',
      hi: '"Add User" पर क्लिक करें, पूरा नाम, ईमेल, मोबाइल दर्ज करें, भूमिका (जैसे QC, Dispatch, Coordinator) चुनें, आवश्यक होने पर अनुमत पेज चुनें, सक्रिय स्थिति सेट करें और सेव करें।',
    },
    exampleSummary: {
      en: 'Creating user "Amit Verma" with role "QC team", restricting his access to Survey (/survey) and Quality Control (/qc) modules only.',
      hi: '"अमित वर्मा" का "QC team" भूमिका के साथ खाता बनाना, जिनकी पहुंच केवल Survey (/survey) और QC (/qc) तक सीमित है।',
    },
    documentSourceSummary: {
      en: 'Company HR Appointment Letters, Information Security Policy, and Non-Disclosure Agreements (NDAs).',
      hi: 'कंपनी नियुक्ति पत्र, सूचना सुरक्षा नीति, और गोपनीयता अनुबंध (NDA)।',
    },
    dependency: {
      en: 'Requires active system database.',
      hi: 'सक्रिय सिस्टम डेटाबेस का होना आवश्यक है।',
    },
    expectedResult: {
      en: 'User receives login access strictly bounded to their assigned departmental pages and workflows.',
      hi: 'उपयोगकर्ता को केवल उनके संबंधित विभागीय पेजों और कार्यों तक ही सुरक्षित पहुंच मिलती है।',
    },
    nextAction: {
      en: 'Workflow complete! Users can now execute the entire solar project lifecycle from Step 1 to Step 21.',
      hi: 'कार्यप्रवाह पूर्ण! उपयोगकर्ता अब चरण 1 से 21 तक संपूर्ण सोलर प्रोजेक्ट चक्र का संचालन कर सकते हैं।',
    },
    formModalName: {
      en: 'Add / Edit User Account & Role Assignment',
      hi: 'उपयोगकर्ता खाता जोड़ें / संपादित करें एवं भूमिका सौंपें',
    },
    keyActionButtons: [
      {
        label: 'Add User',
        action: { en: 'Opens modal to create new employee account and assign departmental role.', hi: 'नया कर्मचारी खाता बनाने और विभागीय भूमिका सौंपने का फॉर्म खोलता है।' },
        location: { en: 'Users & Roles toolbar', hi: 'Users & Roles टूलबार' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Company Role Access Matrix Policy', hi: 'कंपनी भूमिका पहुंच मैट्रिक्स नीति' },
        badge: 'Security Policy',
        description: {
          en: 'Internal IT security document defining read/write permissions and escalation hierarchies for each job title.',
          hi: 'आंतरिक आईटी सुरक्षा दस्तावेज़ जो प्रत्येक पद के लिए पढ़ने/लिखने की अनुमतियाँ और रिपोर्टिंग पदानुक्रम तय करता है।',
        },
        relevantFields: ['Role Title', 'Allowed Pages', 'Approval Authority', 'Escalation Officer'],
        sampleReference: 'IT-SEC-RBAC-2026',
      },
    ],
    practicalExample: {
      title: {
        en: 'Onboarding a New QC Inspector with Restricted Role Access',
        hi: 'सीमित पहुंच के साथ नए QC निरीक्षक का खाता बनाना',
      },
      scenario: {
        en: 'Admin onboards new QC Inspector Amit Verma. Creates account with email amit.qc@company.com and assigns "QC team" role, ensuring he cannot edit financial rate cards or delete lots.',
        hi: 'एडमिन ने नए QC इंस्पेक्टर अमित वर्मा का खाता बनाया। उन्हें "QC team" भूमिका दी ताकि वे रेट कार्ड या लॉट डिलीट न कर सकें।',
      },
      stepByStep: [
        { en: 'Open Users & Roles module from sidebar.', hi: 'साइडबार से Users & Roles खोलें।' },
        { en: 'Click "+ Add User" button on the top right.', hi: 'शीर्ष दाईं ओर "+ Add User" बटन दबाएं।' },
        { en: 'Enter Name: "Amit Verma", Email: "amit.qc@company.com", Mobile: "9826199999".', hi: 'नाम "Amit Verma", ईमेल "amit.qc@company.com", मोबाइल "9826199999" भरें।' },
        { en: 'Select Role: "QC team". Notice allowed pages auto-restrict to Survey and QC.', hi: 'भूमिका "QC team" चुनें। देखें कि अनुमत पेज स्वतः Survey और QC तक सीमित हो जाते हैं।' },
        { en: 'Click "Save User". The inspector can now log in securely.', hi: '"Save User" दबाएं। निरीक्षक अब सुरक्षित रूप से लॉगिन कर सकते हैं।' },
      ],
      explanation: {
        en: 'Role-based access ensures data integrity, compliance with privacy rules, and prevents unauthorized operational modifications.',
        hi: 'भूमिका-आधारित सुरक्षा डेटा को सुरक्षित रखती है और अनधिकृत बदलावों को रोकती है।'
      },
      systemImpact: {
        en: 'The user sidebar reflects only the tools needed for their specific job role.',
        hi: 'उपयोगकर्ता के साइडबार में केवल उनके काम से जुड़े टूल ही दिखाई देते हैं।'
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Review Role Permissions', hi: 'भूमिका अनुमतियों की समीक्षा करें' },
        instruction: { en: 'Inspect defined roles and verify which pages each role is allowed to access.', hi: 'निर्धारित भूमिकाएं देखें और जांचें कि किस भूमिका को कौन-से पेज देखने की अनुमति है।' },
      },
      {
        step: 2,
        title: { en: 'Create Staff Account', hi: 'कर्मचारी खाता बनाएं' },
        instruction: { en: 'Click Add User and enter employee email and contact details.', hi: 'Add User दबाएं और कर्मचारी का ईमेल व संपर्क विवरण भरें।' },
      },
      {
        step: 3,
        title: { en: 'Assign Departmental Role', hi: 'विभागीय भूमिका सौंपें' },
        instruction: { en: 'Select role matching employee job description and save.', hi: 'कर्मचारी के पद अनुसार सही भूमिका चुनें और सेव करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'User credentials are created and stored securely in authentication repository.', hi: 'यूजर क्रेडेंशियल्स सुरक्षित रूप से प्रमाणन भंडार में दर्ज हो जाते हैं।' },
    ],
    nextModule: {
      name: 'Dashboard',
      path: '/dashboard',
      reason: {
        en: 'Lifecycle complete! Return to Dashboard to oversee the end-to-end solar project portfolio.',
        hi: 'जीवनचक्र पूर्ण! संपूर्ण सोलर प्रोजेक्ट पोर्टफोलियो की निगरानी हेतु Dashboard पर लौटें।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Giving "Director / Management" full wildcard (*) admin permissions to junior field technicians.', hi: 'फील्ड तकनीशियनों को बिना सोचे-समझे डायरेक्टर या पूर्ण एडमिन अनुमतियाँ दे देना।' },
        impact: { en: 'Risk of accidental lot deletion, unauthorized contract changes, or rate card tampering.', hi: 'गलती से लॉट डिलीट होने या अनुबंध व रेट कार्ड में अनधिकृत बदलाव का जोखिम रहता है।' },
        solution: { en: 'Strictly follow the Principle of Least Privilege: assign only the specific role needed for the job.', hi: 'हमेशा न्यूनतम विशेषाधिकार सिद्धांत का पालन करें: केवल आवश्यक भूमिका ही सौंपें।' },
      },
    ],
    proTips: [
      { en: 'Deactivate an employee account immediately upon departure by switching their status toggle to "Inactive" without deleting historical audit logs.', hi: 'कर्मचारी के जाने पर पुराना रिकॉर्ड मिटाए बिना उनके खाते को तुरंत "Inactive" कर दें।' },
    ],
  },
]

