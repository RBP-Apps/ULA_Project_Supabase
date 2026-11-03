import type { GuidanceModule } from './types'

export const MODULES_1_TO_7: GuidanceModule[] = [
  // 1. Dashboard
  {
    id: 'dashboard',
    stepNumber: 1,
    title: {
      en: 'Executive Dashboard & Project Summary',
      hi: 'एग्जीक्यूटिव डैशबोर्ड एवं प्रोजेक्ट सारांश',
    },
    shortLabel: {
      en: 'Dashboard',
      hi: 'डैशबोर्ड',
    },
    group: 'Main',
    path: '/dashboard',
    iconName: 'LayoutDashboard',
    badge: {
      en: 'Executive Overview',
      hi: 'प्रोजेक्ट अवलोकन',
    },
    purpose: {
      en: 'Provides high-level project visibility, tracking lot-wise 30-day countdown clocks, overdue stages, potential Liquidated Damages (LD) exposure, and billing readiness.',
      hi: 'परियोजना की संपूर्ण प्रगति, लॉट-वार 30 दिवसीय समय-सीमा, लंबित चरण, एलडी (LD) पेनल्टी जोखिम और बिलिंग स्थिति का समग्र अवलोकन प्रदान करता है।',
    },
    whenToOpen: {
      en: 'Daily at the start of work, during management review meetings, and whenever identifying project bottlenecks or approaching deadlines.',
      hi: 'प्रतिदिन कार्य प्रारंभ करने पर, प्रबंधन समीक्षा बैठकों में और समय-सीमा या अटके कार्यों की पहचान के लिए।',
    },
    whoFillsIt: {
      en: 'Read-only for all project teams; automatically calculated by the system from active lots, surveys, dispatches, and commissioning dates.',
      hi: 'सभी प्रोजेक्ट टीमों के लिए केवल-पठन (Read-only); सक्रिय लॉट, सर्वे, डिस्पैच और कमीशनिंग तिथियों से स्वतः गणना होती है।',
    },
    dataSourceSummary: {
      en: 'Aggregated real-time metrics compiled from active Lots, Beneficiary statuses, Invoices, and CSPDCL milestone dates.',
      hi: 'सक्रिय लॉट, हितग्राही स्थिति, बिलिंग और CSPDCL माइलस्टोन तिथियों से संकलित वास्तविक समय डेटा।',
    },
    howToFillSummary: {
      en: 'No manual entry required. Click metric cards or filter chips to drill down into specific lots, overdue sites, or pending dispatches.',
      hi: 'किसी प्रविष्टि की आवश्यकता नहीं। विशिष्ट लॉट, विलंबित कार्य या लंबित डिस्पैच देखने के लिए कार्ड या फ़िल्टर पर क्लिक करें।',
    },
    exampleSummary: {
      en: 'Reviewing 8 active lots in Raipur and Durg circles, noticing Lot 2 has 4 days remaining before the 30-day deadline, requiring urgent commissioning.',
      hi: 'रायपुर एवं दुर्ग सर्किल के 8 सक्रिय लॉट देखना, जिसमें लॉट 2 की 30 दिवसीय समय-सीमा में केवल 4 दिन शेष हैं और तत्काल कमीशनिंग आवश्यक है।',
    },
    documentSourceSummary: {
      en: 'System-generated analytics derived from CSPDCL LOA milestones, Allotment Letters, and JCR dates.',
      hi: 'CSPDCL स्वीकृति आदेश (LOA), आवंटन पत्र एवं जेसीआर (JCR) रिकॉर्ड्स से तैयार विश्लेषणात्मक रिपोर्ट।',
    },
    dependency: {
      en: 'Requires at least one Contract Package and one Lot to display meaningful countdowns and statistics.',
      hi: 'डैशबोर्ड पर आँकड़े दिखने के लिए कम से कम एक अनुबंध पैकेज और एक लॉट का होना आवश्यक है।',
    },
    expectedResult: {
      en: 'Instant clarity on high-risk lots facing LD deductions, enabling proactive intervention before SLA breach.',
      hi: 'पेनल्टी (LD) के जोखिम वाले लॉट की तत्काल पहचान, जिससे समय-सीमा समाप्त होने से पहले सुधारात्मक कार्रवाई की जा सके।',
    },
    nextAction: {
      en: 'Navigate to Contract & Compliance (/contract-compliance) to register tender agreements, or Lots (/lots) to monitor individual consumer sites.',
      hi: 'टेंडर अनुबंध दर्ज करने के लिए Contract & Compliance (/contract-compliance) पर जाएं, या उपभोक्ता साइट्स देखने हेतु Lots (/lots) खोलें।',
    },
    keyActionButtons: [
      {
        label: 'Filter by Package / Circle',
        action: { en: 'Filters all dashboard metrics and tables by specific CSPDCL package or circle.', hi: 'विशिष्ट CSPDCL पैकेज या सर्किल अनुसार सभी आँकड़े फ़िल्टर करता है।' },
        location: { en: 'Top filter toolbar', hi: 'शीर्ष फ़िल्टर टूलबार' },
      },
      {
        label: 'View Lot Details',
        action: { en: 'Opens the detailed 30-day timeline and site checklist for the clicked lot.', hi: 'क्लिक किए गए लॉट की 30 दिवसीय समय-सीमा और साइट चेकलिस्ट खोलता है।' },
        location: { en: 'Lot summary table row', hi: 'लॉट सारांश तालिका की पंक्ति' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'CSPDCL Master Tender Document (NIT)', hi: 'CSPDCL मुख्य टेंडर दस्तावेज़ (NIT)' },
        badge: 'Tender Clause',
        description: {
          en: 'Sets the 30-day completion clock (D0 to D30) and the 1% per week LD penalty formula capped at 10%.',
          hi: '30 दिवसीय कार्य समापन समय (D0 से D30) और 1% प्रति सप्ताह (अधिकतम 10%) एलडी पेनल्टी का निर्धारण करता है।',
        },
        relevantFields: ['Allotment Date (D0)', 'Due Date (D30)', 'LD Exposure (₹)'],
        sampleReference: 'Tender NIT No. 1542, Section 4, Clause 8.1',
      },
    ],
    practicalExample: {
      title: {
        en: 'Analyzing Overdue Lot Risk on Dashboard',
        hi: 'डैशबोर्ड पर विलंबित लॉट जोखिम का विश्लेषण',
      },
      scenario: {
        en: 'Project Head logs in on Day 26 of Lot LOT-0002 (30 consumer sites in Bilaspur). The dashboard flags the lot in red as "At Risk" with ₹18,500 LD potential.',
        hi: 'प्रोजेक्ट हेड लॉट LOT-0002 (बिलासपुर की 30 साइट्स) के 26वें दिन लॉगिन करते हैं। डैशबोर्ड इस लॉट को लाल रंग में "At Risk" और ₹18,500 संभावित पेनल्टी के साथ दर्शाता है।',
      },
      stepByStep: [
        { en: 'Open Dashboard from the left navigation bar.', hi: 'बाईं नेविगेशन पट्टी से Dashboard पर क्लिक करें।' },
        { en: 'Check the "Overdue Lots" counter widget in the top stats bar.', hi: 'शीर्ष सांख्यिकी बार में "Overdue Lots" काउंटर विजेट की जाँच करें।' },
        { en: 'Review the 30-day timeline progress bar showing D0 (Allotment) -> D5 (Feasibility) -> D20 (Install) -> D30 (Commission).', hi: '30-दिवसीय टाइमलाइन बार देखें: D0 (आवंटन) -> D5 (सर्वे) -> D20 (इंस्टॉलेशन) -> D30 (कमीशनिंग)।' },
        { en: 'Click "View Lot" to jump directly into the beneficiary progress list for Lot 2.', hi: 'लॉट 2 के हितग्राहियों की सूची में जाने के लिए "View Lot" पर क्लिक करें।' },
      ],
      explanation: {
        en: 'The system computes LD as: (Uncommissioned Capacity kW × Rate per kW) × 1% per week of delay beyond Day 30.',
        hi: 'सिस्टम एलडी (LD) पेनल्टी की गणना करता है: (अपूर्ण क्षमता kW × प्रति kW दर) × 30 दिन के बाद प्रति सप्ताह 1%।',
      },
      systemImpact: {
        en: 'Enables dispatch and liaison teams to fast-track remaining meter installations before penalty begins accruing.',
        hi: 'डिस्पैच एवं लाइजनिंग टीमों को पेनल्टी शुरू होने से पहले शेष मीटर स्थापना में तेजी लाने में मदद मिलती है।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Inspect KPI Cards', hi: 'मुख्य प्रदर्शन संकेतक (KPIs) देखें' },
        instruction: {
          en: 'Observe Total Lots, Sites Allotted, Capacity in kWp, and Commissioned percentage on the top cards.',
          hi: 'शीर्ष कार्ड्स पर कुल लॉट, आवंटित साइट्स, कुल क्षमता (kWp) और कमीशनिंग प्रतिशत देखें।',
        },
        buttonOrAction: { en: 'Observe top row summary metrics', hi: 'शीर्ष पंक्ति के मेट्रिक्स देखें' },
      },
      {
        step: 2,
        title: { en: 'Identify Bottleneck Lots', hi: 'अटके हुए लॉट की पहचान करें' },
        instruction: {
          en: 'Filter by "Overdue" status to view lots that have exceeded their target milestone dates.',
          hi: 'ऐसे लॉट देखने के लिए "Overdue" फ़िल्टर चुनें जिनकी माइलस्टोन तिथि समाप्त हो चुकी है।',
        },
        buttonOrAction: { en: 'Click "Overdue" filter chip', hi: '"Overdue" फ़िल्टर चिप पर क्लिक करें' },
      },
      {
        step: 3,
        title: { en: 'Examine Liquidated Damages (LD)', hi: 'एलडी (LD) पेनल्टी की समीक्षा करें' },
        instruction: {
          en: 'Check the LD exposure column to calculate financial liability across delayed packages.',
          hi: 'विलंबित पैकेजों पर संभावित वित्तीय देनदारी की गणना हेतु LD exposure कॉलम देखें।',
        },
      },
    ],
    postSubmissionFlow: [
      { en: 'No submission occurs on the dashboard; status updates flow in automatically from downstream execution modules.', hi: 'डैशबोर्ड पर कोई फॉर्म जमा नहीं होता; अन्य मॉड्यूल्स से डेटा यहाँ स्वतः अपडेट होता है।' },
    ],
    nextModule: {
      name: 'Contract & Compliance',
      path: '/contract-compliance',
      reason: {
        en: 'To establish tender packages, agreements, and bank guarantees before executing lots.',
        hi: 'लॉट निष्पादन से पहले टेंडर पैकेज, अनुबंध और बैंक गारंटी दर्ज करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Ignoring the D5 feasibility survey milestone on newly allotted lots.', hi: 'नए आवंटित लॉट पर D5 संभाव्यता सर्वे माइलस्टोन पर ध्यान न देना।' },
        impact: { en: 'Delays material requisitions, ultimately pushing site commissioning past the 30-day deadline.', hi: 'सामग्री माँग में देरी होती है, जिससे साइट कमीशनिंग 30 दिन की सीमा पार कर जाती है।' },
        solution: { en: 'Check dashboard daily for lots within D0-D5 and immediately issue survey work orders to IPs.', hi: 'प्रतिदिन D0-D5 वाले नए लॉट देखें और तुरंत सर्वे वर्क ऑर्डर जारी करें।' },
      },
    ],
    proTips: [
      { en: 'Use the circle dropdown filter to isolate sites by distribution circle (e.g., Raipur, Durg, Bilaspur, Rajnandgaon).', hi: 'विद्युत वितरण सर्किल अनुसार साइट्स छांटने के लिए सर्किल ड्रॉपडाउन फ़िल्टर का उपयोग करें।' },
    ],
  },

  // 2. Contract & Compliance
  {
    id: 'contract-compliance',
    stepNumber: 2,
    title: {
      en: 'Contract & Compliance Management',
      hi: 'अनुबंध एवं अनुपालन प्रबंधन',
    },
    shortLabel: {
      en: 'Contract & Compliance',
      hi: 'अनुबंध एवं अनुपालन',
    },
    group: 'Project Setup',
    path: '/contract-compliance',
    iconName: 'FileCheck2',
    badge: {
      en: 'Stage 1 · Legal & Master Agreement',
      hi: 'चरण 1 · कानूनी एवं मुख्य अनुबंध',
    },
    purpose: {
      en: 'Records official CSPDCL tender agreements, Letter of Award (LOA), Performance Bank Guarantees (PBG), approved GTP (Guaranteed Technical Particulars), and compliance milestones.',
      hi: 'CSPDCL टेंडर अनुबंध, स्वीकृति पत्र (LOA), परफॉर्मेंस बैंक गारंटी (PBG), अनुमोदित तकनीकी विवरण (GTP) और अनुपालन माइलस्टोन्स को दर्ज करता है।',
    },
    whenToOpen: {
      en: 'Immediately upon receipt of the official Letter of Award (LOA) from CSPDCL, or whenever uploading revised bank guarantees or technical approval drawings.',
      hi: 'CSPDCL से आधिकारिक LOA प्राप्त होते ही, या संशोधित बैंक गारंटी अथवा तकनीकी ड्राइंग अपलोड करते समय।',
    },
    whoFillsIt: {
      en: 'Project Coordinator, Tender Executive, or Project Director.',
      hi: 'प्रोजेक्ट कोऑर्डिनेटर, टेंडर एग्जीक्यूटिव अथवा प्रोजेक्ट डायरेक्टर।',
    },
    dataSourceSummary: {
      en: 'Official CSPDCL Letter of Award (LOA), Executed Contract Agreement, and Issuing Bank PBG Guarantee confirmation letter.',
      hi: 'CSPDCL द्वारा जारी आधिकारिक LOA, हस्ताक्षरित अनुबंध पत्र, और बैंक द्वारा जारी PBG गारंटी पत्र।',
    },
    howToFillSummary: {
      en: 'Click "Add New Contract", fill package name, tender reference, total capacity in kWp, contract value, and upload official LOA and PBG PDFs.',
      hi: '"Add New Contract" पर क्लिक करें, पैकेज का नाम, टेंडर संदर्भ, कुल क्षमता (kWp), अनुबंध मूल्य दर्ज करें और LOA व PBG की पीडीएफ अपलोड करें।',
    },
    exampleSummary: {
      en: 'Creating package "ULA Rooftop Solar — Package 3 (Raipur)" for 850 kWp worth ₹12,50,00,000 with ₹1,25,00,000 PBG (10%).',
      hi: '850 kWp क्षमता एवं ₹12.5 करोड़ मूल्य वाले "ULA Rooftop Solar — Package 3 (Raipur)" को 10% PBG (₹1.25 करोड़) के साथ दर्ज करना।',
    },
    documentSourceSummary: {
      en: 'Tender NIT document, Official LOA Letter signed by CSPDCL Chief Engineer, Executed Agreement on non-judicial stamp paper, and Bank PBG confirmation advice.',
      hi: 'टेंडर NIT दस्तावेज़, CSPDCL मुख्य अभियंता द्वारा हस्ताक्षरित LOA पत्र, नॉन-ज्यूडिशियल स्टांप पर अनुबंध, एवं बैंक PBG गारंटी पत्र।',
    },
    dependency: {
      en: 'None. This is the root foundation of the entire software; lots and dispatches cannot be created without an active contract package.',
      hi: 'कोई पूर्व शर्त नहीं। यह संपूर्ण सॉफ्टवेयर का आधार है; सक्रिय अनुबंध के बिना लॉट और डिस्पैच नहीं बनाए जा सकते।',
    },
    expectedResult: {
      en: 'The contract package becomes active. It unlocks lot creation in Stage 2 and establishes the baseline PBG expiry alerts.',
      hi: 'अनुबंध पैकेज सक्रिय हो जाता है। यह चरण 2 में लॉट बनाने की अनुमति देता है और PBG वैधता अलर्ट सेट करता है।',
    },
    nextAction: {
      en: 'Navigate to Lots & Beneficiaries (/lots) to create lots and import consumer allotment lists under this package.',
      hi: 'इस पैकेज के तहत लॉट बनाने और उपभोक्ता आवंटन सूची आयात करने के लिए Lots & Beneficiaries (/lots) पर जाएं।',
    },
    formModalName: {
      en: 'Add New Contract Package / Edit Contract',
      hi: 'नया अनुबंध पैकेज जोड़ें / अनुबंध संपादित करें',
    },
    keyActionButtons: [
      {
        label: 'Add New Contract',
        action: { en: 'Opens the comprehensive contract registration form drawer.', hi: 'अनुबंध पंजीकरण फॉर्म का ड्रॉअर खोलता है।' },
        location: { en: 'Top-right action bar', hi: 'शीर्ष-दायां एक्शन बार' },
      },
      {
        label: 'Compliance Drawer',
        action: { en: 'Checks status of PBG, GTP, drawings, and insurance certificates.', hi: 'PBG, GTP, ड्राइंग और बीमा प्रमाणपत्रों की स्थिति जाँचता है।' },
        location: { en: 'Contract list item row icon', hi: 'अनुबंध सूची पंक्ति आइकन' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Letter of Award (LOA)', hi: 'स्वीकृति पत्र (Letter of Award - LOA)' },
        badge: 'Official CSPDCL Letter',
        description: {
          en: 'Issued by CSPDCL mentioning Package Code, Allotted Capacity kWp, Unit Rate, and LOA issuance date.',
          hi: 'CSPDCL द्वारा जारी पत्र जिसमें पैकेज कोड, आवंटित क्षमता kWp, दर और LOA जारी करने की तिथि दर्ज होती है।',
        },
        relevantFields: ['Contract Name', 'Package Code', 'LOA Number', 'LOA Date', 'Total Capacity (kWp)', 'Contract Value'],
        sampleReference: 'CSPDCL/Comm/ULA/LOA/2026/894 dated 15-Jan-2026',
      },
      {
        docName: { en: 'Performance Bank Guarantee (PBG)', hi: 'परफॉर्मेंस बैंक गारंटी (PBG)' },
        badge: 'Bank Guarantee Advice',
        description: {
          en: 'Issued by scheduled commercial bank for 10% of total contract value, valid for project period plus 60 months CMC.',
          hi: 'अनुसूचित वाणिज्यिक बैंक द्वारा अनुबंध मूल्य के 10% का गारंटी पत्र, जो परियोजना अवधि एवं 60 माह CMC तक मान्य हो।',
        },
        relevantFields: ['PBG Amount', 'PBG Bank', 'PBG Reference No', 'PBG Valid Till'],
        sampleReference: 'BG No. 0045BG2600129 from State Bank of India',
      },
      {
        docName: { en: 'Executed Contract Agreement', hi: 'हस्ताक्षरित अनुबंध पत्र (Agreement)' },
        badge: 'Legal Agreement',
        description: {
          en: 'Formal contract signed between CSPDCL and the executing contractor on appropriate non-judicial stamp paper.',
          hi: 'CSPDCL और कार्यकारी एजेंसी के मध्य स्टांप पेपर पर हस्ताक्षरित औपचारिक कानूनी समझौता।',
        },
        relevantFields: ['Agreement Date', 'Executing Entity', 'Target Commissioning Date'],
        sampleReference: 'Agreement Ref. CSPDCL/ULA-PKG-03/2026',
      },
    ],
    formFields: [
      {
        name: 'contractName',
        label: { en: 'Contract / Package Name', hi: 'अनुबंध / पैकेज का नाम' },
        meaning: { en: 'Descriptive title of the tender package as recognized by CSPDCL.', hi: 'CSPDCL द्वारा निर्धारित टेंडर पैकेज का आधिकारिक शीर्षक।' },
        whyRequired: { en: 'Identifies the contract across all screens, dropdowns, and reports.', hi: 'सभी स्क्रीनों, ड्रॉपडाउन और रिपोर्ट में अनुबंध की पहचान करने हेतु।' },
        whereToFind: { en: 'Title page of the Tender Document / Letter of Award.', hi: 'टेंडर दस्तावेज़ अथवा LOA पत्र के प्रथम पृष्ठ पर।' },
        howToFill: { en: 'Type clearly including package number and region.', hi: 'पैकेज नंबर और क्षेत्र सहित स्पष्ट नाम लिखें।' },
        sampleValue: 'ULA Rooftop Solar — Package 3 (Raipur)',
        required: true,
        commonMistakes: { en: 'Writing generic names like "Solar Project" without package number or circle.', hi: 'पैकेज संख्या या सर्किल के बिना केवल "सोलर प्रोजेक्ट" लिख देना।' },
      },
      {
        name: 'packageCode',
        label: { en: 'Package Code / Tender Ref', hi: 'पैकेज कोड / टेंडर संदर्भ' },
        meaning: { en: 'Unique short code identifying the tender package.', hi: 'टेंडर पैकेज की विशिष्ट पहचान संख्या (कोड)।' },
        whyRequired: { en: 'Used as foreign key linking lots, dispatches, and invoices.', hi: 'लॉट, डिस्पैच और बिलिंग को आपस में जोड़ने के लिए अनिवार्य।' },
        whereToFind: { en: 'Top header of the LOA and tender NIT document.', hi: 'LOA और टेंडर NIT दस्तावेज़ के शीर्ष पर।' },
        howToFill: { en: 'Enter alphanumeric code exactly as written in official CSPDCL letter.', hi: 'CSPDCL पत्र में लिखे अनुसार अंग्रेजी अक्षरों व अंकों में दर्ज करें।' },
        sampleValue: 'ULA-RPR-03',
        required: true,
        commonMistakes: { en: 'Typing internal codes instead of CSPDCL official package code.', hi: 'CSPDCL के आधिकारिक कोड के स्थान पर कंपनी का आंतरिक कोड डालना।' },
      },
      {
        name: 'contractValue',
        label: { en: 'Contract Value (₹ INR)', hi: 'कुल अनुबंध मूल्य (₹ INR)' },
        meaning: { en: 'Total financial order value of the awarded package including taxes.', hi: 'टैक्स सहित आवंटित पैकेज का कुल वित्तीय मूल्य।' },
        whyRequired: { en: 'Calculates the mandatory 10% PBG requirement and tracks contract revenue.', hi: 'अनिवार्य 10% PBG राशि की गणना और राजस्व निगरानी के लिए।' },
        whereToFind: { en: 'Financial award clause in the Letter of Award (LOA).', hi: 'स्वीकृति पत्र (LOA) के वित्तीय विवरण क्लॉज में।' },
        howToFill: { en: 'Enter numeric value in Indian Rupees without commas or symbols.', hi: 'बिना कॉमा या चिन्ह के केवल अंकों में राशि दर्ज करें।' },
        sampleValue: '125000000',
        required: true,
        commonMistakes: { en: 'Entering figures in Lakhs instead of full Rupee denomination.', hi: 'पूरी संख्या लिखने के स्थान पर केवल लाख या करोड़ में लिखना।' },
      },
      {
        name: 'kwp',
        label: { en: 'Total Capacity (kWp)', hi: 'कुल क्षमता (kWp)' },
        meaning: { en: 'Total solar power capacity awarded under this package in kilo-Watt peak.', hi: 'इस पैकेज के तहत आवंटित कुल सोलर क्षमता (kWp में)।' },
        whyRequired: { en: 'Verifies that total lot capacities do not exceed awarded capacity.', hi: 'यह सत्यापित करने हेतु कि सभी लॉट्स की कुल क्षमता स्वीकृत सीमा से अधिक न हो।' },
        whereToFind: { en: 'Scope of Work section in LOA.', hi: 'LOA के Scope of Work (कार्यक्षेत्र) सेक्शन में।' },
        howToFill: { en: 'Enter number representing cumulative kWp.', hi: 'कुल kWp क्षमता संख्या दर्ज करें।' },
        sampleValue: '850',
        required: true,
        commonMistakes: { en: 'Confusing kWp with MWp.', hi: 'kWp और MWp इकाइयों में भ्रम होना।' },
      },
      {
        name: 'loaDate',
        label: { en: 'LOA Date', hi: 'स्वीकृति पत्र (LOA) तिथि' },
        meaning: { en: 'Official date on which CSPDCL issued the Letter of Award.', hi: 'जिस दिन CSPDCL ने आधिकारिक LOA जारी किया।' },
        whyRequired: { en: 'Calculates PBG submission deadlines (typically within 21 to 30 days of LOA).', hi: 'PBG जमा करने की समय-सीमा (सामान्यतः 21 से 30 दिन) की गणना हेतु।' },
        whereToFind: { en: 'Top date stamped on LOA.', hi: 'LOA पत्र पर अंकित तारीख।' },
        howToFill: { en: 'Select date using date picker.', hi: 'कैलेंडर से सही तारीख चुनें।' },
        sampleValue: '2026-01-15',
        required: true,
        commonMistakes: { en: 'Entering contractor receipt date instead of letter issuance date.', hi: 'पत्र जारी होने की तिथि के स्थान पर पत्र मिलने की तिथि दर्ज करना।' },
      },
      {
        name: 'pbgAmount',
        label: { en: 'PBG Amount (₹)', hi: 'बैंक गारंटी राशि (₹)' },
        meaning: { en: 'Financial guarantee deposited with CSPDCL (typically 10% of contract value).', hi: 'CSPDCL के पास जमा बैंक गारंटी राशि (सामान्यतः अनुबंध मूल्य का 10%)।' },
        whyRequired: { en: 'Ensures compliance with CSPDCL tender security conditions.', hi: 'CSPDCL टेंडर नियमों के अनुपालन की पुष्टि के लिए।' },
        whereToFind: { en: 'PBG clause in LOA or Bank Guarantee document.', hi: 'LOA के PBG क्लॉज या बैंक द्वारा जारी गारंटी पत्र में।' },
        howToFill: { en: 'Automatically calculated as 10% of contract value; can be adjusted if tender specifies different %.', hi: 'सिस्टम अनुबंध मूल्य का 10% स्वतः भरता है; टेंडर अनुसार बदला भी जा सकता है।' },
        sampleValue: '12500000',
        required: true,
        commonMistakes: { en: 'Submitting PBG with short validity (must cover contract + 60 months CMC).', hi: 'कम समय की PBG बनवाना (यह अनुबंध अवधि + 60 माह CMC तक मान्य होनी चाहिए)।' },
      },
      {
        name: 'pbgValidTill',
        label: { en: 'PBG Valid Till Date', hi: 'PBG वैधता समाप्ति तिथि' },
        meaning: { en: 'Date until which the Bank Guarantee remains legally enforceable.', hi: 'वह तारीख जब तक बैंक गारंटी कानूनी रूप से वैध है।' },
        whyRequired: { en: 'Triggers automated alerts 60 and 30 days before expiry to initiate renewal.', hi: 'समय समाप्ति से 60 व 30 दिन पूर्व नवीनीकरण के लिए अलर्ट उत्पन्न करता है।' },
        whereToFind: { en: 'Validity clause in the official Bank Guarantee document.', hi: 'बैंक गारंटी दस्तावेज़ के वैधता क्लॉज में।' },
        howToFill: { en: 'Select exact expiry date from date picker.', hi: 'कैलेंडर से समाप्ति की सटीक तारीख चुनें।' },
        sampleValue: '2031-03-31',
        required: true,
        commonMistakes: { en: 'Omitting the mandatory 6-month claim period.', hi: 'अनिवार्य 6 माह की क्लेम अवधि को शामिल न करना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Creating a New Tender Contract Package from LOA',
        hi: 'स्वीकृति पत्र (LOA) से नया टेंडर अनुबंध पैकेज बनाना',
      },
      scenario: {
        en: 'RBP Energy Ltd receives LOA No. CSPDCL/Comm/ULA/LOA/2026/894 from CSPDCL for 850 kWp across Raipur district worth ₹12,50,00,000.',
        hi: 'RBP Energy Ltd को CSPDCL से 850 kWp क्षमता एवं ₹12.5 करोड़ का LOA No. CSPDCL/Comm/ULA/LOA/2026/894 प्राप्त हुआ।',
      },
      stepByStep: [
        { en: 'Click "+ Add New Contract" button on the top right.', hi: 'शीर्ष दाईं ओर स्थित "+ Add New Contract" बटन पर क्लिक करें।' },
        { en: 'Enter Contract Name: "ULA Rooftop Solar — Package 3 (Raipur)".', hi: 'अनुबंध नाम दर्ज करें: "ULA Rooftop Solar — Package 3 (Raipur)"।' },
        { en: 'Enter Package Code: "ULA-RPR-03".', hi: 'पैकेज कोड दर्ज करें: "ULA-RPR-03"।' },
        { en: 'Enter Contract Value: "125000000" and Total Capacity: "850".', hi: 'अनुबंध मूल्य "125000000" और कुल क्षमता "850" दर्ज करें।' },
        { en: 'Notice PBG Amount auto-populates as ₹1,25,00,000 (10%).', hi: 'देखें कि PBG राशि स्वतः ₹1,25,00,000 (10%) बन जाती है।' },
        { en: 'Upload LOA PDF, Signed Agreement PDF, and Bank Guarantee PDF.', hi: 'LOA, हस्ताक्षरित अनुबंध और बैंक गारंटी की पीडीएफ फाइलें अपलोड करें।' },
        { en: 'Click "Save Contract". The status displays "Compliant".', hi: '"Save Contract" पर क्लिक करें। स्थिति "Compliant" दिखाई देगी।' },
      ],
      explanation: {
        en: 'Creating this package establishes the legal container under which all subsequent lots, dispatches, and claims are tracked.',
        hi: 'यह पैकेज बनाना उस कानूनी ढाँचे की स्थापना करता है जिसके तहत आगे के सभी लॉट, डिस्पैच और बिलिंग ट्रैक किए जाते हैं।',
      },
      systemImpact: {
        en: 'Enables this package to be selected in the Lots module to start creating consumer groups.',
        hi: 'Lots मॉड्यूल में इस पैकेज को चुनने का विकल्प सक्रिय हो जाता है, जिससे उपभोक्ता समूह बनाए जा सकें।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Click Add Contract', hi: 'अनुबंध जोड़ें पर क्लिक करें' },
        instruction: {
          en: 'Click the "+ Add New Contract" button on the top right of the screen.',
          hi: 'स्क्रीन के शीर्ष दाईं ओर स्थित "+ Add New Contract" बटन पर क्लिक करें।',
        },
        buttonOrAction: { en: 'Click "+ Add New Contract"', hi: '"+ Add New Contract" पर क्लिक करें' },
      },
      {
        step: 2,
        title: { en: 'Enter Basic Particulars', hi: 'बुनियादी विवरण भरें' },
        instruction: {
          en: 'Fill Contract Name, Package Code, Executing Entity, Total Capacity (kWp), and Contract Value.',
          hi: 'पैकेज का नाम, कोड, निष्पादन एजेंसी, कुल क्षमता (kWp) और अनुबंध मूल्य दर्ज करें।',
        },
      },
      {
        step: 3,
        title: { en: 'Fill LOA and Guarantee Dates', hi: 'LOA और गारंटी तिथियां भरें' },
        instruction: {
          en: 'Enter LOA Date, Agreement Date, PBG Amount, PBG Bank, and PBG Expiry Date.',
          hi: 'LOA तिथि, अनुबंध तिथि, PBG राशि, बैंक का नाम और समाप्ति तिथि दर्ज करें।',
        },
      },
      {
        step: 4,
        title: { en: 'Upload Legal Documents', hi: 'दस्तावेज़ अपलोड करें' },
        instruction: {
          en: 'Attach verified scanned PDFs of the LOA, Agreement, PBG, and GTP approval letter.',
          hi: 'LOA, अनुबंध, PBG और GTP स्वीकृति पत्र की सत्यापित पीडीएफ संलग्न करें।',
        },
      },
      {
        step: 5,
        title: { en: 'Save and Confirm', hi: 'सुरक्षित करें और पुष्टि करें' },
        instruction: {
          en: 'Click Save Contract. Check the table to ensure overall status shows "Compliant".',
          hi: 'Save Contract पर क्लिक करें और सुनिश्चित करें कि स्थिति "Compliant" दिख रही है।',
        },
      },
    ],
    postSubmissionFlow: [
      { en: 'Contract package is saved locally and synced to Supabase database.', hi: 'अनुबंध पैकेज सुरक्षित होकर सुपाबेस (Supabase) डेटाबेस में सिंक हो जाता है।' },
      { en: 'System verifies PBG validity dates and flags any overdue milestones.', hi: 'सिस्टम PBG वैधता की जाँच करता है और किसी भी लंबित माइलस्टोन को चिह्नित करता है।' },
      { en: 'Package becomes available in the Lot Register dropdown for allotment creation.', hi: 'लॉट रजिस्टर के ड्रॉपडाउन में यह पैकेज आवंटन हेतु उपलब्ध हो जाता है।' },
    ],
    nextModule: {
      name: 'Lots & Beneficiaries',
      path: '/lots',
      reason: {
        en: 'To create lots and import consumer beneficiary records under this newly registered package.',
        hi: 'इस पंजीकृत पैकेज के तहत लॉट बनाने और उपभोक्ता हितग्राही सूची आयात करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Entering incorrect or mismatched Package Code.', hi: 'गलत या भिन्न पैकेज कोड दर्ज करना।' },
        impact: { en: 'CSPDCL billing dockets reject invoices when package code does not match official tender records.', hi: 'CSPDCL रिकॉर्ड से मिलान न होने पर बिलिंग डॉकेट और इनवॉइस अस्वीकृत हो जाते हैं।' },
        solution: { en: 'Cross-check the code with the header on the official CSPDCL LOA before saving.', hi: 'सेव करने से पहले CSPDCL LOA के शीर्ष पर लिखे कोड से मिलान अवश्य करें।' },
      },
    ],
    proTips: [
      { en: 'Always upload the bank confirmation SFMS message alongside the physical PBG paper to prevent audit queries.', hi: 'ऑडिट आपत्तियों से बचने के लिए बैंक गारंटी के साथ बैंक का SFMS कन्फर्मेशन संदेश भी अपलोड करें।' },
    ],
  },

  // 3. Lots & Beneficiaries
  {
    id: 'lots',
    stepNumber: 3,
    title: {
      en: 'Lots & Beneficiaries Management',
      hi: 'लॉट एवं हितग्राही (Beneficiaries) प्रबंधन',
    },
    shortLabel: {
      en: 'Lots & Beneficiaries',
      hi: 'लॉट एवं हितग्राही',
    },
    group: 'Project Setup',
    path: '/lots',
    iconName: 'BriefcaseBusiness',
    badge: {
      en: 'Stage 2 · Lot Allotment & 30-Day Clock',
      hi: 'चरण 2 · लॉट आवंटन एवं 30-दिवसीय क्लॉक',
    },
    purpose: {
      en: 'Creates discrete execution lots corresponding to CSPDCL allotment letters. Each lot triggers an independent 30-day legal countdown clock: feasibility survey due by Day 5, complete commissioning due by Day 30.',
      hi: 'CSPDCL आवंटन पत्रों के अनुसार अलग-अलग लॉट बनाता है। प्रत्येक लॉट 30-दिवसीय स्वतंत्र कानूनी समय-सीमा शुरू करता है: 5वें दिन तक सर्वे और 30वें दिन तक पूर्ण कमीशनिंग अनिवार्य है।',
    },
    whenToOpen: {
      en: 'As soon as CSPDCL issues a Lot Allotment Letter with an attached beneficiary Excel list (Consumer numbers, Sanction Load, Address).',
      hi: 'जैसे ही CSPDCL से लॉट आवंटन पत्र और उपभोक्ताओं की एक्सेल सूची (उपभोक्ता संख्या, लोड, पता) प्राप्त हो।',
    },
    whoFillsIt: {
      en: 'Project Coordinator or Lot Manager.',
      hi: 'प्रोजेक्ट कोऑर्डिनेटर अथवा लॉट मैनेजर।',
    },
    dataSourceSummary: {
      en: 'Official CSPDCL Lot Allotment Letter and attached official Excel list of approved rooftop consumers.',
      hi: 'CSPDCL का आधिकारिक लॉट आवंटन पत्र और स्वीकृत रूफटॉप उपभोक्ताओं की संलग्न एक्सेल सूची।',
    },
    howToFillSummary: {
      en: 'Click "Register new lot", select Package, enter Lot No, Allotment Letter No, and Allotment Date (D0). Then open the lot, import the beneficiary Excel file, and click "Lock list".',
      hi: '"Register new lot" पर क्लिक करें, पैकेज चुनें, लॉट नंबर, आवंटन पत्र संख्या व आवंटन तिथि (D0) भरें। फिर लॉट खोलकर एक्सेल सूची आयात करें और "Lock list" पर क्लिक करें।',
    },
    exampleSummary: {
      en: 'Creating "LOT-0001" under Raipur package for 50 consumer rooftop sites totaling 150 kW, allotment date 01-Feb-2026, due date 03-Mar-2026.',
      hi: 'रायपुर पैकेज के तहत 50 उपभोक्ताओं (कुल 150 kW) का "LOT-0001" बनाना, आवंटन तिथि 01-फरवरी-2026 एवं अंतिम तिथि 03-मार्च-2026।',
    },
    documentSourceSummary: {
      en: 'CSPDCL Official Lot Allotment Letter with inward memo number and Discom-verified consumer beneficiary spreadsheet.',
      hi: 'CSPDCL का आधिकारिक आवंटन पत्र (मेमो नंबर सहित) और विद्युत वितरण कंपनी द्वारा सत्यापित उपभोक्ता एक्सेल सूची।',
    },
    dependency: {
      en: 'Requires an existing Contract Package in Contract & Compliance (/contract-compliance).',
      hi: 'Contract & Compliance (/contract-compliance) में पहले से अनुबंध पैकेज दर्ज होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'The lot clock starts running. The beneficiary list is locked to prevent tampering, and survey tasks become ready for assignment.',
      hi: 'लॉट की 30-दिवसीय समय-सीमा शुरू हो जाती है। छेड़छाड़ रोकने हेतु सूची लॉक हो जाती है, और सर्वे कार्य आवंटन हेतु तैयार हो जाता है।',
    },
    nextAction: {
      en: 'Navigate to Work Orders (/work-orders) to assign the lot to an Installation Partner (IP) for survey and installation.',
      hi: 'सर्वे एवं स्थापना कार्य हेतु इंस्टॉलेशन पार्टनर (IP) को वर्क ऑर्डर देने के लिए Work Orders (/work-orders) पर जाएं।',
    },
    formModalName: {
      en: 'Register New Lot / Edit Lot Details',
      hi: 'नया लॉट पंजीकृत करें / लॉट विवरण संपादित करें',
    },
    keyActionButtons: [
      {
        label: 'Register new lot',
        action: { en: 'Opens modal to create a new lot and initiate its 30-day countdown clock.', hi: 'नया लॉट बनाने और 30 दिवसीय समय-सीमा शुरू करने का फॉर्म खोलता है।' },
        location: { en: 'Top-right action bar', hi: 'शीर्ष-दायां एक्शन बार' },
      },
      {
        label: 'Import CSV / Add Beneficiary',
        action: { en: 'Uploads official CSPDCL consumer spreadsheet into the lot.', hi: 'लॉट में CSPDCL की आधिकारिक उपभोक्ता एक्सेल/सीएसवी फाइल अपलोड करता है।' },
        location: { en: 'Lot details view toolbar', hi: 'लॉट विवरण टूलबार' },
      },
      {
        label: 'Lock list',
        action: { en: 'Freezes beneficiary records to prevent accidental modifications during execution.', hi: 'कार्य के दौरान गलती से बदलाव रोकने के लिए उपभोक्ता सूची को लॉक करता है।' },
        location: { en: 'Lot details header', hi: 'लॉट विवरण हेडर' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'CSPDCL Lot Allotment Letter', hi: 'CSPDCL लॉट आवंटन आदेश (Allotment Letter)' },
        badge: 'Official Allotment Memo',
        description: {
          en: 'Letter issued by CSPDCL Superintending Engineer allotting specific sites to the agency.',
          hi: 'CSPDCL अधीक्षण अभियंता द्वारा जारी पत्र जिसके द्वारा एजेंसी को विशिष्ट साइटें आवंटित की जाती हैं।',
        },
        relevantFields: ['Lot No', 'Allotment Letter No', 'Allotment Date (D0)', 'District', 'Circle', 'Division'],
        sampleReference: 'SE/O&M/CSPDCL/RPR/Allot/2026/102 dated 01-Feb-2026',
      },
      {
        docName: { en: 'Beneficiary Excel Spreadsheet', hi: 'हितग्राही एक्सेल सूची (Consumer Spreadsheet)' },
        badge: 'Discom Consumer Data',
        description: {
          en: 'Spreadsheet provided by Discom containing Consumer BP No, Name, Mobile, Sanction Load, Phase, Substation, and DTR.',
          hi: 'डिस्कॉम द्वारा दी गई एक्सेल फाइल जिसमें उपभोक्ता बीपी नंबर, नाम, मोबाइल, स्वीकृत लोड, फेज और सबस्टेशन दर्ज होता है।',
        },
        relevantFields: ['Consumer No', 'Beneficiary Name', 'Mobile', 'Capacity kW', 'Sanction Load', 'Phase', 'Sub-division', 'DTR'],
        sampleReference: 'Allotment_List_Raipur_Lot01.xlsx',
      },
    ],
    formFields: [
      {
        name: 'lotNo',
        label: { en: 'Lot Number', hi: 'लॉट संख्या (Lot Number)' },
        meaning: { en: 'Official identifier assigned to this batch of sites.', hi: 'साइटों के इस समूह को दी गई आधिकारिक पहचान संख्या।' },
        whyRequired: { en: 'Tracks the 30-day delivery clock and links survey, dispatch, and JCRs.', hi: '30-दिवसीय समय-सीमा की निगरानी और सर्वे, डिस्पैच व JCR को जोड़ने हेतु।' },
        whereToFind: { en: 'Subject line of CSPDCL Allotment Letter.', hi: 'CSPDCL आवंटन पत्र के विषय (Subject) में।' },
        howToFill: { en: 'Enter format matching CSPDCL memo (e.g. LOT-0001 or LOT-01-DURG).', hi: 'CSPDCL पत्र अनुसार फॉर्मेट में लिखें (जैसे LOT-0001 या LOT-01-DURG)।' },
        sampleValue: 'LOT-0001',
        required: true,
        commonMistakes: { en: 'Creating arbitrary names that do not match CSPDCL records.', hi: 'मनमाने नाम रखना जो CSPDCL रिकॉर्ड से मेल न खाते हों।' },
      },
      {
        name: 'contractId',
        label: { en: 'Parent Contract Package', hi: 'मुख्य अनुबंध पैकेज' },
        meaning: { en: 'The overarching tender contract to which this lot belongs.', hi: 'वह टेंडर अनुबंध जिसके तहत यह लॉट आता है।' },
        whyRequired: { en: 'Connects lot capacity and financial rates to the correct LOA rate card.', hi: 'लॉट की क्षमता और दरों को सही LOA रेट कार्ड से जोड़ने हेतु।' },
        whereToFind: { en: 'Reference line in the allotment letter citing the tender LOA.', hi: 'आवंटन पत्र में उल्लिखित टेंडर LOA संदर्भ से।' },
        howToFill: { en: 'Select the contract package from the dropdown list.', hi: 'ड्रॉपडाउन सूची से संबंधित अनुबंध पैकेज चुनें।' },
        sampleValue: 'ULA Rooftop Solar — Package 3 (Raipur)',
        required: true,
        commonMistakes: { en: 'Selecting wrong circle package when multiple contracts exist.', hi: 'एक से अधिक अनुबंध होने पर गलत सर्किल का पैकेज चुनना।' },
      },
      {
        name: 'allotmentDate',
        label: { en: 'Allotment Date (D0)', hi: 'आवंटन तिथि (Day 0)' },
        meaning: { en: 'The official Day-Zero (D0) date from which the 30-day countdown begins.', hi: 'आधिकारिक दिन-शून्य (D0) जिससे 30 दिनों की कानूनी उलटी गिनती शुरू होती है।' },
        whyRequired: { en: 'The single most critical date in the software: sets D5 feasibility deadline and D30 commissioning cutoff.', hi: 'सॉफ्टवेयर की सबसे महत्वपूर्ण तिथि: D5 सर्वे और D30 कमीशनिंग अंतिम तिथि तय करती है।' },
        whereToFind: { en: 'Date stamped on the CSPDCL allotment letter.', hi: 'CSPDCL आवंटन आदेश पर अंकित तारीख।' },
        howToFill: { en: 'Select the exact date from the calendar.', hi: 'कैलेंडर से सही तारीख चुनें।' },
        sampleValue: '2026-02-01',
        required: true,
        commonMistakes: { en: 'Entering date of file upload instead of the allotment letter date, causing inaccurate LD calculations.', hi: 'पत्र की तारीख के स्थान पर फाइल अपलोड करने का दिन डालना, जिससे गलत पेनल्टी बनती है।' },
      },
      {
        name: 'allotmentLetterNo',
        label: { en: 'Allotment Letter Memo Number', hi: 'आवंटन पत्र मेमो क्रमांक' },
        meaning: { en: 'Official dispatch number of CSPDCL allotment order.', hi: 'CSPDCL आवंटन आदेश का आधिकारिक जावक/मेमो नंबर।' },
        whyRequired: { en: 'Mandatory reference required in the final CSPDCL billing docket.', hi: 'अंतिम बिलिंग डॉकेट में प्रस्तुत करने हेतु अनिवार्य कानूनी संदर्भ।' },
        whereToFind: { en: 'Top-left or top-right memo reference on the letter.', hi: 'पत्र के शीर्ष पर लिखा मेमो/जावक क्रमांक।' },
        howToFill: { en: 'Type the exact string including slashes and dashes.', hi: 'स्लैश और डैश सहित पूरा मेमो नंबर दर्ज करें।' },
        sampleValue: 'CSPDCL/CE/RE/2026/Memo-412',
        required: true,
        commonMistakes: { en: 'Writing incomplete memo numbers.', hi: 'अधूरा मेमो नंबर लिखना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Registering LOT-0001 with 50 Rooftop Beneficiaries',
        hi: '50 रूफटॉप हितग्राहियों के साथ LOT-0001 का पंजीकरण',
      },
      scenario: {
        en: 'CSPDCL issues Memo 412 dated 01-Feb-2026 allotting 50 domestic consumers in Durg circle (total 150 kW). The clock gives D5 (06-Feb) for survey and D30 (03-Mar) for commissioning.',
        hi: 'CSPDCL द्वारा 01-फरवरी-2026 को मेमो 412 के तहत दुर्ग सर्किल में 50 घरेलू उपभोक्ताओं (150 kW) का आवंटन किया गया। D5 सर्वे (06-फरवरी) और D30 कमीशनिंग (03-मार्च) तय है।',
      },
      stepByStep: [
        { en: 'Click "Register new lot" on the Lots page.', hi: 'Lots पेज पर "Register new lot" पर क्लिक करें।' },
        { en: 'Enter Lot No "LOT-0001", select Package "ULA-DURG-01", enter Allotment Date "2026-02-01".', hi: 'लॉट नंबर "LOT-0001", पैकेज "ULA-DURG-01" और आवंटन तिथि "2026-02-01" भरें।' },
        { en: 'Attach scanned copy of Memo 412 and click "Save lot".', hi: 'मेमो 412 की स्कैन कॉपी संलग्न करें और "Save lot" पर क्लिक करें।' },
        { en: 'Click into the newly created lot to open Lot Details.', hi: 'लॉट विवरण खोलने के लिए नए बने लॉट पर क्लिक करें।' },
        { en: 'Click "Import CSV" and upload the official 50-row consumer sheet.', hi: '"Import CSV" पर क्लिक करें और 50 उपभोक्ताओं की एक्सेल फाइल अपलोड करें।' },
        { en: 'Verify consumer numbers and sanction loads, then click "Lock beneficiary list".', hi: 'उपभोक्ता नंबर व स्वीकृत लोड जांचें, फिर "Lock beneficiary list" पर क्लिक करें।' },
      ],
      explanation: {
        en: 'Locking the list ensures consumer details are frozen and protects the project from accidental tampering during execution.',
        hi: 'सूची को लॉक करने से उपभोक्ता विवरण सुरक्षित हो जाते हैं और कार्य के दौरान अनचाहे बदलावों से बचाव होता है।',
      },
      systemImpact: {
        en: 'The lot now reflects 50 active sites. The survey module immediately populates these 50 sites as pending survey.',
        hi: 'लॉट में अब 50 सक्रिय साइट्स दिखाई देंगी। Survey मॉड्यूल में ये 50 साइट्स सर्वे हेतु तुरंत दिखने लगेंगी।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Click Register New Lot', hi: 'Register New Lot पर क्लिक करें' },
        instruction: {
          en: 'Click the primary "+ Register new lot" button on the Lots & Beneficiaries page.',
          hi: 'Lots & Beneficiaries पेज पर स्थित "+ Register new lot" बटन दबाएं।',
        },
        buttonOrAction: { en: 'Click "+ Register new lot"', hi: '"+ Register new lot" पर क्लिक करें' },
      },
      {
        step: 2,
        title: { en: 'Fill Lot Details & D0 Date', hi: 'लॉट विवरण व D0 तिथि भरें' },
        instruction: {
          en: 'Enter Lot No, select Package, enter Allotment Letter No, and select Allotment Date (D0).',
          hi: 'लॉट नंबर, पैकेज, आवंटन पत्र संख्या और आवंटन तिथि (D0) दर्ज करें।',
        },
      },
      {
        step: 3,
        title: { en: 'Import Beneficiary Spreadsheet', hi: 'हितग्राही एक्सेल फाइल आयात करें' },
        instruction: {
          en: 'Open the lot, click "Import CSV", select the Discom spreadsheet, and verify row count.',
          hi: 'लॉट खोलें, "Import CSV" पर क्लिक करें, डिस्कॉम एक्सेल फाइल चुनें और पंक्तियों की संख्या जांचें।',
        },
      },
      {
        step: 4,
        title: { en: 'Lock Beneficiary List', hi: 'हितग्राही सूची लॉक करें' },
        instruction: {
          en: 'Click "Lock beneficiary list" to secure records against modification.',
          hi: 'रिकॉर्ड्स को सुरक्षित करने के लिए "Lock beneficiary list" पर क्लिक करें।',
        },
      },
    ],
    postSubmissionFlow: [
      { en: 'Lot summary calculates total kW capacity and establishes Day 5 and Day 30 milestones.', hi: 'लॉट सारांश कुल kW क्षमता की गणना करता है और Day 5 व Day 30 माइलस्टोन सेट करता है।' },
      { en: 'Beneficiaries automatically populate in the Survey module as "Pending Survey".', hi: 'हितग्राही Survey मॉड्यूल में "Pending Survey" स्थिति के साथ स्वतः दिखने लगते हैं।' },
    ],
    nextModule: {
      name: 'Work Orders',
      path: '/work-orders',
      reason: {
        en: 'To assign this lot to an Installation Partner (IP) and issue their formal work order.',
        hi: 'इस लॉट को इंस्टॉलेशन पार्टनर (IP) को सौंपने और वर्क ऑर्डर जारी करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Forgetting to lock the beneficiary list after import.', hi: 'आयात करने के बाद हितग्राही सूची को लॉक करना भूल जाना।' },
        impact: { en: 'Users might inadvertently edit consumer numbers or sanction loads, mismatching CSPDCL portal data.', hi: 'गलती से उपभोक्ता नंबर या स्वीकृत लोड बदल सकता है, जिससे पोर्टल पर डेटा मेल नहीं खाएगा।' },
        solution: { en: 'Immediately click "Lock list" once the imported row count matches the allotment letter.', hi: 'आवंटन पत्र से संख्या का मिलान होते ही तुरंत "Lock list" पर क्लिक करें।' },
      },
    ],
    proTips: [
      { en: 'Always verify Consumer BP numbers are unique; duplicate consumer numbers will cause errors during portal submission.', hi: 'हमेशा सुनिश्चित करें कि उपभोक्ता बीपी नंबर अद्वितीय हों; डुप्लिकेट नंबर से पोर्टल सबमिशन में रुकावट आती है।' },
    ],
  },

  // 4. Work Orders
  {
    id: 'work-orders',
    stepNumber: 4,
    title: {
      en: 'Work Orders & Partner Allocation',
      hi: 'वर्क ऑर्डर एवं पार्टनर आवंटन',
    },
    shortLabel: {
      en: 'Work Orders',
      hi: 'वर्क ऑर्डर',
    },
    group: 'Project Setup',
    path: '/work-orders',
    iconName: 'ClipboardList',
    badge: {
      en: 'Stage 3 · Contracting Installation Partners',
      hi: 'चरण 3 · पार्टनर्स को कार्य सौंपना',
    },
    purpose: {
      en: 'Issues legally binding Work Orders (WOs) to empaneled Installation Partners (IPs) for carrying out site surveys, civil work, structure mounting, and electrical installation per lot.',
      hi: 'प्रत्येक लॉट के लिए सर्वे, सिविल कार्य, स्ट्रक्चर माउंटिंग और इलेक्ट्रिकल स्थापना हेतु पंजीकृत इंस्टॉलेशन पार्टनर्स (IPs) को आधिकारिक वर्क ऑर्डर जारी करता है।',
    },
    whenToOpen: {
      en: 'Immediately after creating a new lot, within 24 hours of receiving the CSPDCL allotment letter.',
      hi: 'नया लॉट बनाने के तुरंत बाद, CSPDCL आवंटन पत्र प्राप्त होने के 24 घंटे के भीतर।',
    },
    whoFillsIt: {
      en: 'Project Head or Project Coordinator.',
      hi: 'प्रोजेक्ट हेड अथवा प्रोजेक्ट कोऑर्डिनेटर।',
    },
    dataSourceSummary: {
      en: 'Lot Register details, empaneled IP Master in Settings, and agreed vendor installation rate card per kW.',
      hi: 'लॉट रजिस्टर विवरण, सेटिंग्स में पंजीकृत IP मास्टर और प्रति kW तय की गई वेंडर दरें।',
    },
    howToFillSummary: {
      en: 'Click "Issue Work Order", select the target Lot, choose an active Installation Partner (IP), define the scope of work (Survey + Install), set rate per kW, and submit.',
      hi: '"Issue Work Order" पर क्लिक करें, संबंधित लॉट चुनें, सक्रिय पार्टनर (IP) चुनें, कार्यक्षेत्र (सर्वे + इंस्टॉलेशन) व दर तय करें, और सबमिट करें।',
    },
    exampleSummary: {
      en: 'Issuing WO-0001 to "Ankity Solar Solutions" for Lot 1 (50 sites, 150 kW) at ₹4,500 per kW with mandatory 24-hour acceptance SLA.',
      hi: '"Ankity Solar Solutions" को लॉट 1 (50 साइट्स, 150 kW) के लिए ₹4,500 प्रति kW की दर से WO-0001 जारी करना।',
    },
    documentSourceSummary: {
      en: 'Installation Partner Master Agreement, Company Rate Card, and CSPDCL Lot Allotment memo.',
      hi: 'इंस्टॉलेशन पार्टनर मुख्य अनुबंध, कंपनी की तय दरें, और CSPDCL लॉट आवंटन आदेश।',
    },
    dependency: {
      en: 'Requires a registered Lot in Lots & Beneficiaries (/lots) and at least one active IP in Settings (/settings).',
      hi: 'लॉट रजिस्टर में लॉट और सेटिंग्स (/settings) में कम से कम एक सक्रिय पार्टनर का होना आवश्यक है।',
    },
    expectedResult: {
      en: 'Work order is generated. Sites become visible on the IP mobile application for surveyor assignment.',
      hi: 'वर्क ऑर्डर तैयार हो जाता है। सर्वेक्षक आवंटन हेतु साइट्स पार्टनर के मोबाइल ऐप पर दिखने लगती हैं।',
    },
    nextAction: {
      en: 'Direct field surveyor to open Survey (/survey) and begin physical rooftop feasibility checks.',
      hi: 'फील्ड सर्वेक्षक को Survey (/survey) खोलकर भौतिक संभाव्यता सर्वे शुरू करने का निर्देश दें।',
    },
    keyActionButtons: [
      {
        label: 'Issue Work Order',
        action: { en: 'Opens modal to create a new partner work order for an allotted lot.', hi: 'आवंटित लॉट के लिए नया पार्टनर वर्क ऑर्डर बनाने का फॉर्म खोलता है।' },
        location: { en: 'Top-right toolbar', hi: 'शीर्ष-दायां टूलबार' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'IP Master Subcontract Agreement', hi: 'इंस्टॉलेशन पार्टनर मुख्य अनुबंध (IP Agreement)' },
        badge: 'Vendor Agreement',
        description: {
          en: 'Bilateral contract with the installation vendor detailing workmanship guarantees, safety guidelines, and payment tranches.',
          hi: 'वेंडर के साथ द्विपक्षीय समझौता जिसमें कार्य गुणवत्ता, सुरक्षा नियम और भुगतान की शर्तें दर्ज होती हैं।',
        },
        relevantFields: ['IP Name', 'Installation Rate / kW', 'Payment Terms', 'SLA Timeline'],
        sampleReference: 'AGR-IP-2026-08',
      },
    ],
    formFields: [
      {
        name: 'ipId',
        label: { en: 'Installation Partner (IP)', hi: 'इंस्टॉलेशन पार्टनर (IP)' },
        meaning: { en: 'The contracting agency responsible for executing physical work at the consumer sites.', hi: 'उपभोक्ता साइट पर वास्तविक कार्य करने के लिए जिम्मेदार अनुबंधित एजेंसी।' },
        whyRequired: { en: 'Binds the sites to the vendor for survey, installation, and invoicing.', hi: 'सर्वे, स्थापना और बिल भुगतान हेतु साइट्स को संबंधित वेंडर से संबद्ध करने के लिए।' },
        whereToFind: { en: 'List of empaneled vendors in Settings -> Installation Partners.', hi: 'Settings -> Installation Partners में स्वीकृत वेंडरों की सूची से।' },
        howToFill: { en: 'Select verified partner from dropdown.', hi: 'ड्रॉपडाउन से सत्यापित पार्टनर चुनें।' },
        sampleValue: 'Ankity Solar Solutions (IP-001)',
        required: true,
        commonMistakes: { en: 'Assigning an inactive or unverified vendor.', hi: 'निष्क्रिय या असत्यापित वेंडर का चयन करना।' },
      },
      {
        name: 'ratePerKw',
        label: { en: 'Agreed Rate per kW (₹)', hi: 'प्रति kW तय दर (₹)' },
        meaning: { en: 'Fixed commercial price paid to the IP per completed kilo-Watt.', hi: 'प्रति किलो-वाट कार्य पूर्ण होने पर पार्टनर को दी जाने वाली निर्धारित राशि।' },
        whyRequired: { en: 'Automatically calculates IP bills and retention deductions in the IP Payment module.', hi: 'IP Payment मॉड्यूल में वेंडर बिल और सुरक्षा राशि (Retention) की स्वतः गणना हेतु।' },
        whereToFind: { en: 'Approved commercial rate card in Settings or vendor contract.', hi: 'सेटिंग्स में स्वीकृत दर सूची या वेंडर अनुबंध से।' },
        howToFill: { en: 'Enter numeric value (e.g. 4500).', hi: 'अंकों में दर दर्ज करें (जैसे 4500)।' },
        sampleValue: '4500',
        required: true,
        commonMistakes: { en: 'Including GST in base rate.', hi: 'मूल दर में जीएसटी शामिल कर देना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Allocating Lot 1 to Ankity Solar Solutions',
        hi: 'लॉट 1 का कार्य Ankity Solar Solutions को सौंपना',
      },
      scenario: {
        en: 'Project Coordinator allocates 50 sites of Lot 1 to Ankity Solar Solutions at ₹4,500/kW. The vendor has 24 hours to accept the work order.',
        hi: 'प्रोजेक्ट कोऑर्डिनेटर ने लॉट 1 की 50 साइटें Ankity Solar Solutions को ₹4,500/kW पर आवंटित कीं। वेंडर को 24 घंटे में स्वीकार करना होगा।',
      },
      stepByStep: [
        { en: 'Click "Issue Work Order" on the Work Orders page.', hi: 'Work Orders पेज पर "Issue Work Order" पर क्लिक करें।' },
        { en: 'Select Lot: "LOT-0001 (50 sites)".', hi: 'लॉट चुनें: "LOT-0001 (50 sites)"।' },
        { en: 'Select Partner: "Ankity Solar Solutions".', hi: 'पार्टनर चुनें: "Ankity Solar Solutions"।' },
        { en: 'Enter Agreed Rate: "4500" and Scope: "Full Turnkey (Survey, MMS, Electrical)".', hi: 'तय दर "4500" और कार्यक्षेत्र "Full Turnkey (Survey, MMS, Electrical)" भरें।' },
        { en: 'Click "Issue Work Order". Status displays "Issued — Awaiting Acceptance".', hi: '"Issue Work Order" दबाएं। स्थिति "Issued — Awaiting Acceptance" दिखेगी।' },
      ],
      explanation: {
        en: 'Once accepted by the IP, survey tasks become active on their technicians mobile devices.',
        hi: 'पार्टनर द्वारा स्वीकार करने पर उनके तकनीशियन के मोबाइल ऐप पर सर्वे कार्य सक्रिय हो जाता है।',
      },
      systemImpact: {
        en: 'Establishes the liability for completing site feasibility reports within the Day 5 deadline.',
        hi: 'दिन 5 (Day 5) की समय-सीमा के भीतर संभाव्यता रिपोर्ट पूरी करने की जिम्मेदारी तय होती है।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Open Work Orders Screen', hi: 'Work Orders स्क्रीन खोलें' },
        instruction: { en: 'Click Work Orders from the sidebar.', hi: 'साइडबार से Work Orders पर क्लिक करें।' },
      },
      {
        step: 2,
        title: { en: 'Click Issue Work Order', hi: 'Issue Work Order पर क्लिक करें' },
        instruction: { en: 'Click the primary "+ Issue Work Order" button.', hi: 'शीर्ष पर स्थित "+ Issue Work Order" बटन दबाएं।' },
      },
      {
        step: 3,
        title: { en: 'Select Lot and Vendor', hi: 'लॉट और वेंडर चुनें' },
        instruction: { en: 'Pick the allotted lot and assign the appropriate installation partner.', hi: 'आवंटित लॉट चुनें और उपयुक्त इंस्टॉलेशन पार्टनर का चयन करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Work order record is created with a 24-hour countdown clock for IP acceptance.', hi: 'पार्टनर द्वारा स्वीकृति हेतु 24 घंटे की समय-सीमा के साथ वर्क ऑर्डर बनता है।' },
    ],
    nextModule: {
      name: 'Survey',
      path: '/survey',
      reason: {
        en: 'To dispatch field surveyors and record rooftop shadow analysis, GPS coordinates, and photos.',
        hi: 'फील्ड सर्वेक्षकों को भेजकर रूफटॉप शैडो एनालिसिस, जीपीएस और तस्वीरें दर्ज करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Issuing work orders with unspecified rates or missing scope of work.', hi: 'दर तय किए बिना या अधूरा कार्यक्षेत्र लिखकर वर्क ऑर्डर जारी करना।' },
        impact: { en: 'Leads to billing disputes during final IP payment clearance.', hi: 'अंतिम वेंडर बिल भुगतान के समय विवाद उत्पन्न होता है।' },
        solution: { en: 'Always confirm the per-kW rate and scope (civil, electrical, liaison) in the work order before issuing.', hi: 'जारी करने से पहले प्रति kW दर और कार्यक्षेत्र की पुष्टि अवश्य करें।' },
      },
    ],
    proTips: [
      { en: 'If an IP does not accept within 24 hours, reassign the lot immediately to avoid breaching the D5 survey deadline.', hi: 'यदि पार्टनर 24 घंटे में स्वीकार न करे, तो D5 सर्वे समय-सीमा बचाने हेतु लॉट तुरंत दूसरे पार्टनर को सौंपें।' },
    ],
  },

  // 5. Survey
  {
    id: 'survey',
    stepNumber: 5,
    title: {
      en: 'Rooftop Survey & Site Feasibility',
      hi: 'रूफटॉप सर्वे एवं साइट संभाव्यता (Feasibility)',
    },
    shortLabel: {
      en: 'Survey',
      hi: 'सर्वे',
    },
    group: 'Execution',
    path: '/survey',
    iconName: 'ClipboardCheck',
    badge: {
      en: 'Stage 4 · Day 5 Feasibility Milestone',
      hi: 'चरण 4 · 5वें दिन की संभाव्यता समय-सीमा',
    },
    purpose: {
      en: 'Records comprehensive technical site feasibility at each consumer residence, including shadow-free rooftop area, roof type (RCC/Tin/Tile), GPS coordinates, existing Discom meter photo, and consumer consent.',
      hi: 'प्रत्येक उपभोक्ता के घर की पूर्ण तकनीकी संभाव्यता दर्ज करता है, जिसमें छाया-मुक्त छत क्षेत्रफल, छत का प्रकार (RCC/टिन), GPS निर्देशांक, डिस्कॉम मीटर की तस्वीर और उपभोक्ता सहमति शामिल है।',
    },
    whenToOpen: {
      en: 'Within 5 days of lot allotment (between Day 0 and Day 5) as mandated by CSPDCL tender terms.',
      hi: 'लॉट आवंटन के 5 दिनों के भीतर (Day 0 से Day 5 के मध्य), जैसा कि टेंडर नियमों में अनिवार्य है।',
    },
    whoFillsIt: {
      en: 'IP Field Surveyor or Company Field Engineer.',
      hi: 'पार्टनर का फील्ड सर्वेक्षक अथवा कंपनी का फील्ड इंजीनियर।',
    },
    dataSourceSummary: {
      en: 'Physical on-site measurements at consumer residence, mobile GPS receiver, and consumer electricity bill.',
      hi: 'उपभोक्ता की छत पर वास्तविक नापजोख, मोबाइल जीपीएस और उपभोक्ता का बिजली बिल।',
    },
    howToFillSummary: {
      en: 'Open the assigned beneficiary, record shadow-free area (sq ft), roof type, GPS Lat/Long, verify Sanction Load, upload site photos, and mark status as "Feasible".',
      hi: 'संबंधित हितग्राही को खोलें, छाया-मुक्त क्षेत्रफल (वर्ग फीट), छत का प्रकार, GPS निर्देशांक, लोड सत्यापन दर्ज करें, तस्वीरें अपलोड करें और स्थिति "Feasible" चुनें।',
    },
    exampleSummary: {
      en: 'Surveying Consumer PM-2582152: RCC roof, 320 sq ft shadow-free area, 2 kW sanction load, single phase, GPS 21.2514 N, 81.6296 E, status Feasible.',
      hi: 'उपभोक्ता PM-2582152 का सर्वे: RCC छत, 320 वर्ग फीट छाया-मुक्त जगह, 2 kW लोड, सिंगल फेज, GPS 21.2514 N, 81.6296 E, स्थिति Feasible।',
    },
    documentSourceSummary: {
      en: 'Consumer Physical Electricity Bill, Site Survey Sheet with consumer signature, and Geotagged smartphone photographs.',
      hi: 'उपभोक्ता का बिजली बिल, उपभोक्ता के हस्ताक्षर युक्त सर्वे फॉर्म, और जियोटैग्ड तस्वीरें।',
    },
    dependency: {
      en: 'Requires an allotted lot with imported beneficiaries and an accepted Work Order.',
      hi: 'उपभोक्ताओं सहित लॉट और स्वीकृत वर्क ऑर्डर का होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'Site is marked "Feasible". Feasibility report is compiled to satisfy the Day 5 CSPDCL tender milestone.',
      hi: 'साइट को "Feasible" (योग्य) चिह्नित किया जाता है। टेंडर के 5वें दिन का माइलस्टोन पूरा करने हेतु रिपोर्ट तैयार होती है।',
    },
    nextAction: {
      en: 'Proceed to Design & Simulation (/design) to generate solar plant layout, string design, and SLD.',
      hi: 'सोलर प्लांट लेआउट, स्ट्रिंग डिजाइन और SLD बनाने के लिए Design & Simulation (/design) पर जाएं।',
    },
    formModalName: {
      en: 'Site Feasibility Survey Form',
      hi: 'साइट संभाव्यता सर्वे फॉर्म',
    },
    keyActionButtons: [
      {
        label: 'Fill Survey',
        action: { en: 'Opens the detailed technical survey recording drawer for the selected site.', hi: 'चयनित साइट के लिए विस्तृत तकनीकी सर्वे फॉर्म खोलता है।' },
        location: { en: 'Survey table row action', hi: 'सर्वे तालिका पंक्ति एक्शन' },
      },
      {
        label: 'Export Survey Report (Day 5)',
        action: { en: 'Generates the official batch feasibility report required for CSPDCL submission.', hi: 'CSPDCL में जमा करने हेतु आधिकारिक संभाव्यता रिपोर्ट तैयार करता है।' },
        location: { en: 'Top toolbar', hi: 'शीर्ष टूलबार' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Consumer Electricity Bill', hi: 'उपभोक्ता बिजली बिल (Electricity Bill)' },
        badge: 'Discom Utility Bill',
        description: {
          en: 'Physical bill verifying Consumer BP Number, Tariff category, Sanction Load (kW), and Supply Phase.',
          hi: 'उपभोक्ता बीपी नंबर, टैरिफ श्रेणी, स्वीकृत लोड (kW) और विद्युत सप्लाई फेज की पुष्टि करने वाला बिल।',
        },
        relevantFields: ['Consumer No', 'Sanction Load', 'Phase', 'Tariff Category'],
        sampleReference: 'CSPDCL Bill for BP 1002948123',
      },
      {
        docName: { en: 'On-Site Geotagged Photographs', hi: 'जियोटैग्ड फील्ड फोटोग्राफ (Site Photos)' },
        badge: 'Field Evidence',
        description: {
          en: 'Photographs with embedded GPS EXIF data showing roof condition, shadow obstacles, and distribution panel.',
          hi: 'छत की स्थिति, छाया की बाधाओं और वितरण पैनल को दर्शाने वाली जीपीएस युक्त तस्वीरें।',
        },
        relevantFields: ['Roof Photo', 'Existing Meter Photo', 'Main DB Photo', 'GPS Coordinates'],
        sampleReference: 'Survey_Photos_PM2582152.zip',
      },
    ],
    formFields: [
      {
        name: 'roofType',
        label: { en: 'Roof Type', hi: 'छत का प्रकार' },
        meaning: { en: 'Structural composition of the installation surface (RCC Flat Roof, Metal Tin Shed, Tiled Roof).', hi: 'स्थापना सतह की बनावट (RCC पक्की छत, टिन शेड, खपरैल छत)।' },
        whyRequired: { en: 'Determines the mounting structure design (ballast anchor, tin clamps, elevated structure).', hi: 'माउंटिंग स्ट्रक्चर डिजाइन (कंक्रीट बेस, टिन क्लैंप आदि) तय करने के लिए।' },
        whereToFind: { en: 'Physical inspection on customer rooftop.', hi: 'ग्राहक की छत के भौतिक निरीक्षण से।' },
        howToFill: { en: 'Select from dropdown: RCC Flat, Tin Shed, Elevated, or Other.', hi: 'ड्रॉपडाउन से चुनें: RCC Flat, Tin Shed, Elevated अथवा Other।' },
        sampleValue: 'RCC Flat',
        required: true,
        commonMistakes: { en: 'Selecting RCC for tin roofs, leading to incorrect structure dispatch.', hi: 'टिन की छत पर RCC चुनना, जिससे गलत स्ट्रक्चर डिस्पैच हो जाता है।' },
      },
      {
        name: 'shadowFreeAreaSqFt',
        label: { en: 'Shadow-Free Area (sq. ft.)', hi: 'छाया-मुक्त क्षेत्रफल (वर्ग फीट)' },
        meaning: { en: 'Unshaded rooftop area receiving direct sunlight from 9:00 AM to 4:00 PM.', hi: 'सुबह 9 से शाम 4 बजे तक सीधी धूप प्राप्त करने वाली बिना छाया की जगह।' },
        whyRequired: { en: 'Validates whether the roof can physically accommodate the proposed solar capacity (rule of thumb: ~100 sq ft per 1 kW).', hi: 'यह सत्यापित करने हेतु कि छत पर प्रस्तावित क्षमता लग सकती है या नहीं (लगभग 100 वर्ग फीट प्रति kW)।' },
        whereToFind: { en: 'Tape measure check on site.', hi: 'साइट पर फीते से मापकर।' },
        howToFill: { en: 'Enter numeric square feet.', hi: 'वर्ग फीट में संख्या दर्ज करें।' },
        sampleValue: '320',
        required: true,
        commonMistakes: { en: 'Measuring total roof area without subtracting water tank and parapet shadows.', hi: 'पानी की टंकी और मुंडेर की छाया घटाए बिना कुल छत का नाप लिख देना।' },
      },
      {
        name: 'gpsLatLong',
        label: { en: 'GPS Coordinates (Latitude, Longitude)', hi: 'GPS निर्देशांक (अक्षांश, देशांतर)' },
        meaning: { en: 'Precise global coordinates of the installation building.', hi: 'इमारत की सटीक भौगोलिक स्थिति।' },
        whyRequired: { en: 'Mandatory for CSPDCL portal sync and solar irradiance simulations.', hi: 'CSPDCL पोर्टल सिंक और सोलर सिमुलेशन के लिए अनिवार्य।' },
        whereToFind: { en: 'Smartphone GPS or surveyor mobile app.', hi: 'स्मार्टफोन जीपीएस या सर्वे ऐप से।' },
        howToFill: { en: 'Capture coordinates directly via app or type in decimal format.', hi: 'ऐप से स्वतः कैप्चर करें अथवा दशमलव रूप में दर्ज करें।' },
        sampleValue: '21.2514, 81.6296',
        required: true,
        commonMistakes: { en: 'Entering zero or default office coordinates.', hi: 'शून्य या ऑफिस के निर्देशांक भर देना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Recording Feasible Survey for 2 kW Site PM-2582152',
        hi: '2 kW साइट PM-2582152 के लिए योग्य सर्वे दर्ज करना',
      },
      scenario: {
        en: 'Surveyor visits Consumer PM-2582152 in Durg. Finds 320 sq ft flat RCC roof, existing 2 kW sanction load, good south-facing orientation, and takes photos.',
        hi: 'सर्वेक्षक ने दुर्ग में उपभोक्ता PM-2582152 की साइट देखी। 320 वर्ग फीट पक्की छत, 2 kW स्वीकृत लोड और दक्षिण दिशा अनुकूल पाई, और तस्वीरें लीं।',
      },
      stepByStep: [
        { en: 'Open Survey module and search consumer "PM-2582152".', hi: 'Survey मॉड्यूल खोलें और "PM-2582152" खोजें।' },
        { en: 'Click "Fill Survey" on the table row.', hi: 'पंक्ति में "Fill Survey" पर क्लिक करें।' },
        { en: 'Select Roof Type: "RCC Flat", Shadow-Free Area: "320", Recommended kW: "2".', hi: 'छत का प्रकार "RCC Flat", छाया-मुक्त जगह "320", अनुशंसित kW "2" चुनें।' },
        { en: 'Upload Roof Photo, Discom Meter Photo, and Consumer Consent signature.', hi: 'छत की फोटो, बिजली मीटर की फोटो और उपभोक्ता सहमति हस्ताक्षर अपलोड करें।' },
        { en: 'Set Survey Status to "Feasible" and click "Save Survey".', hi: 'स्थिति "Feasible" चुनें और "Save Survey" पर क्लिक करें।' },
      ],
      explanation: {
        en: 'Marking the site feasible satisfies the Day 5 feasibility deadline and unblocks engineering design.',
        hi: 'साइट को योग्य चिह्नित करने से 5वें दिन का माइलस्टोन पूरा होता है और इंजीनियरिंग डिजाइन का रास्ता खुलता है।',
      },
      systemImpact: {
        en: 'The site transitions from "Pending Survey" to "Feasible" and is queued for Design & Simulation.',
        hi: 'साइट की स्थिति "Feasible" हो जाती है और यह Design & Simulation में चली जाती है।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Locate Consumer Record', hi: 'उपभोक्ता रिकॉर्ड खोजें' },
        instruction: { en: 'Search by consumer number or name in the Survey table.', hi: 'सर्वे तालिका में उपभोक्ता नंबर या नाम से खोजें।' },
      },
      {
        step: 2,
        title: { en: 'Fill Technical Measurements', hi: 'तकनीकी माप भरें' },
        instruction: { en: 'Input roof type, shadow-free area, and capture GPS coordinates.', hi: 'छत का प्रकार, छाया-मुक्त जगह और GPS निर्देशांक दर्ज करें।' },
      },
      {
        step: 3,
        title: { en: 'Attach Site Photos', hi: 'साइट की तस्वीरें लगाएं' },
        instruction: { en: 'Upload clear photos of the roof, meter board, and consumer consent slip.', hi: 'छत, मीटर बोर्ड और सहमति पत्र की स्पष्ट तस्वीरें अपलोड करें।' },
      },
      {
        step: 4,
        title: { en: 'Submit Feasibility', hi: 'संभाव्यता सबमिट करें' },
        instruction: { en: 'Select "Feasible" and save. The Day 5 survey clock stops.', hi: '"Feasible" चुनकर सुरक्षित करें। 5वें दिन की सर्वे क्लॉक पूरी हो जाती है।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Site status updates to "Survey Completed (Feasible)".', hi: 'साइट स्थिति "Survey Completed (Feasible)" में बदल जाती है।' },
      { en: 'Site details flow automatically into Design & Simulation for plant sizing.', hi: 'प्लांट डिजाइन हेतु डेटा Design & Simulation में स्वतः पहुँच जाता है।' },
    ],
    nextModule: {
      name: 'Design & Simulation',
      path: '/design',
      reason: {
        en: 'To prepare the engineering design, panel layout, and simulation generation report.',
        hi: 'इंजीनियरिंग डिजाइन, पैनल लेआउट और सिमुलेशन रिपोर्ट तैयार करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Recommending solar capacity higher than the sanctioned load without checking grid approval.', hi: 'स्वीकृत लोड से अधिक सोलर क्षमता की सिफारिश करना।' },
        impact: { en: 'CSPDCL rejects net metering application during portal processing.', hi: 'CSPDCL नेट मीटरिंग आवेदन को पोर्टल पर अस्वीकृत कर देता है।' },
        solution: { en: 'Ensure recommended kW is strictly less than or equal to the consumer sanction load.', hi: 'सुनिश्चित करें कि अनुशंसित kW उपभोक्ता के स्वीकृत लोड के बराबर या उससे कम हो।' },
      },
    ],
    proTips: [
      { en: 'Always check if the consumer has single-phase or three-phase supply before recommending inverters above 3 kW.', hi: '3 kW से बड़े इन्वर्टर लगाने से पहले हमेशा जांचें कि सिंगल फेज है या थ्री-फेज कनेक्शन।' },
    ],
  },

  // 6. Design & Simulation
  {
    id: 'design',
    stepNumber: 6,
    title: {
      en: 'Engineering Design & PV Simulation',
      hi: 'इंजीनियरिंग डिजाइन एवं पीवी (PV) सिमुलेशन',
    },
    shortLabel: {
      en: 'Design & Simulation',
      hi: 'डिजाइन एवं सिमुलेशन',
    },
    group: 'Execution',
    path: '/design',
    iconName: 'BarChart3',
    badge: {
      en: 'Stage 5 · Engineering Approval (D6 Target)',
      hi: 'चरण 5 · इंजीनियरिंग अनुमोदन (D6 लक्ष्य)',
    },
    purpose: {
      en: 'Prepares site-specific technical solar plant engineering: module layout, string configurations, Single Line Diagram (SLD), and monthly generation simulation (PVsyst / Helioscope) conforming to CSPDCL GTP.',
      hi: 'CSPDCL अनुमोदित तकनीकी मानकों (GTP) के अनुसार मॉड्यूल लेआउट, स्ट्रिंग विन्यास, सिंगल लाइन डायग्राम (SLD) और मासिक उत्पादन सिमुलेशन (PVsyst/Helioscope) तैयार करता है।',
    },
    whenToOpen: {
      en: 'Immediately after site survey is marked "Feasible", with an internal SLA to achieve design approval by Day 6 (D6).',
      hi: 'साइट सर्वे के "Feasible" होते ही, दिन 6 (D6) तक डिजाइन अनुमोदन प्राप्त करने के आंतरिक SLA के साथ।',
    },
    whoFillsIt: {
      en: 'Solar Design Engineer or Technical Engineering Head.',
      hi: 'सोलर डिजाइन इंजीनियर अथवा तकनीकी इंजीनियरिंग प्रमुख।',
    },
    dataSourceSummary: {
      en: 'Feasibility survey measurements, roof orientation, solar module and inverter approved technical datasheets, and CSPDCL approved GTP standards.',
      hi: 'संभाव्यता सर्वे माप, छत की दिशा, सोलर मॉड्यूल व इन्वर्टर के अनुमोदित तकनीकी डेटाशीट, और CSPDCL के GTP मानक।',
    },
    howToFillSummary: {
      en: 'Select site in "To design" tab, input module make and wattage (e.g. 540 Wp DCR), inverter make and capacity, tilt angle, azimuth, upload SLD drawing and PVsyst simulation report, and submit for approval.',
      hi: '"To design" टैब से साइट चुनें, मॉड्यूल मेक व वॉटेज (जैसे 540 Wp DCR), इन्वर्टर मेक व क्षमता, झुकाव कोण (Tilt) दर्ज करें, SLD व सिमुलेशन रिपोर्ट अपलोड करें, और सबमिट करें।',
    },
    exampleSummary: {
      en: 'Designing 2 kW system for consumer PM-2582152: 4 × 540 Wp DCR bifacial modules, 1 × 2 kW grid-tied inverter, 15° south tilt, estimated generation 260 kWh/month.',
      hi: 'उपभोक्ता PM-2582152 के लिए 2 kW सिस्टम: 4 × 540 Wp DCR मॉड्यूल, 1 × 2 kW इन्वर्टर, 15° दक्षिण झुकाव, अनुमानित उत्पादन 260 kWh/माह।',
    },
    documentSourceSummary: {
      en: 'Approved Guaranteed Technical Particulars (GTP) from CSPDCL, Manufacturer Module ALMM List-I Certificate, and BIS Certification reports.',
      hi: 'CSPDCL द्वारा अनुमोदित GTP दस्तावेज़, निर्माता मॉड्यूल ALMM सूची-I प्रमाणपत्र, और बीआईएस (BIS) परीक्षण रिपोर्ट।',
    },
    dependency: {
      en: 'Requires a completed feasibility survey with status "Feasible".',
      hi: 'साइट का "Feasible" स्थिति के साथ संभाव्यता सर्वे पूर्ण होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'Design status transitions to "Approved". Material requirements lock into the lot BOM template, allowing exact procurement calculation.',
      hi: 'डिजाइन स्थिति "Approved" हो जाती है। सामग्री आवश्यकताएं लॉट BOM में दर्ज हो जाती हैं, जिससे सटीक खरीद संभव होती है।',
    },
    nextAction: {
      en: 'Navigate to Material Planning & Purchase (/material-purchase) to review lot bill of materials and stock readiness.',
      hi: 'लॉट सामग्री सूची और स्टॉक उपलब्धता की जांच के लिए Material Planning & Purchase (/material-purchase) पर जाएं।',
    },
    formModalName: {
      en: 'Engineering Design & Layout Form',
      hi: 'इंजीनियरिंग डिजाइन एवं लेआउट फॉर्म',
    },
    keyActionButtons: [
      {
        label: 'Design Site',
        action: { en: 'Opens single-site design entry drawer.', hi: 'एकल साइट के लिए डिजाइन फॉर्म खोलता है।' },
        location: { en: 'Table row action', hi: 'तालिका पंक्ति एक्शन' },
      },
      {
        label: 'Bulk Design Sites',
        action: { en: 'Applies standard approved design template to multiple sites of identical kW.', hi: 'समान kW वाली कई साइटों पर एक साथ मानक स्वीकृत डिजाइन लागू करता है।' },
        location: { en: 'Toolbar action button', hi: 'टूलबार एक्शन बटन' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'CSPDCL Approved GTP & Drawings', hi: 'CSPDCL अनुमोदित GTP एवं ड्राइंग' },
        badge: 'Technical Standard',
        description: {
          en: 'Approved Guaranteed Technical Particulars defining permissible module efficiency, inverter THD < 3%, and structure wind resistance up to 150 km/h.',
          hi: 'अनुमोदित तकनीकी मानक जो मॉड्यूल दक्षता, इन्वर्टर THD (< 3%) और 150 किमी/घंटा हवा सहने योग्य स्ट्रक्चर निर्धारित करते हैं।',
        },
        relevantFields: ['Module Make', 'Module Wp', 'Inverter Make', 'Structure Type', 'Tilt Angle'],
        sampleReference: 'GTP-CSPDCL-ULA-2026-REV2',
      },
    ],
    formFields: [
      {
        name: 'moduleMakeWp',
        label: { en: 'Module Make & Wattage (Wp)', hi: 'मॉड्यूल मेक एवं वॉटेज (Wp)' },
        meaning: { en: 'Manufacturer name and rated peak wattage of solar PV panels.', hi: 'सोलर पैनल का निर्माता नाम और निर्धारित क्षमता (Wp)।' },
        whyRequired: { en: 'Must be on MNRE ALMM List-I and use Domestic Content Requirement (DCR) cells.', hi: 'MNRE की ALMM सूची-I में शामिल और घरेलू सेल (DCR) युक्त होना अनिवार्य है।' },
        whereToFind: { en: 'Approved vendor list and module factory datasheet.', hi: 'स्वीकृत वेंडर सूची और फैक्ट्री डेटाशीट से।' },
        howToFill: { en: 'Select approved make and enter wattage (e.g. 540).', hi: 'स्वीकृत मेक चुनें और वॉटेज संख्या दर्ज करें (जैसे 540)।' },
        sampleValue: 'Tata Power Solar / 540 Wp DCR',
        required: true,
        commonMistakes: { en: 'Specifying non-DCR modules which will fail CSPDCL inspection and subsidy claims.', hi: 'नॉन-डीसीआर (Non-DCR) मॉड्यूल चुनना, जिससे इंस्पेक्शन और सब्सिडी खारिज हो जाएगी।' },
      },
      {
        name: 'inverterRatingKw',
        label: { en: 'Inverter Capacity Rating (kW)', hi: 'इन्वर्टर क्षमता रेटिंग (kW)' },
        meaning: { en: 'AC power rating of the grid-tied string inverter.', hi: 'ग्रिड-टाइड स्ट्रिंग इन्वर्टर की AC पावर रेटिंग।' },
        whyRequired: { en: 'Must precisely match or marginally under-drive the sanctioned plant capacity.', hi: 'स्वीकृत प्लांट क्षमता के सटीक अनुरूप होना अनिवार्य है।' },
        whereToFind: { en: 'Inverter nameplate / specification sheet.', hi: 'इन्वर्टर की नेमप्लेट या स्पेसिफिकेशन शीट से।' },
        howToFill: { en: 'Enter numeric rating in kW (e.g. 1, 2, 3, or 5).', hi: 'kW में संख्या दर्ज करें (जैसे 1, 2, 3 या 5)।' },
        sampleValue: '2.0',
        required: true,
        commonMistakes: { en: 'Using single phase inverter for 5 kW sanctioned connection without discom approval.', hi: 'बिना अनुमति के 5 kW कनेक्शन पर सिंगल फेज इन्वर्टर लगाना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Completing Engineering Approval for a 2 kW Rooftop Plant',
        hi: '2 kW रूफटॉप प्लांट के लिए इंजीनियरिंग डिजाइन को मंजूरी देना',
      },
      scenario: {
        en: 'Design Engineer selects 2 kW site PM-2582152. Configures 4 × 540 Wp DCR modules in 1 string, 1 × 2 kW inverter, and uploads the PVsyst report.',
        hi: 'डिजाइन इंजीनियर 2 kW साइट PM-2582152 चुनते हैं। 1 स्ट्रिंग में 4 × 540 Wp DCR मॉड्यूल, 1 × 2 kW इन्वर्टर सेट करते हैं और PVsyst रिपोर्ट अपलोड करते हैं।',
      },
      stepByStep: [
        { en: 'Open Design & Simulation module and stay on "To design" tab.', hi: 'Design & Simulation मॉड्यूल खोलें और "To design" टैब पर रहें।' },
        { en: 'Click "Design Site" on consumer PM-2582152 row.', hi: 'उपभोक्ता PM-2582152 की पंक्ति पर "Design Site" दबाएं।' },
        { en: 'Select Tool: "PVsyst", Module: "540 Wp DCR Mono Perc", Quantity: "4".', hi: 'टूल: "PVsyst", मॉड्यूल: "540 Wp DCR Mono Perc", संख्या: "4" चुनें।' },
        { en: 'Select Inverter: "2 kW Grid Tie", Structure: "RCC Ballast 15 deg".', hi: 'इन्वर्टर: "2 kW Grid Tie", स्ट्रक्चर: "RCC Ballast 15 deg" चुनें।' },
        { en: 'Upload Single Line Diagram (SLD.pdf) and Simulation report (PVSYST.pdf).', hi: 'सिंगल लाइन डायग्राम (SLD.pdf) और सिमुलेशन रिपोर्ट (PVSYST.pdf) अपलोड करें।' },
        { en: 'Click "Submit Design" -> Status moves to "Approved".', hi: '"Submit Design" दबाएं -> स्थिति "Approved" हो जाती है।' },
      ],
      explanation: {
        en: 'Approved designs freeze technical parameters so warehouse teams know exactly which serial components to pick.',
        hi: 'अनुमोदित डिजाइन तकनीकी मापदंडों को तय कर देता है जिससे वेयरहाउस टीम सही उपकरण निकाल सके।',
      },
      systemImpact: {
        en: 'The site clears the Design Gate, allowing material allocation in the warehouse.',
        hi: 'साइट डिजाइन गेट को पार कर लेती है, जिससे वेयरहाउस में सामग्री आवंटन संभव होता है।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Pick Feasible Sites', hi: 'योग्य साइट्स चुनें' },
        instruction: { en: 'Open "To design" tab to see all feasible surveyed sites.', hi: '"To design" टैब खोलकर सभी सर्वेक्षित योग्य साइट्स देखें।' },
      },
      {
        step: 2,
        title: { en: 'Enter Technical Specs', hi: 'तकनीकी विवरण दर्ज करें' },
        instruction: { en: 'Input module model, inverter model, tilt angle, and expected monthly generation.', hi: 'मॉड्यूल मॉडल, इन्वर्टर मॉडल, झुकाव कोण और अनुमानित उत्पादन दर्ज करें।' },
      },
      {
        step: 3,
        title: { en: 'Upload SLD and Simulation', hi: 'SLD और सिमुलेशन अपलोड करें' },
        instruction: { en: 'Attach engineering SLD drawing and generation report PDF.', hi: 'इंजीनियरिंग SLD ड्राइंग और उत्पादन रिपोर्ट पीडीएफ संलग्न करें।' },
      },
      {
        step: 4,
        title: { en: 'Approve Design', hi: 'डिजाइन स्वीकृत करें' },
        instruction: { en: 'Click Submit/Approve. The site is now ready for material reservation.', hi: 'सबमिट/स्वीकृत पर क्लिक करें। साइट अब सामग्री आरक्षण के लिए तैयार है।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Site design is marked "Approved" with timestamp and engineering user signature.', hi: 'साइट डिजाइन टाइमस्टैम्प और इंजीनियर के डिजिटल रिकॉर्ड के साथ "Approved" हो जाता है।' },
      { en: 'BOM calculations in Material Planning automatically reflect the approved components.', hi: 'Material Planning में सामग्री गणना स्वतः अनुमोदित घटकों के अनुसार अपडेट हो जाती है।' },
    ],
    nextModule: {
      name: 'Material Planning & Purchase',
      path: '/material-purchase',
      reason: {
        en: 'To check warehouse stock against required BOM and raise purchase orders for any shortfall.',
        hi: 'आवश्यक BOM के अनुसार वेयरहाउस स्टॉक की जांच करने और कमी होने पर खरीद आदेश देने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Uploading generic layout drawings instead of site-specific SLD with correct cable sizes.', hi: 'सही केबल साइज वाले साइट विशिष्ट SLD के स्थान पर सामान्य ड्राइंग लगा देना।' },
        impact: { en: 'CSPDCL electrical inspectors reject the installation during commissioning.', hi: 'कमीशनिंग के समय CSPDCL विद्युत निरीक्षक स्थापना को अस्वीकृत कर देते हैं।' },
        solution: { en: 'Ensure SLD specifies DC cable 4 sq mm, AC cable 6 sq mm, and earthing conductor sizes.', hi: 'सुनिश्चित करें कि SLD में DC केबल 4 वर्ग मिमी, AC केबल 6 वर्ग मिमी और अर्थिंग कंडक्टर साइज स्पष्ट हों।' },
      },
    ],
    proTips: [
      { en: 'Use the "Bulk Design Sites" button to apply approved standard templates to 20+ identical 2 kW sites simultaneously.', hi: 'एक साथ 20 से अधिक समान 2 kW साइटों पर स्वीकृत मानक टेम्पलेट लागू करने के लिए "Bulk Design Sites" बटन का उपयोग करें।' },
    ],
  },

  // 7. Material Planning & Purchase
  {
    id: 'material-purchase',
    stepNumber: 7,
    title: {
      en: 'Material Planning, BOM & Purchase Orders',
      hi: 'सामग्री योजना, सामग्री सूची (BOM) एवं खरीद आदेश (PO)',
    },
    shortLabel: {
      en: 'Material Planning & Purchase',
      hi: 'सामग्री योजना एवं खरीद',
    },
    group: 'Execution',
    path: '/material-purchase',
    iconName: 'ShoppingCart',
    badge: {
      en: 'Stage 6 · Material Ready (D7 Target)',
      hi: 'चरण 6 · सामग्री तत्परता (D7 लक्ष्य)',
    },
    purpose: {
      en: 'Consolidates lot bill of materials (BOM) from the 1 kW / 2 kW / 3 kW / 5 kW templates, checks warehouse inventory, generates Purchase Requisitions (PR) for shortfalls, manages vendor POs, and issues the official "Material Ready" milestone by Day 7 (D7).',
      hi: '1 kW/2 kW/3 kW/5 kW टेम्पलेट्स से लॉट की कुल सामग्री (BOM) संकलित करता है, वेयरहाउस स्टॉक जांचता है, कमी पर खरीद अनुरोध (PR) बनाता है, वेंडर PO प्रबंधित करता है, और दिन 7 (D7) तक "Material Ready" प्रमाणपत्र जारी करता है।',
    },
    whenToOpen: {
      en: 'As soon as lots are created, whenever reviewing warehouse inventory balances, and immediately after engineering design approvals.',
      hi: 'लॉट बनते ही, वेयरहाउस स्टॉक बैलेंस की समीक्षा करते समय, और इंजीनियरिंग डिजाइन स्वीकृत होते ही।',
    },
    whoFillsIt: {
      en: 'Purchase Manager, Stores Officer, or Materials Controller.',
      hi: 'परचेज मैनेजर, स्टोर्स अधिकारी अथवा सामग्री नियंत्रक।',
    },
    dataSourceSummary: {
      en: 'Settings BOM templates per system size, active lot site capacities, current warehouse stock ledger, and approved supplier quotations.',
      hi: 'सेटिंग्स में क्षमता-वार BOM टेम्पलेट्स, सक्रिय लॉट साइट क्षमताएं, वर्तमान वेयरहाउस स्टॉक लेजर, और स्वीकृत सप्लायर दरें।',
    },
    howToFillSummary: {
      en: 'Review lot shortfall in "Lot BOM" tab. If shortfall exists, click "Create PO", select supplier, add quantities, track delivery to warehouse, record Goods Receipt Note (GRN), and click "Issue Material Ready".',
      hi: '"Lot BOM" टैब में कमी जांचें। यदि कमी हो, तो "Create PO" पर क्लिक करें, सप्लायर चुनें, मात्रा भरें, डिलीवरी ट्रैक करें, GRN दर्ज करें, और "Issue Material Ready" दबाएं।',
    },
    exampleSummary: {
      en: 'Lot 1 (50 sites, 150 kW) requires 300 modules, 50 inverters, 50 structure sets. Stock has 100 modules. System flags shortfall of 200 modules. PO-2026-08 is raised, received at Raipur warehouse, and Lot 1 is marked "Material Ready".',
      hi: 'लॉट 1 (50 साइट्स, 150 kW) को 300 मॉड्यूल और 50 इन्वर्टर चाहिए। स्टॉक में 100 मॉड्यूल हैं। सिस्टम 200 मॉड्यूल की कमी दर्शाता है। PO जारी कर रायपुर वेयरहाउस में सामग्री प्राप्त की गई, और लॉट 1 को "Material Ready" घोषित किया गया।',
    },
    documentSourceSummary: {
      en: 'Approved BOM Master from Settings, Vendor Commercial Invoices, Supplier Inspection Clearance Certificates, and Warehouse Goods Receipt Notes (GRN).',
      hi: 'सेटिंग्स से स्वीकृत BOM मास्टर, वेंडर इनवॉइस, सप्लायर फैक्ट्री इंस्पेक्शन क्लीयरेंस प्रमाणपत्र, और वेयरहाउस GRN रसीद।',
    },
    dependency: {
      en: 'Requires created Lot and defined BOM Templates in Settings -> Items & BOM.',
      hi: 'लॉट का पंजीकरण और Settings -> Items & BOM में BOM टेम्पलेट्स का बना होना आवश्यक है।',
    },
    expectedResult: {
      en: 'Lot status updates to "Material Ready". Unblocks the vehicle loading and delivery challan creation in Dispatch & Receiving.',
      hi: 'लॉट स्थिति "Material Ready" हो जाती है। यह Dispatch मॉड्यूल में वाहन लोडिंग और चालान बनाने का मार्ग खोलता है।',
    },
    nextAction: {
      en: 'Navigate to Dispatch & Receiving (/dispatch) to generate delivery challans (DSP-0001) and scan serialized barcodes.',
      hi: 'डिलीवरी चालान (DSP-0001) बनाने और बारकोड स्कैन करने के लिए Dispatch & Receiving (/dispatch) पर जाएं।',
    },
    formModalName: {
      en: 'Create Purchase Order / Record Goods Receipt (GRN)',
      hi: 'खरीद आदेश बनाएं / सामग्री प्राप्ति (GRN) दर्ज करें',
    },
    keyActionButtons: [
      {
        label: 'Create PO / Request',
        action: { en: 'Opens modal to raise purchase order against identified material shortfall.', hi: 'पहचानी गई सामग्री की कमी पर नया खरीद आदेश (PO) बनाने का फॉर्म खोलता है।' },
        location: { en: 'Purchase Orders tab toolbar', hi: 'Purchase Orders टैब टूलबार' },
      },
      {
        label: 'Issue Material Ready',
        action: { en: 'Formally certifies all materials for the lot are physically in warehouse and ready for dispatch.', hi: 'प्रमाणित करता है कि लॉट की सभी सामग्री वेयरहाउस में आ चुकी है और डिस्पैच हेतु तैयार है।' },
        location: { en: 'Material Ready tab lot card', hi: 'Material Ready टैब लॉट कार्ड' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'BOM Template per System Size', hi: 'क्षमता-वार BOM टेम्पलेट' },
        badge: 'Technical Standard',
        description: {
          en: 'Pre-configured standard Bill of Materials per kW (1 kW, 2 kW, 3 kW, 5 kW) listing required items, units, and quantities.',
          hi: 'प्रति kW (1, 2, 3, 5 kW) पूर्व-निर्धारित सामग्री सूची जिसमें आवश्यक उपकरण, इकाइयाँ और मात्राएं दर्ज होती हैं।',
        },
        relevantFields: ['Item Code', 'Item Name', 'Quantity', 'Unit', 'Category'],
        sampleReference: 'BOM Template 2 kW, Settings -> Items & BOM',
      },
      {
        docName: { en: 'Goods Receipt Note (GRN)', hi: 'सामग्री प्राप्ति रसीद (GRN)' },
        badge: 'Warehouse Document',
        description: {
          en: 'Official warehouse store receipt acknowledging physical arrival of equipment with recorded serial numbers.',
          hi: 'वेयरहाउस द्वारा जारी आधिकारिक रसीद जो सीरियल नंबर सहित उपकरणों के भौतिक आगमन की पुष्टि करती है।',
        },
        relevantFields: ['PO Number', 'Item Code', 'Received Qty', 'Serial Numbers', 'Warehouse Name'],
        sampleReference: 'GRN-RPR-2026-044',
      },
    ],
    formFields: [
      {
        name: 'poNumber',
        label: { en: 'PO Number', hi: 'खरीद आदेश संख्या (PO Number)' },
        meaning: { en: 'Unique commercial reference for procurement contract with manufacturer.', hi: 'निर्माता के साथ खरीद अनुबंध की विशिष्ट पहचान संख्या।' },
        whyRequired: { en: 'Tracks material delivery schedules and matches supplier invoices.', hi: 'सामग्री डिलीवरी समय और सप्लायर इनवॉइस के मिलान हेतु अनिवार्य।' },
        whereToFind: { en: 'Generated automatically or entered from ERP.', hi: 'सिस्टम द्वारा स्वतः उत्पन्न या ईआरपी से प्राप्त।' },
        howToFill: { en: 'Alphanumeric string (e.g. PO-2026-004).', hi: 'अक्षरों व अंकों में लिखें (जैसे PO-2026-004)।' },
        sampleValue: 'PO-2026-004',
        required: true,
        commonMistakes: { en: 'Reusing duplicate PO numbers.', hi: 'एक ही PO नंबर दोबारा उपयोग करना।' },
      },
      {
        name: 'supplierName',
        label: { en: 'Supplier / Manufacturer Name', hi: 'सप्लायर / निर्माता का नाम' },
        meaning: { en: 'The approved manufacturer supplying the panels, inverters, or BOS kits.', hi: 'सोलर पैनल, इन्वर्टर या अन्य सामग्री की आपूर्ति करने वाला अधिकृत निर्माता।' },
        whyRequired: { en: 'Ensures materials are procured only from MNRE/CSPDCL empaneled manufacturers.', hi: 'यह सुनिश्चित करने के लिए कि सामग्री केवल MNRE/CSPDCL अनुमोदित निर्माताओं से ही ली जाए।' },
        whereToFind: { en: 'Approved vendor list and purchase contract.', hi: 'स्वीकृत वेंडर सूची और खरीद अनुबंध से।' },
        howToFill: { en: 'Select from approved vendor list.', hi: 'स्वीकृत वेंडर सूची से चुनें।' },
        sampleValue: 'Tata Power Solar Systems Ltd',
        required: true,
        commonMistakes: { en: 'Procuring from unlisted third-party traders without ALMM validity.', hi: 'बिना ALMM मान्यता वाले गैर-सूचीबद्ध व्यापारियों से खरीद करना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Resolving Lot Material Shortfall and Marking Material Ready',
        hi: 'लॉट सामग्री की कमी दूर करना और Material Ready घोषित करना',
      },
      scenario: {
        en: 'Lot 1 (Raipur) has 50 sites of 3 kW each. Total BOM needs 300 DCR modules and 50 inverters. Warehouse has 100 modules. The system flags a shortfall of 200 modules.',
        hi: 'लॉट 1 (रायपुर) में 3 kW की 50 साइटें हैं। कुल 300 मॉड्यूल और 50 इन्वर्टर चाहिए। वेयरहाउस में 100 मॉड्यूल हैं। सिस्टम 200 मॉड्यूल की कमी दर्शाता है।',
      },
      stepByStep: [
        { en: 'Open Material Planning & Purchase -> "Lot BOM" tab.', hi: 'Material Planning & Purchase खोलें -> "Lot BOM" टैब पर जाएं।' },
        { en: 'Locate Lot 1 card; observe red banner: "200 DCR Modules Shortfall".', hi: 'लॉट 1 का कार्ड देखें; लाल चेतावनी दिखेगी: "200 DCR Modules Shortfall"।' },
        { en: 'Click "Create PO" button directly from the shortfall row.', hi: 'कमी वाली पंक्ति से सीधे "Create PO" बटन पर क्लिक करें।' },
        { en: 'Enter PO No "PO-2026-08", Supplier "Tata Power Solar", Qty "200", Expected Date "2026-02-05".', hi: 'PO No "PO-2026-08", सप्लायर "Tata Power Solar", मात्रा "200", अपेक्षित तिथि "2026-02-05" भरें।' },
        { en: 'Upon physical arrival at warehouse, open Purchase Orders tab and click "Record GRN".', hi: 'वेयरहाउस में आगमन पर Purchase Orders टैब खोलें और "Record GRN" पर क्लिक करें।' },
        { en: 'Enter received serial numbers, confirm stock update.', hi: 'प्राप्त सीरियल नंबर दर्ज करें और स्टॉक अपडेट की पुष्टि करें।' },
        { en: 'Switch to "Material Ready" tab and click "Issue Material Ready" for Lot 1.', hi: '"Material Ready" टैब पर जाएं और लॉट 1 के लिए "Issue Material Ready" बटन दबाएं।' },
      ],
      explanation: {
        en: 'The "Material Ready" certification satisfies internal SLA D7 and permits the warehouse dispatch team to load trucks.',
        hi: '"Material Ready" प्रमाणीकरण आंतरिक SLA D7 को पूरा करता है और वेयरहाउस टीम को वाहन लोड करने की अनुमति देता है।'
      },
      systemImpact: {
        en: 'Dispatch module gates turn green for Lot 1, enabling challan creation and site delivery.',
        hi: 'लॉट 1 के लिए Dispatch मॉड्यूल के सभी गेट्स हरे हो जाते हैं, जिससे डिलीवरी चालान बनाना संभव होता है।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Inspect Lot BOM Tab', hi: 'Lot BOM टैब की जांच करें' },
        instruction: { en: 'Review the aggregate material demand against current warehouse inventory.', hi: 'वर्तमान वेयरहाउस स्टॉक के विरुद्ध कुल सामग्री मांग की समीक्षा करें।' },
      },
      {
        step: 2,
        title: { en: 'Generate Purchase Order', hi: 'खरीद आदेश (PO) बनाएं' },
        instruction: { en: 'Click Create PO for any items showing shortfall in the calculation table.', hi: 'गणना तालिका में कमी दिखाने वाली किसी भी वस्तु के लिए Create PO पर क्लिक करें।' },
      },
      {
        step: 3,
        title: { en: 'Record Goods Receipt (GRN)', hi: 'सामग्री प्राप्ति (GRN) दर्ज करें' },
        instruction: { en: 'When materials arrive, register the GRN and serialize the incoming stock.', hi: 'सामग्री आने पर GRN दर्ज करें और आने वाले स्टॉक को सीरियल नंबर दें।' },
      },
      {
        step: 4,
        title: { en: 'Declare Material Ready', hi: 'Material Ready घोषित करें' },
        instruction: { en: 'Go to Material Ready tab and click Issue Material Ready for the completed lot.', hi: 'Material Ready टैब पर जाएं और पूर्ण लॉट के लिए Issue Material Ready दबाएं।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Lot milestone materialReadyAt is recorded with date and user credentials.', hi: 'लॉट का माइलस्टोन materialReadyAt तारीख और उपयोगकर्ता के नाम के साथ दर्ज हो जाता है।' },
      { en: 'Dispatch module unlocks the lot for vehicle allocation and challan generation.', hi: 'Dispatch मॉड्यूल में वाहन आवंटन और चालान निर्माण हेतु लॉट अनलॉक हो जाता है।' },
    ],
    nextModule: {
      name: 'Dispatch & Receiving',
      path: '/dispatch',
      reason: {
        en: 'To prepare delivery challans, load vehicles, scan serial numbers, and dispatch material to sites.',
        hi: 'डिलीवरी चालान बनाने, वाहन लोड करने, सीरियल नंबर स्कैन करने और साइट पर सामग्री भेजने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Issuing Material Ready when BOM shortfall still exists or BOM template is missing for a site kW.', hi: 'सामग्री की कमी होने या किसी kW का BOM टेम्पलेट गायब होने पर भी Material Ready जारी करना।' },
        impact: { en: 'Vehicles arrive at site with missing solar modules or cables, causing work stoppages.', hi: 'साइट पर कम सामान पहुंचता है (जैसे पैनल या केबल नहीं होते), जिससे काम रुक जाता है।' },
        solution: { en: 'Verify that "Shortfall" reads 0 across all items before clicking Issue Material Ready.', hi: 'Issue Material Ready दबाने से पहले सुनिश्चित करें कि सभी वस्तुओं की कमी "0" दिख रही हो।' },
      },
    ],
    proTips: [
      { en: 'Always verify that BOM templates exist in Settings for every kW rating represented in the lot before running material planning.', hi: 'सामग्री योजना चलाने से पहले सुनिश्चित करें कि लॉट के प्रत्येक kW रेटिंग के लिए Settings में BOM टेम्पलेट मौजूद हैं।' },
    ],
  },
]

