import type { GuidanceModule } from './types'

export const MODULES_8_TO_14: GuidanceModule[] = [
  // 8. Dispatch & Receiving
  {
    id: 'dispatch',
    stepNumber: 8,
    title: {
      en: 'Dispatch & Receiving Management',
      hi: 'डिस्पैच एवं सामग्री प्राप्ति (Receiving) प्रबंधन',
    },
    shortLabel: {
      en: 'Dispatch & Receiving',
      hi: 'डिस्पैच एवं प्राप्ति',
    },
    group: 'Execution',
    path: '/dispatch',
    iconName: 'Truck',
    badge: {
      en: 'Stage 7 · Serialized Movement & Challan',
      hi: 'चरण 7 · क्रमबद्ध बारकोड एवं चालान',
    },
    purpose: {
      en: 'Plans site deliveries by cluster and transport route, loads vehicles from central/district warehouses, scans serialized solar modules and inverters, generates legal Delivery Challans (e.g. DSP-0001), invoices, and e-way bills, and captures IP delivery receipt with shortage and damage photos within 48 hours.',
      hi: 'क्लस्टर और मार्ग अनुसार डिलीवरी की योजना बनाता है, वेयरहाउस से वाहन लोड करता है, पैनल और इन्वर्टर के बारकोड सीरियल स्कैन करता है, डिलीवरी चालान (जैसे DSP-0001) व ई-वे बिल बनाता है, और 48 घंटे के भीतर कमी या क्षति की तस्वीरों सहित पावती दर्ज करता है।',
    },
    whenToOpen: {
      en: 'Immediately when lots are certified "Material Ready", or when preparing transport vehicles and recording site material delivery receipts.',
      hi: 'लॉट के "Material Ready" प्रमाणित होते ही, या वाहन लोडिंग और साइट पर सामग्री प्राप्ति दर्ज करते समय।',
    },
    whoFillsIt: {
      en: 'Warehouse Dispatch Officer, Logistics Manager, and Installation Partner (IP) Site Storekeeper.',
      hi: 'वेयरहाउस डिस्पैच अधिकारी, लॉजिस्टिक्स मैनेजर, और पार्टनर (IP) का साइट स्टोरकीपर।',
    },
    dataSourceSummary: {
      en: 'Material Ready lot lists, physical warehouse barcode labels, vehicle registration and driver credentials, and GST e-way bill portal.',
      hi: 'Material Ready लॉट सूची, वेयरहाउस बारकोड लेबल, वाहन व ड्राइवर विवरण, और जीएसटी ई-वे बिल पोर्टल।',
    },
    howToFillSummary: {
      en: 'Create a Dispatch Plan by selecting approved cluster sites. Once plan is approved, click "Load vehicle and scan serials", scan module and inverter serials, generate Delivery Challan, record dispatch, and have IP confirm receipt within 48 hours.',
      hi: 'क्लस्टर साइट्स चुनकर डिस्पैच प्लान बनाएं। प्लान स्वीकृत होने पर "Load vehicle and scan serials" पर क्लिक करें, बारकोड स्कैन करें, चालान बनाएं और पार्टनर से 48 घंटे में पावती दर्ज कराएं।',
    },
    exampleSummary: {
      en: 'Creating Challan DSP-0001 for 10 rooftop sites in Durg (Lot 1). Vehicle CG-04-E-1234 carries 40 DCR modules and 10 inverters. Serials scanned and dispatched.',
      hi: 'दुर्ग में लॉट 1 की 10 साइटों के लिए चालान DSP-0001 बनाना। वाहन CG-04-E-1234 में 40 मॉड्यूल और 10 इन्वर्टर स्कैन कर भेजे गए।',
    },
    documentSourceSummary: {
      en: 'Official Delivery Challan on company letterhead, GST E-Way Bill, Transport Bilty (LR Copy), and IP Material Receipt Acknowledgment slip.',
      hi: 'कंपनी लेटरहेड पर डिलीवरी चालान, जीएसटी ई-वे बिल, ट्रांसपोर्ट बिल्टी (LR) और पार्टनर की सामग्री प्राप्ति रसीद।',
    },
    dependency: {
      en: 'Requires lot marked "Material Ready" with 100% BOM items in stock and design approved for all included sites.',
      hi: 'लॉट का "Material Ready" होना और सभी साइटों का डिजाइन अनुमोदित होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'Stock decreases in warehouse inventory, serialized equipment is locked to specific consumer records, and vehicle enters "In Transit".',
      hi: 'वेयरहाउस स्टॉक कम हो जाता है, उपकरण विशेष उपभोक्ताओं से जुड़ जाते हैं, और वाहन "In Transit" हो जाता है।',
    },
    nextAction: {
      en: 'Direct field installation teams to open Installation (/installation) once the vehicle receipt is acknowledged.',
      hi: 'सामग्री प्राप्त होने पर फील्ड टीम को Installation (/installation) खोलकर काम शुरू करने का निर्देश दें।',
    },
    formModalName: {
      en: 'Load Vehicle and Scan Serials / Delivery Challan',
      hi: 'वाहन लोड करें एवं सीरियल स्कैन करें / डिलीवरी चालान',
    },
    keyActionButtons: [
      {
        label: 'Create Plan',
        action: { en: 'Groups ready consumer sites into an efficient delivery cluster route.', hi: 'तैयार साइट्स को एक साथ डिलीवरी क्लस्टर मार्ग में जोड़ता है।' },
        location: { en: 'Dispatch Plan tab toolbar', hi: 'Dispatch Plan टैब टूलबार' },
      },
      {
        label: 'Load vehicle and scan serials',
        action: { en: 'Opens barcode scanning and vehicle allocation drawer.', hi: 'बारकोड स्कैनिंग और वाहन विवरण भरने का फॉर्म खोलता है।' },
        location: { en: 'Dispatch tab action', hi: 'Dispatch टैब एक्शन' },
      },
      {
        label: 'Acknowledge Receipt',
        action: { en: 'IP confirms physical delivery at site, recording any shortages or damage.', hi: 'पार्टनर साइट पर भौतिक डिलीवरी की पुष्टि करता है, कमी या क्षति दर्ज करता है।' },
        location: { en: 'Receiving tab action', hi: 'Receiving टैब एक्शन' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Delivery Challan & E-Way Bill', hi: 'डिलीवरी चालान एवं ई-वे बिल' },
        badge: 'Legal Transport Document',
        description: {
          en: 'Legal GST transport delivery challan with generated government e-way bill number and driver details.',
          hi: 'सरकारी ई-वे बिल नंबर और ड्राइवर विवरण युक्त कानूनी जीएसटी डिलीवरी चालान।',
        },
        relevantFields: ['Challan No', 'Vehicle No', 'Driver Name', 'Driver Mobile', 'E-Way Bill No'],
        sampleReference: 'DC-2026-0089 with E-Way Bill 411002948123',
      },
    ],
    formFields: [
      {
        name: 'vehicleNo',
        label: { en: 'Vehicle Registration Number', hi: 'वाहन पंजीकरण संख्या' },
        meaning: { en: 'RTO vehicle registration plate transporting the solar materials.', hi: 'सामग्री ले जाने वाले वाहन का आरटीओ पंजीकरण नंबर।' },
        whyRequired: { en: 'Mandatory field for GST E-Way Bill generation and transit tracking.', hi: 'जीएसटी ई-वे बिल और रास्ते में ट्रैकिंग हेतु अनिवार्य।' },
        whereToFind: { en: 'Vehicle RC book and driver physical documents.', hi: 'गाड़ी की आरसी और ड्राइवर के कागजात से।' },
        howToFill: { en: 'Capital letters without hyphens or spaces (e.g. CG04E1234).', hi: 'बिना स्पेस या हाइफन के अंग्रेजी के बड़े अक्षरों में (जैसे CG04E1234)।' },
        sampleValue: 'CG04E1234',
        required: true,
        commonMistakes: { en: 'Entering incorrect vehicle numbers causing GST transit fines.', hi: 'गलत गाड़ी नंबर डालना, जिससे रास्ते में जीएसटी जुर्माना लग सकता है।' },
      },
      {
        name: 'moduleSerials',
        label: { en: 'Module Serial Numbers', hi: 'सोलर मॉड्यूल सीरियल नंबर' },
        meaning: { en: 'Unique factory barcode stamped on each solar PV module.', hi: 'प्रत्येक सोलर पैनल पर लगा विशिष्ट फैक्ट्री बारकोड।' },
        whyRequired: { en: 'CSPDCL inspects physical panel barcodes against the dispatch docket during commissioning.', hi: 'CSPDCL कमीशनिंग के समय भौतिक पैनल बारकोड का चालान से मिलान करता है।' },
        whereToFind: { en: 'Barcode sticker on the solar panel glass frame.', hi: 'सोलर पैनल के कांच/फ्रेम पर लगे बारकोड स्टीकर से।' },
        howToFill: { en: 'Scan using 2D barcode scanner or type comma/newline-separated strings.', hi: 'बारकोड स्कैनर से स्कैन करें या कॉमा/नई लाइन देकर दर्ज करें।' },
        sampleValue: 'TPS2026M004128, TPS2026M004129',
        required: true,
        commonMistakes: { en: 'Entering serials from incorrect lot or swapping serials between consumers.', hi: 'गलत लॉट के सीरियल दर्ज करना या दो उपभोक्ताओं के सीरियल आपस में बदल देना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Generating Dispatch Challan DSP-0001 with Serial Barcode Scanning',
        hi: 'सीरियल बारकोड स्कैनिंग के साथ डिस्पैच चालान DSP-0001 बनाना',
      },
      scenario: {
        en: 'Warehouse Officer prepares delivery DSP-0001 for 10 consumer sites under Lot 1. Scans 40 module barcodes, 10 inverters, and dispatches via truck CG-04-E-1234.',
        hi: 'वेयरहाउस अधिकारी लॉट 1 की 10 साइटों के लिए DSP-0001 तैयार करते हैं। 40 मॉड्यूल, 10 इन्वर्टर स्कैन कर ट्रक CG-04-E-1234 से भेजते हैं।',
      },
      stepByStep: [
        { en: 'Open Dispatch module -> "Dispatch" tab.', hi: 'Dispatch मॉड्यूल खोलें -> "Dispatch" टैब पर जाएं।' },
        { en: 'Click "Load vehicle and scan serials" on planned dispatch row.', hi: 'प्लान किए गए डिस्पैच पंक्ति पर "Load vehicle and scan serials" पर क्लिक करें।' },
        { en: 'Enter Vehicle Number "CG04E1234", Driver Name "Ramesh Kumar", Driver Mobile "9826100000".', hi: 'वाहन नंबर "CG04E1234", ड्राइवर "रमेश कुमार", मोबाइल "9826100000" भरें।' },
        { en: 'Scan 4 panel barcodes and 1 inverter serial for each consumer.', hi: 'प्रत्येक उपभोक्ता के लिए 4 पैनल बारकोड और 1 इन्वर्टर सीरियल स्कैन करें।' },
        { en: 'Click "Print challan" to generate physical 3-copy trip sheet.', hi: '"Print challan" पर क्लिक करके 3 प्रतियों में भौतिक चालान निकालें।' },
        { en: 'Click "Mark dispatched". The vehicle status turns to "In Transit".', hi: '"Mark dispatched" दबाएं। वाहन स्थिति "In Transit" हो जाती है।' },
      ],
      explanation: {
        en: 'Dispatched serial numbers are permanently locked to the consumer records in the database, preventing misuse or diversion.',
        hi: 'भेजे गए सीरियल नंबर डेटाबेस में उपभोक्ता रिकॉर्ड से हमेशा के लिए जुड़ जाते हैं, जिससे हेराफेरी रुकती है।'
      },
      systemImpact: {
        en: 'Installation team can now see exactly which serial numbers are assigned to their site when installing.',
        hi: 'स्थापना करते समय टीम को स्पष्ट दिखता है कि इस साइट के लिए कौन-से सीरियल नंबर आवंटित हैं।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Select Approved Plan', hi: 'स्वीकृत प्लान चुनें' },
        instruction: { en: 'Open Dispatch tab and locate the approved cluster dispatch plan.', hi: 'Dispatch टैब खोलें और स्वीकृत क्लस्टर डिस्पैच प्लान देखें।' },
      },
      {
        step: 2,
        title: { en: 'Scan Equipment Serials', hi: 'उपकरणों के सीरियल स्कैन करें' },
        instruction: { en: 'Scan panel barcodes and inverter serial numbers for every assigned consumer site.', hi: 'प्रत्येक उपभोक्ता के लिए पैनल बारकोड और इन्वर्टर सीरियल नंबर स्कैन करें।' },
      },
      {
        step: 3,
        title: { en: 'Print and Dispatch', hi: 'प्रिंट करें और डिस्पैच करें' },
        instruction: { en: 'Print delivery challan for the driver and click Mark Dispatched.', hi: 'ड्राइवर हेतु डिलीवरी चालान प्रिंट करें और Mark Dispatched पर क्लिक करें।' },
      },
      {
        step: 4,
        title: { en: 'Confirm Site Receiving', hi: 'साइट पर प्राप्ति की पुष्टि करें' },
        instruction: { en: 'When truck reaches destination, IP opens Receiving tab and confirms receipt within 48 hours.', hi: 'गाड़ी पहुंचने पर पार्टनर Receiving टैब खोलकर 48 घंटे में प्राप्ति की पुष्टि करता है।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Dispatch record moves from "Planned" to "Dispatched" to "Received".', hi: 'डिस्पैच रिकॉर्ड "Planned" से "Dispatched" और फिर "Received" में बदल जाता है।' },
      { en: 'Sites transition to "Installation Ready" stage.', hi: 'साइट्स "Installation Ready" चरण में पहुँच जाती हैं।' },
    ],
    nextModule: {
      name: 'Installation',
      path: '/installation',
      reason: {
        en: 'To record physical mounting of MMS, panels, inverter, earthing pits, and capture evidence photos.',
        hi: 'स्ट्रक्चर, पैनल, इन्वर्टर, अर्थिंग गड्ढों की स्थापना दर्ज करने और साक्ष्य तस्वीरें लेने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Scanning module barcodes that do not match the approved design wattage or BOM template.', hi: 'स्वीकृत डिजाइन वॉटेज या BOM से मेल न खाने वाले बारकोड स्कैन कर देना।' },
        impact: { en: 'System blocks dispatch with "item to resolve before dispatch" error.', hi: 'सिस्टम "item to resolve before dispatch" त्रुटि के साथ डिस्पैच रोक देता है।' },
        solution: { en: 'Ensure the BOM template in Settings matches the site kW before loading vehicles.', hi: 'वाहन लोड करने से पहले सुनिश्चित करें कि Settings में संबंधित kW का BOM टेम्पलेट सही है।' },
      },
    ],
    proTips: [
      { en: 'Always check that the driver signs the physical delivery challan copy before leaving the warehouse gate.', hi: 'वेयरहाउस गेट से निकलने से पहले हमेशा सुनिश्चित करें कि ड्राइवर ने चालान प्रति पर हस्ताक्षर किए हैं।' },
    ],
  },

  // 9. Installation
  {
    id: 'installation',
    stepNumber: 9,
    title: {
      en: 'Physical Installation & Field Execution',
      hi: 'भौतिक स्थापना (Installation) एवं फील्ड कार्य',
    },
    shortLabel: {
      en: 'Installation',
      hi: 'स्थापना',
    },
    group: 'Execution',
    path: '/installation',
    iconName: 'HardHat',
    badge: {
      en: 'Stage 8 · Day 20 Installation Milestone',
      hi: 'चरण 8 · 20वें दिन की स्थापना समय-सीमा',
    },
    purpose: {
      en: 'Records on-site physical solar plant erection by the Installation Partner (IP): Module Mounting Structure (MMS) anchoring, PV module clamping, string wiring, inverter installation, 3 earthing pits with chemical compound, ACDB/DCDB connection, and consumer sign-off by Day 20 (D20).',
      hi: 'पार्टनर द्वारा साइट पर वास्तविक सोलर प्लांट निर्माण दर्ज करता है: स्ट्रक्चर (MMS) फिटिंग, सोलर पैनल क्लैंपिंग, वायरिंग, इन्वर्टर लगाना, 3 अर्थिंग गड्ढे, ACDB/DCDB कनेक्शन और 20वें दिन (D20) तक उपभोक्ता हस्ताक्षर।',
    },
    whenToOpen: {
      en: 'As soon as material is received at consumer premises, with an internal target to complete installation within 4 days of material arrival (Day 20 overall).',
      hi: 'उपभोक्ता के घर सामग्री पहुंचते ही, सामग्री मिलने के 4 दिनों के भीतर (कुल 20वें दिन तक) कार्य पूर्ण करने के लक्ष्य के साथ।',
    },
    whoFillsIt: {
      en: 'Installation Partner (IP) Site Engineer or Rooftop Technician.',
      hi: 'पार्टनर का साइट इंजीनियर अथवा रूफटॉप तकनीशियन।',
    },
    dataSourceSummary: {
      en: 'Physical rooftop erection, barcode scanner verification of mounted panels, multi-meter electrical test readings, and consumer handwritten signature.',
      hi: 'छत पर वास्तविक निर्माण, लगे हुए पैनलों के बारकोड का सत्यापन, मल्टीमीटर परीक्षण रीडिंग, और उपभोक्ता के भौतिक हस्ताक्षर।',
    },
    howToFillSummary: {
      en: 'Open the consumer site in Installation Queue, verify and re-scan module serials on roof, check all 6 checklist items, upload mandatory geotagged photos (Module Array, Inverter, 3 Earthing Pits, ACDB, Consumer signature), and click "Submit to QC".',
      hi: 'कतार से उपभोक्ता साइट खोलें, छत पर लगे पैनलों के सीरियल सत्यापित करें, चेकलिस्ट के सभी 6 बिंदुओं पर टिक करें, आवश्यक तस्वीरें (पैनल, इन्वर्टर, 3 अर्थिंग, उपभोक्ता हस्ताक्षर) अपलोड करें और "Submit to QC" दबाएं।',
    },
    exampleSummary: {
      en: 'Completing 2 kW installation for Consumer PM-2582152: 4 Tata DCR panels clamped, 2 kW inverter mounted with conduit cabling, 3 earthing pits showing 2.4 ohms, signed work slip uploaded.',
      hi: 'उपभोक्ता PM-2582152 के लिए 2 kW स्थापना: 4 Tata DCR पैनल क्लैंप किए गए, 2 kW इन्वर्टर लगाया गया, 3 अर्थिंग गड्ढों में 2.4 ओम रेजिस्टेंस, हस्ताक्षरित स्लिप अपलोड की गई।',
    },
    documentSourceSummary: {
      en: 'Physical Installation Work Completion Slip signed by Consumer and IP Site Supervisor, and Geotagged Field Evidence Photographs.',
      hi: 'उपभोक्ता और पार्टनर सुपरवाइजर द्वारा हस्ताक्षरित कार्य पूर्णता स्लिप, और जियोटैग्ड फील्ड तस्वीरें।',
    },
    dependency: {
      en: 'Requires vehicle delivery receipt acknowledged in Dispatch & Receiving.',
      hi: 'Dispatch & Receiving में वाहन प्राप्ति की पावती दर्ज होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'Site status updates to "Submitted to QC". Triggers a 24-hour review clock for Quality Control inspection.',
      hi: 'साइट स्थिति "Submitted to QC" हो जाती है। गुणवत्ता जांच (QC) हेतु 24 घंटे की समय-सीमा शुरू होती है।',
    },
    nextAction: {
      en: 'QC team must open QC (/qc) to inspect workmanship and approve or reject the installation.',
      hi: 'कार्य गुणवत्ता जांचने और स्वीकृत या अस्वीकृत करने हेतु QC टीम को QC (/qc) खोलना होगा।',
    },
    formModalName: {
      en: 'Installation Record & Evidence Form',
      hi: 'स्थापना रिकॉर्ड एवं साक्ष्य फॉर्म',
    },
    keyActionButtons: [
      {
        label: 'Submit to QC',
        action: { en: 'Submits completed site installation data and photos for formal quality review.', hi: 'गुणवत्ता जांच हेतु पूर्ण स्थापना डेटा और तस्वीरें सबमिट करता है।' },
        location: { en: 'Installation form footer', hi: 'स्थापना फॉर्म फुटर' },
      },
      {
        label: 'Save draft',
        action: { en: 'Saves partial progress when technician is working across multiple days.', hi: 'कार्य अधूरा होने पर प्रगति को ड्राफ्ट के रूप में सुरक्षित करता है।' },
        location: { en: 'Installation form footer', hi: 'स्थापना फॉर्म फुटर' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Work Completion Slip with Consumer Signature', hi: 'उपभोक्ता हस्ताक्षर युक्त कार्य पूर्णता रसीद' },
        badge: 'Beneficiary Sign-off',
        description: {
          en: 'Physical paper slip signed by beneficiary confirming equipment has been installed on their rooftop in good working condition.',
          hi: 'उपभोक्ता द्वारा हस्ताक्षरित पर्ची जो पुष्टि करती है कि उपकरण सही स्थिति में उनकी छत पर स्थापित कर दिया गया है।',
        },
        relevantFields: ['Consumer Signature', 'Installation Date', 'Installed kW', 'Technician Name'],
        sampleReference: 'WCS-2026-PM2582152.jpg',
      },
    ],
    formFields: [
      {
        name: 'moduleSerialsScanned',
        label: { en: 'Installed Module Serials', hi: 'स्थापित मॉड्यूल सीरियल नंबर' },
        meaning: { en: 'Physical barcodes scanned directly on the rooftop array after mounting.', hi: 'छत पर पैनल लगाने के बाद सीधे स्कैन किए गए भौतिक बारकोड।' },
        whyRequired: { en: 'System cross-verifies installed serials against dispatched serials to ensure no unauthorized substitutions.', hi: 'सिस्टम भेजे गए और लगाए गए सीरियल का मिलान करता है ताकि कोई अनधिकृत बदलाव न हो सके।' },
        whereToFind: { en: 'Scanned on roof using smartphone camera.', hi: 'स्मार्टफोन कैमरे से छत पर स्कैन करके।' },
        howToFill: { en: 'Scan each mounted module in sequence.', hi: 'प्रत्येक लगे हुए मॉड्यूल को क्रम से स्कैन करें।' },
        sampleValue: 'TPS2026M004128, TPS2026M004129',
        required: true,
        commonMistakes: { en: 'Copy-pasting dispatched list without verifying panels on roof.', hi: 'छत पर जांचे बिना सीधे पुरानी सूची कॉपी कर देना।' },
      },
      {
        name: 'earthingPitCount',
        label: { en: 'Earthing Pits Built & Tested', hi: 'निर्मित एवं परीक्षित अर्थिंग गड्ढे' },
        meaning: { en: 'Number of dedicated chemical earthing pits constructed (MNRE standard: 3 pits).', hi: 'बनाए गए समर्पित केमिकल अर्थिंग गड्ढों की संख्या (MNRE मानक: 3 गड्ढे)।' },
        whyRequired: { en: 'Plant will fail electrical safety inspection if separate earthings for AC, DC, and LA are not present.', hi: 'AC, DC और लाइटनिंग अरेस्टर हेतु अलग अर्थिंग न होने पर प्लांट सुरक्षा जांच में फेल हो जाएगा।' },
        whereToFind: { en: 'Ground level inspection at site.', hi: 'साइट पर जमीन पर बने गड्ढों के निरीक्षण से।' },
        howToFill: { en: 'Confirm 3 pits built and enter measured earth resistance in ohms.', hi: 'पुष्टि करें कि 3 गड्ढे बने हैं और ओम में मापा गया रेजिस्टेंस भरें।' },
        sampleValue: '3 Pits (< 3.0 Ohms)',
        required: true,
        commonMistakes: { en: 'Connecting all earthing conductors to a single existing house earth electrode.', hi: 'घर के पुराने एक ही अर्थिंग तार से सभी कनेक्शन जोड़ देना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Submitting Rooftop Installation for Site PM-2582152 to QC',
        hi: 'साइट PM-2582152 की स्थापना को QC जांच हेतु सबमिट करना',
      },
      scenario: {
        en: 'IP Technician completes installation of 2 kW system. Tightens all bolts, runs UV conduit, verifies inverter power-on, takes 5 mandatory photos, and collects consumer sign-off.',
        hi: 'पार्टनर तकनीशियन ने 2 kW सिस्टम पूरा किया। सभी नट-बोल्ट कसे, केबल पाइप लगाए, इन्वर्टर चालू कर देखा, 5 तस्वीरें लीं और उपभोक्ता के हस्ताक्षर लिए।',
      },
      stepByStep: [
        { en: 'Open Installation module -> Search consumer "PM-2582152".', hi: 'Installation मॉड्यूल खोलें -> उपभोक्ता "PM-2582152" खोजें।' },
        { en: 'Click "Open Checklist" to launch installation form.', hi: 'स्थापना फॉर्म खोलने के लिए "Open Checklist" पर क्लिक करें।' },
        { en: 'Re-scan the 4 solar panel barcodes mounted on the structure.', hi: 'स्ट्रक्चर पर लगे 4 सोलर पैनलों के बारकोड दोबारा स्कैन करें।' },
        { en: 'Check all 6 checklist items (Structure tightened, Wiring in conduit, 3 Earthing pits, Danger board, Inverter mounted, Consumer sign-off).', hi: 'चेकलिस्ट के सभी 6 बिंदुओं पर टिक करें (स्ट्रक्चर कसा हुआ, पाइप में केबल, 3 अर्थिंग, डेंजर बोर्ड, इन्वर्टर, उपभोक्ता हस्ताक्षर)।' },
        { en: 'Upload 5 photos: Panel array, Inverter, 3 Earthing pits, ACDB panel, Signed slip.', hi: '5 तस्वीरें अपलोड करें: पैनल सरणी, इन्वर्टर, 3 अर्थिंग, ACDB बॉक्स, हस्ताक्षरित पर्ची।' },
        { en: 'Click "Submit to QC". Status updates to "Submitted — Awaiting QC".', hi: '"Submit to QC" दबाएं। स्थिति "Submitted — Awaiting QC" हो जाती है।' },
      ],
      explanation: {
        en: 'Completing installation by Day 20 keeps the lot on schedule for CSPDCL portal sync and joint inspection.',
        hi: '20वें दिन तक स्थापना पूर्ण होने से लॉट समय पर पोर्टल सिंक और निरीक्षण के लिए तैयार रहता है।'
      },
      systemImpact: {
        en: 'The site clears the installation stage and enters the QC review queue.',
        hi: 'साइट स्थापना चरण पार कर QC समीक्षा कतार में शामिल हो जाती है।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Open Installation Queue', hi: 'स्थापना कतार खोलें' },
        instruction: { en: 'Locate site under "Ready to Install" tab.', hi: '"Ready to Install" टैब में अपनी साइट खोजें।' },
      },
      {
        step: 2,
        title: { en: 'Verify Scanned Serials', hi: 'स्कैन किए गए सीरियल जांचें' },
        instruction: { en: 'Scan barcodes directly from mounted panels and ensure they match dispatched list.', hi: 'लगे हुए पैनलों से सीधे बारकोड स्कैन करें और सुनिश्चित करें कि वे भेजे गए सामान से मेल खाते हैं।' },
      },
      {
        step: 3,
        title: { en: 'Upload Field Evidence', hi: 'फील्ड साक्ष्य अपलोड करें' },
        instruction: { en: 'Upload geotagged photos of structure, inverter, earthing, and signed work slip.', hi: 'स्ट्रक्चर, इन्वर्टर, अर्थिंग और हस्ताक्षरित रसीद की जियोटैग्ड तस्वीरें अपलोड करें।' },
      },
      {
        step: 4,
        title: { en: 'Submit to QC', hi: 'QC हेतु सबमिट करें' },
        instruction: { en: 'Click Submit to QC to transfer the site to quality engineering review.', hi: 'गुणवत्ता समीक्षा हेतु साइट भेजने के लिए Submit to QC दबाएं।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Installation data freezes into read-only mode to prevent field tampering.', hi: 'छेड़छाड़ रोकने हेतु स्थापना डेटा केवल-पठन (Read-only) मोड में आ जाता है।' },
      { en: 'Site appears immediately in the QC review queue with a 24-hour review countdown.', hi: '24 घंटे की उलटी गिनती के साथ साइट तुरंत QC कतार में दिखने लगती है।' },
    ],
    nextModule: {
      name: 'QC (Quality Control)',
      path: '/qc',
      reason: {
        en: 'For the quality inspection team to review photos, earth test values, and either accept or reject the site.',
        hi: 'गुणवत्ता टीम द्वारा तस्वीरों और अर्थ टेस्ट की समीक्षा कर साइट स्वीकार या अस्वीकार करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Uploading blurry photos or photos without clear view of earthing electrodes.', hi: 'धुंधली तस्वीरें या अर्थिंग गड्ढों के बिना ली गई तस्वीरें लगाना।' },
        impact: { en: 'QC inspector rejects the site, requiring technicians to revisit consumer home.', hi: 'QC अधिकारी साइट खारिज कर देता है, जिससे तकनीशियन को दोबारा ग्राहक के घर जाना पड़ता है।' },
        solution: { en: 'Take wide, well-lit photos showing electrodes, chemical compound, and pit covers clearly.', hi: 'इलेक्ट्रोड और केमिकल स्पष्ट रूप से दर्शाने वाली साफ व पर्याप्त रोशनी वाली तस्वीरें लें।' },
      },
    ],
    proTips: [
      { en: 'Always measure earth pit resistance with a digital earth tester before taking the photo; readings must be under 5 ohms.', hi: 'फोटो लेने से पहले डिजिटल मीटर से अर्थिंग जांचें; रीडिंग 5 ओम से कम होनी चाहिए।' },
    ],
  },

  // 10. QC (Quality Control)
  {
    id: 'qc',
    stepNumber: 10,
    title: {
      en: 'Quality Control (QC) & Inspection',
      hi: 'गुणवत्ता नियंत्रण (QC) एवं तकनीकी निरीक्षण',
    },
    shortLabel: {
      en: 'QC',
      hi: 'गुणवत्ता नियंत्रण',
    },
    group: 'Execution',
    path: '/qc',
    iconName: 'ShieldCheck',
    badge: {
      en: 'Stage 9 · 24-Hour Review SLA',
      hi: 'चरण 9 · 24 घंटे की समीक्षा समय-सीमा',
    },
    purpose: {
      en: 'Performs stringent technical quality audit of completed installations against MNRE and CSPDCL standards within 24 hours of submission. Reviews structural stability, torque tightening, DC/AC cable segregation, earthing resistance, and danger board compliance, rendering a definitive verdict: Accept (Pass) or Reject (with itemized deficiency reasons).',
      hi: 'सबमिशन के 24 घंटे के भीतर MNRE और CSPDCL मानकों के अनुसार पूरी हुई स्थापना का कड़ा तकनीकी ऑडिट करता है। स्ट्रक्चर मजबूती, केबल सुरक्षा, अर्थिंग और डेंजर बोर्ड की समीक्षा कर अंतिम निर्णय देता है: स्वीकृत (Pass) या अस्वीकृत (कमियों के विवरण सहित)।',
    },
    whenToOpen: {
      en: 'Continuously throughout the day as installation teams submit sites, with an SLA to complete review within 24 hours.',
      hi: 'प्रतिदिन लगातार जैसे-जैसे टीमें साइट सबमिट करें, 24 घंटे के भीतर समीक्षा पूर्ण करने के नियम के साथ।',
    },
    whoFillsIt: {
      en: 'Quality Control (QC) Engineer or Quality Assurance Head.',
      hi: 'क्वालिटी कंट्रोल (QC) इंजीनियर अथवा गुणवत्ता आश्वासन प्रमुख।',
    },
    dataSourceSummary: {
      en: 'Uploaded installation photos, scanned equipment serial records, earth resistance measurements, and CSPDCL technical inspection checklist.',
      hi: 'अपलोड की गई स्थापना तस्वीरें, स्कैन किए गए सीरियल नंबर, अर्थ रेजिस्टेंस माप, और CSPDCL तकनीकी चेकलिस्ट।',
    },
    howToFillSummary: {
      en: 'Select site in QC Review queue, audit photos and serial numbers, verify all 5 quality audit points, and click either "Accept (Pass QC)" or "Reject" (entering clear remediation instructions for the IP).',
      hi: 'QC कतार से साइट चुनें, तस्वीरों और सीरियल नंबरों की जांच करें, सभी 5 गुणवत्ता बिंदुओं की पुष्टि करें, और "Accept (Pass QC)" या "Reject" (सुधार के स्पष्ट निर्देश लिखकर) पर क्लिक करें।',
    },
    exampleSummary: {
      en: 'Auditing 2 kW site PM-2582152: Structure anchored securely, DC cable encased in UV conduit, earth resistance 2.4 ohms verified, all photos compliant. QC Engineer approves site.',
      hi: '2 kW साइट PM-2582152 का ऑडिट: स्ट्रक्चर मजबूती से लगा है, केबल पाइप में सुरक्षित है, अर्थिंग 2.4 ओम सत्यापित। QC इंजीनियर ने साइट स्वीकृत की।',
    },
    documentSourceSummary: {
      en: 'CSPDCL Technical Guidelines Annexure, MNRE Rooftop Solar Quality Manual, and IP Installation Evidence Dossier.',
      hi: 'CSPDCL तकनीकी दिशा-निर्देश, MNRE गुणवत्ता नियमावली, और पार्टनर द्वारा जमा किया गया साक्ष्य डोजियर।',
    },
    dependency: {
      en: 'Requires site submitted by IP in Installation module.',
      hi: 'Installation मॉड्यूल में पार्टनर द्वारा साइट सबमिट होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'If Accepted: Site status becomes "QC Passed", unlocking Portal Update and CSPDCL joint inspection. If Rejected: Site bounces back to IP installation queue with deficiency notes.',
      hi: 'स्वीकृत होने पर: साइट "QC Passed" हो जाती है और पोर्टल सबमिशन हेतु खुल जाती है। अस्वीकृत होने पर: कमियों के विवरण के साथ वापस पार्टनर के पास चली जाती है।',
    },
    nextAction: {
      en: 'Navigate to Portal Update (/portal-update) to upload QC-passed installation details to the official CSPDCL PM Surya Ghar national portal.',
      hi: 'स्वीकृत साइट का विवरण आधिकारिक CSPDCL पीएम सूर्य घर पोर्टल पर दर्ज करने हेतु Portal Update (/portal-update) पर जाएं।',
    },
    formModalName: {
      en: 'Quality Audit Review Form',
      hi: 'गुणवत्ता ऑडिट समीक्षा फॉर्म',
    },
    keyActionButtons: [
      {
        label: 'Accept (Pass QC)',
        action: { en: 'Certifies the site meets all quality benchmarks and promotes it to Portal Update.', hi: 'प्रमाणित करता है कि साइट गुणवत्ता मानकों पर खरी उतरी है और पोर्टल अपडेट हेतु तैयार है।' },
        location: { en: 'QC review drawer footer', hi: 'QC समीक्षा ड्रॉअर फुटर' },
      },
      {
        label: 'Reject with Reason',
        action: { en: 'Rejects site and returns it to field technicians for rectification.', hi: 'साइट को अस्वीकृत कर सुधार हेतु फील्ड तकनीशियन को वापस भेजता है।' },
        location: { en: 'QC review drawer footer', hi: 'QC समीक्षा ड्रॉअर फुटर' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'MNRE Quality Inspection Checklist', hi: 'MNRE गुणवत्ता निरीक्षण चेकलिस्ट' },
        badge: 'Government Quality Standard',
        description: {
          en: 'Mandatory technical standard specifying minimum 80-micron hot-dip galvanization for MMS, UV-resistant conduits, and copper/GI earth electrodes.',
          hi: 'स्ट्रक्चर पर न्यूनतम 80 माइक्रोन गैल्वनाइजिंग, यूवी-प्रतिरोधी पाइप और कॉपर/जीआई इलेक्ट्रोड निर्धारित करने वाला अनिवार्य मानक।',
        },
        relevantFields: ['MMS Galvanization', 'Conduit Protection', 'Earth Resistance < 5 Ohms', 'Danger Board'],
        sampleReference: 'MNRE Rooftop Quality Circular 2025/11',
      },
    ],
    formFields: [
      {
        name: 'qcStatus',
        label: { en: 'QC Verdict', hi: 'QC निर्णय' },
        meaning: { en: 'Final quality engineering determination for the site.', hi: 'साइट के संबंध में गुणवत्ता इंजीनियर का अंतिम निर्णय।' },
        whyRequired: { en: 'Protects the company from discom penalties and subsidy rejections.', hi: 'डिस्कॉम पेनल्टी और सब्सिडी रुकने से कंपनी की सुरक्षा हेतु।' },
        whereToFind: { en: 'Evaluated by QC engineer during photo and data audit.', hi: 'तस्वीरों और डेटा की जांच के बाद इंजीनियर द्वारा तय।' },
        howToFill: { en: 'Select "Pass" or "Reject".', hi: '"Pass" अथवा "Reject" चुनें।' },
        sampleValue: 'Pass',
        required: true,
        commonMistakes: { en: 'Passing sites with visible wiring defects, which fails discom joint inspection.', hi: 'खुली या खराब वायरिंग वाली साइटों को पास कर देना, जो आगे सरकारी जांच में फेल हो जाती हैं।' },
      },
      {
        name: 'rejectionReason',
        label: { en: 'Rejection Deficiency Notes', hi: 'अस्वीकृति / कमी का विवरण' },
        meaning: { en: 'Detailed technical remediation instructions if the site is rejected.', hi: 'यदि साइट अस्वीकृत हो, तो सुधार हेतु आवश्यक विस्तृत तकनीकी निर्देश।' },
        whyRequired: { en: 'Informs IP technicians exactly which bolts, conduits, or earthing pits must be rectified.', hi: 'पार्टनर को बताता है कि कौन-से नट-बोल्ट, पाइप या अर्थिंग में सुधार करना है।' },
        whereToFind: { en: 'Identified non-compliance from evidence photos.', hi: 'तस्वीरों में पाई गई तकनीकी कमियों से।' },
        howToFill: { en: 'Write clear actionable steps (e.g. "Run DC cable through conduit; add 3rd earthing pit").', hi: 'स्पष्ट निर्देश लिखें (जैसे "केबल को पाइप में डालें; तीसरा अर्थिंग गड्ढा बनाएं")।' },
        sampleValue: 'DC cable exposed to sun without flexible conduit; re-run in 25mm UV conduit.',
        required: false,
        commonMistakes: { en: 'Writing vague notes like "Not good" without specific technical details.', hi: 'बिना कारण स्पष्ट किए केवल "Not good" लिख देना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Conducting QC Review and Approving Site PM-2582152',
        hi: 'QC समीक्षा करना और साइट PM-2582152 को स्वीकृत करना',
      },
      scenario: {
        en: 'QC Engineer reviews site PM-2582152 submitted by Ankity Solar Solutions. Validates module serials match dispatch, checks earth resistance certificate (2.4 ohms), and passes the installation.',
        hi: 'QC इंजीनियर ने Ankity Solar Solutions द्वारा सबमिट साइट PM-2582152 की समीक्षा की। सीरियल नंबरों का मिलान किया, अर्थ टेस्ट (2.4 ओम) देखा, और साइट पास की।',
      },
      stepByStep: [
        { en: 'Open QC module -> "Review Queue" tab.', hi: 'QC मॉड्यूल खोलें -> "Review Queue" टैब पर जाएं।' },
        { en: 'Click "Review" on consumer PM-2582152.', hi: 'उपभोक्ता PM-2582152 पर "Review" बटन दबाएं।' },
        { en: 'Enlarge photo slots to inspect panel clamping, conduit dress, and earthing pits.', hi: 'पैनल क्लैंपिंग, केबल पाइप और अर्थिंग गड्ढे देखने के लिए तस्वीरों को बड़ा करके जांचें।' },
        { en: 'Verify that measured earth resistance is 2.4 ohms (< 5.0 ohms limit).', hi: 'सत्यापित करें कि मापा गया अर्थ रेजिस्टेंस 2.4 ओम (मानक < 5.0 ओम) है।' },
        { en: 'Click "Accept (Pass QC)". Confirmation toast appears.', hi: '"Accept (Pass QC)" पर क्लिक करें। सफलता संदेश दिखेगा।' },
      ],
      explanation: {
        en: 'The site immediately moves to the Portal Update queue, satisfying the 24-hour review SLA.',
        hi: 'साइट 24 घंटे के SLA के भीतर तुरंत पोर्टल अपडेट कतार में पहुँच जाती है।'
      },
      systemImpact: {
        en: 'Site is marked "QC Passed" and becomes accessible to the Portal update team.',
        hi: 'साइट "QC Passed" चिह्नित हो जाती है और पोर्टल टीम के लिए उपलब्ध हो जाती है।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Inspect Review Queue', hi: 'समीक्षा कतार की जांच करें' },
        instruction: { en: 'Check pending sites sorted by oldest submission timestamp.', hi: 'सबसे पुराने सबमिशन के अनुसार क्रमबद्ध लंबित साइट्स देखें।' },
      },
      {
        step: 2,
        title: { en: 'Examine High-Res Evidence', hi: 'तस्वीरों की बारीकी से जांच करें' },
        instruction: { en: 'Click photos to zoom into crimping lugs, earth electrodes, and danger plates.', hi: 'केबल लग्स, अर्थिंग रॉड और डेंजर प्लेट देखने के लिए तस्वीरों को ज़ूम करें।' },
      },
      {
        step: 3,
        title: { en: 'Deliver Verdict', hi: 'निर्णय दर्ज करें' },
        instruction: { en: 'Click Accept to pass, or Reject with itemized notes for re-work.', hi: 'पास करने के लिए Accept दबाएं, या सुधार हेतु कारणों सहित Reject दबाएं।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'QC timestamp and reviewing engineer ID are stamped on beneficiary record.', hi: 'हितग्राही रिकॉर्ड पर QC का समय और इंजीनियर की आईडी दर्ज हो जाती है।' },
      { en: 'Site unlocks in Portal Update module for government website submission.', hi: 'सरकारी वेबसाइट पर दर्ज करने हेतु साइट Portal Update में अनलॉक हो जाती है।' },
    ],
    nextModule: {
      name: 'Portal Update',
      path: '/portal-update',
      reason: {
        en: 'To sync the QC-passed installation details to the official CSPDCL PM Surya Ghar national portal.',
        hi: 'स्वीकृत स्थापना विवरण को आधिकारिक CSPDCL पीएम सूर्य घर पोर्टल पर सिंक करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Leaving sites pending in QC queue for more than 24 hours.', hi: 'QC कतार में 24 घंटे से अधिक समय तक साइट्स को लंबित छोड़ना।' },
        impact: { en: 'Directly delays government portal upload and breaches project milestones.', hi: 'सरकारी पोर्टल सबमिशन में देरी होती है और प्रोजेक्ट समय-सीमा टूटती है।' },
        solution: { en: 'Assign dedicated morning and evening review slots to clear the queue daily.', hi: 'कतार साफ करने के लिए प्रतिदिन सुबह और शाम का समय निर्धारित करें।' },
      },
    ],
    proTips: [
      { en: 'If an installation is rejected, IP receives an instant mobile notification with the exact photo marked for correction.', hi: 'साइट रिजेक्ट होने पर पार्टनर को तुरंत मोबाइल नोटिफिकेशन जाता है जिसमें सुधार वाली फोटो चिह्नित होती है।' },
    ],
  },

  // 11. Portal Update
  {
    id: 'portal-update',
    stepNumber: 11,
    title: {
      en: 'CSPDCL National Portal Update',
      hi: 'CSPDCL नेशनल पोर्टल अपडेट (PM Surya Ghar)',
    },
    shortLabel: {
      en: 'Portal Update',
      hi: 'पोर्टल अपडेट',
    },
    group: 'CSPDCL Process',
    path: '/portal-update',
    iconName: 'FileText',
    badge: {
      en: 'Stage 10 · 2 Working Days SLA',
      hi: 'चरण 10 · 2 कार्यदिवस की समय-सीमा',
    },
    purpose: {
      en: 'Synchronizes QC-passed rooftop installation records to the official CSPDCL Discom Portal and national PM Surya Ghar portal. Uploads verified serial numbers, equipment makes, geotagged photographs, and records the government application acknowledgment number within 2 working days.',
      hi: 'QC-पास रूफटॉप स्थापना रिकॉर्ड्स को आधिकारिक CSPDCL डिस्कॉम पोर्टल और राष्ट्रीय पीएम सूर्य घर पोर्टल पर सिंक करता है। सत्यापित सीरियल नंबर, उपकरण मेक, तस्वीरें अपलोड करता है और 2 कार्यदिवसों में पावती नंबर दर्ज करता है।',
    },
    whenToOpen: {
      en: 'Immediately upon QC acceptance of an installation, with an internal SLA of 2 working days.',
      hi: 'स्थापना के QC स्वीकृत होते ही, 2 कार्यदिवसों की आंतरिक समय-सीमा के साथ।',
    },
    whoFillsIt: {
      en: 'Portal Sync Operator or Discom Liaison Executive.',
      hi: 'पोर्टल सिंक ऑपरेटर अथवा डिस्कॉम लाइजनिंग एग्जीक्यूटिव।',
    },
    dataSourceSummary: {
      en: 'QC-passed beneficiary records, verified module and inverter serials, and CSPDCL Portal Application Reference numbers.',
      hi: 'QC-पास हितग्राही रिकॉर्ड्स, सत्यापित सीरियल नंबर, और CSPDCL पोर्टल आवेदन संदर्भ संख्या।',
    },
    howToFillSummary: {
      en: 'Open site in Portal Queue, log in to CSPDCL online portal, paste verified serial numbers and upload site photos, obtain the online submission acknowledgment number, enter it into the form, and click "Mark Portal Updated".',
      hi: 'पोर्टल कतार से साइट खोलें, CSPDCL ऑनलाइन पोर्टल पर लॉगिन करें, सीरियल नंबर व तस्वीरें अपलोड करें, ऑनलाइन सबमिशन पावती नंबर प्राप्त कर फॉर्म में दर्ज करें, और "Mark Portal Updated" पर क्लिक करें।',
    },
    exampleSummary: {
      en: 'Uploading Consumer PM-2582152 to CSPDCL portal. Portal acknowledgment No. CSPDCL/SOLAR/2026/88412 generated. Status updated to "Portal Submitted".',
      hi: 'उपभोक्ता PM-2582152 को पोर्टल पर अपलोड करना। पावती No. CSPDCL/SOLAR/2026/88412 प्राप्त हुआ। स्थिति "Portal Submitted" में बदली।',
    },
    documentSourceSummary: {
      en: 'CSPDCL PM Surya Ghar Online Portal Submission Slip and System Generated Acknowledgment PDF.',
      hi: 'CSPDCL पीएम सूर्य घर ऑनलाइन पोर्टल सबमिशन स्लिप और सिस्टम जनरेटेड पावती पीडीएफ।',
    },
    dependency: {
      en: 'Requires site to be officially marked "QC Passed" in the QC module.',
      hi: 'QC मॉड्यूल में साइट का "QC Passed" होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'CSPDCL circle and division engineers receive automated system notification to schedule physical joint inspection and meter testing.',
      hi: 'CSPDCL के डिवीजन इंजीनियरों को संयुक्त निरीक्षण और मीटर टेस्टिंग तय करने हेतु सिस्टम से स्वतः सूचना जाती है।',
    },
    nextAction: {
      en: 'Proceed to JCR Status (/jcr-status) and Commissioning (/commissioning) to coordinate Discom field inspection.',
      hi: 'डिस्कॉम फील्ड निरीक्षण के समन्वय हेतु JCR Status (/jcr-status) और Commissioning (/commissioning) पर जाएं।',
    },
    formModalName: {
      en: 'Record Portal Submission Form',
      hi: 'पोर्टल सबमिशन रिकॉर्ड फॉर्म',
    },
    keyActionButtons: [
      {
        label: 'Record Portal Update',
        action: { en: 'Opens modal to enter government portal submission acknowledgment details.', hi: 'सरकारी पोर्टल सबमिशन पावती विवरण दर्ज करने का फॉर्म खोलता है।' },
        location: { en: 'Portal queue table row action', hi: 'पोर्टल कतार तालिका पंक्ति एक्शन' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'CSPDCL Portal Acknowledgment Slip', hi: 'CSPDCL पोर्टल पावती रसीद' },
        badge: 'Government Web Receipt',
        description: {
          en: 'Computer-generated acknowledgment receipt showing Application Number, Consumer BP, Date of Online Submission, and Pending Sub-division.',
          hi: 'कंप्यूटर जनरेटेड पावती रसीद जिसमें आवेदन संख्या, उपभोक्ता बीपी, सबमिशन तिथि और संबंधित उप-संभाग दर्ज होता है।',
        },
        relevantFields: ['Portal Application No', 'Portal Submission Date', 'Discom Division', 'Current Status'],
        sampleReference: 'ACK-CSPDCL-PM-2582152.pdf',
      },
    ],
    formFields: [
      {
        name: 'portalApplicationNo',
        label: { en: 'Portal Application / Acknowledgment Number', hi: 'पोर्टल आवेदन / पावती क्रमांक' },
        meaning: { en: 'Official reference number generated by the CSPDCL online system upon successful form upload.', hi: 'सफल फॉर्म अपलोड पर CSPDCL ऑनलाइन सिस्टम द्वारा जारी संदर्भ संख्या।' },
        whyRequired: { en: 'Crucial tracking reference cited in all subsequent correspondence with CSPDCL Junior Engineers (JE).', hi: 'CSPDCL कनिष्ठ अभियंता (JE) के साथ पत्राचार और संयुक्त निरीक्षण तय करने हेतु आवश्यक।' },
        whereToFind: { en: 'Top banner of the CSPDCL portal confirmation screen.', hi: 'CSPDCL पोर्टल सबमिशन स्क्रीन के शीर्ष बैनर पर।' },
        howToFill: { en: 'Copy exact alphanumeric string from the government portal.', hi: 'सरकारी पोर्टल से सटीक कोड कॉपी करके यहाँ दर्ज करें।' },
        sampleValue: 'CSPDCL/SOLAR/2026/88412',
        required: true,
        commonMistakes: { en: 'Entering internal system ID instead of government portal acknowledgment number.', hi: 'सरकारी पावती नंबर के स्थान पर सॉफ्टवेयर की आंतरिक आईडी भर देना।' },
      },
      {
        name: 'portalSubmittedDate',
        label: { en: 'Portal Submission Date', hi: 'पोर्टल सबमिशन तिथि' },
        meaning: { en: 'The date on which data and photos were successfully submitted online.', hi: 'वह तारीख जिस दिन ऑनलाइन डेटा और तस्वीरें सफलतापूर्वक जमा की गईं।' },
        whyRequired: { en: 'Calculates the 5-working-day discom inspection SLA (Annexure G).', hi: 'डिस्कॉम निरीक्षण की 5 कार्यदिवस की समय-सीमा (परिशिष्ट G) की गणना हेतु।' },
        whereToFind: { en: 'Date stamped on the government portal acknowledgment receipt.', hi: 'सरकारी पावती रसीद पर अंकित तारीख से।' },
        howToFill: { en: 'Select date using date picker.', hi: 'कैलेंडर से सही तारीख चुनें।' },
        sampleValue: '2026-02-18',
        required: true,
        commonMistakes: { en: 'Backdating or forward-dating the submission record.', hi: 'वास्तविक तिथि से अलग आगे या पीछे की तारीख डालना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Recording Portal Submission for Site PM-2582152',
        hi: 'साइट PM-2582152 के लिए पोर्टल सबमिशन दर्ज करना',
      },
      scenario: {
        en: 'Portal Operator completes upload on CSPDCL portal for site PM-2582152, receives Acknowledgment No. CSPDCL/SOLAR/2026/88412, and attaches the screenshot.',
        hi: 'पोर्टल ऑपरेटर ने CSPDCL पोर्टल पर साइट PM-2582152 का कार्य पूर्ण किया, पावती No. CSPDCL/SOLAR/2026/88412 प्राप्त की और स्क्रीनशॉट संलग्न किया।',
      },
      stepByStep: [
        { en: 'Open Portal Update module -> find consumer "PM-2582152".', hi: 'Portal Update मॉड्यूल खोलें -> उपभोक्ता "PM-2582152" खोजें।' },
        { en: 'Click "Record Portal Update" action on the row.', hi: 'पंक्ति में "Record Portal Update" पर क्लिक करें।' },
        { en: 'Enter Portal Ref "CSPDCL/SOLAR/2026/88412" and select Submission Date "2026-02-18".', hi: 'पोर्टल संदर्भ "CSPDCL/SOLAR/2026/88412" और तिथि "2026-02-18" भरें।' },
        { en: 'Upload the portal acknowledgment PDF.', hi: 'पोर्टल पावती रसीद की पीडीएफ अपलोड करें।' },
        { en: 'Click "Save Record". Status updates to "Portal Updated".', hi: '"Save Record" दबाएं। स्थिति "Portal Updated" हो जाती है।' },
      ],
      explanation: {
        en: 'Recording portal submission triggers the statutory clock for CSPDCL field officers to carry out net meter inspection.',
        hi: 'पोर्टल सबमिशन दर्ज होने से CSPDCL अधिकारियों द्वारा नेट मीटर निरीक्षण की कानूनी समय-सीमा शुरू होती है।'
      },
      systemImpact: {
        en: 'The site transitions to the CSPDCL Process stage, ready for JCR and commissioning.',
        hi: 'साइट CSPDCL प्रोसेस चरण में पहुँच जाती है और JCR व कमीशनिंग हेतु तैयार होती है।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Filter Ready Sites', hi: 'तैयार साइट्स देखें' },
        instruction: { en: 'Locate QC-passed sites awaiting portal upload.', hi: 'पोर्टल अपलोड की प्रतीक्षा कर रही QC-पास साइट्स खोजें।' },
      },
      {
        step: 2,
        title: { en: 'Submit on Government Portal', hi: 'सरकारी पोर्टल पर सबमिट करें' },
        instruction: { en: 'Log in to CSPDCL portal, fill consumer technical details, and upload photos.', hi: 'CSPDCL पोर्टल पर लॉगिन कर तकनीकी विवरण भरें और तस्वीरें लगाएं।' },
      },
      {
        step: 3,
        title: { en: 'Capture Acknowledgment Number', hi: 'पावती क्रमांक दर्ज करें' },
        instruction: { en: 'Enter the online acknowledgment number into SuryaSetu and attach confirmation slip.', hi: 'SuryaSetu में ऑनलाइन पावती नंबर दर्ज करें और रसीद संलग्न करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Site status moves to "Portal Updated — Awaiting Inspection".', hi: 'साइट स्थिति "Portal Updated — Awaiting Inspection" में बदल जाती है।' },
      { en: '5-working-day discom inspection clock starts running.', hi: 'डिस्कॉम निरीक्षण की 5 कार्यदिवस की समय-सीमा शुरू हो जाती है।' },
    ],
    nextModule: {
      name: 'JCR Status',
      path: '/jcr-status',
      reason: {
        en: 'To track the Joint Commissioning Report (JCR) execution with CSPDCL Junior Engineers.',
        hi: 'CSPDCL कनिष्ठ अभियंता के साथ संयुक्त कमीशनिंग रिपोर्ट (JCR) निष्पादन ट्रैक करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Mismatch between panel serials entered on the portal vs physical serials scanned on site.', hi: 'पोर्टल पर दर्ज सीरियल और साइट पर लगे भौतिक सीरियल में अंतर होना।' },
        impact: { en: 'CSPDCL Junior Engineer refuses to sign the Joint Commissioning Report (JCR).', hi: 'CSPDCL कनिष्ठ अभियंता संयुक्त कमीशनिंग रिपोर्ट (JCR) पर हस्ताक्षर करने से मना कर देते हैं।' },
        solution: { en: 'Always copy serial numbers directly from the SuryaSetu verified QC table into the portal.', hi: 'हमेशा SuryaSetu के सत्यापित QC टेबल से ही सीरियल नंबर कॉपी करके पोर्टल में डालें।' },
      },
    ],
    proTips: [
      { en: 'Export the batch CSV from SuryaSetu to copy-paste multiple consumer serials efficiently into the government portal.', hi: 'सरकारी पोर्टल में तेजी से भरने के लिए SuryaSetu से बैच CSV निर्यात कर उपयोग करें।' },
    ],
  },

  // 12. JCR Status
  {
    id: 'jcr-status',
    stepNumber: 12,
    title: {
      en: 'Joint Commissioning Report (JCR) Tracking',
      hi: 'संयुक्त कमीशनिंग रिपोर्ट (JCR) ट्रैकिंग',
    },
    shortLabel: {
      en: 'JCR Status',
      hi: 'JCR स्थिति',
    },
    group: 'CSPDCL Process',
    path: '/jcr-status',
    iconName: 'ClipboardCheck',
    badge: {
      en: 'Stage 11 · Tripartite Discom Document',
      hi: 'चरण 11 · त्रिपक्षीय डिस्कॉम दस्तावेज़',
    },
    purpose: {
      en: 'Tracks the execution, physical signing, and verification of the Joint Commissioning Report (JCR)—the tripartite legal document signed by the Consumer, Installation Partner Engineer, and the CSPDCL Junior Engineer (JE / AE) certifying grid synchronization and net meter testing.',
      hi: 'संयुक्त कमीशनिंग रिपोर्ट (JCR) के निष्पादन, भौतिक हस्ताक्षर और सत्यापन को ट्रैक करता है—यह उपभोक्ता, पार्टनर इंजीनियर और CSPDCL कनिष्ठ अभियंता (JE/AE) द्वारा हस्ताक्षरित त्रिपक्षीय कानूनी दस्तावेज़ है जो ग्रिड सिंक्रोनाइज़ेशन और नेट मीटर परीक्षण को प्रमाणित करता है।',
    },
    whenToOpen: {
      en: 'Following portal update, during the coordination and execution of physical site inspections with CSPDCL distribution sub-division engineers.',
      hi: 'पोर्टल अपडेट के बाद, CSPDCL विद्युत उप-संभाग इंजीनियरों के साथ भौतिक निरीक्षण के समन्वय और निष्पादन के दौरान।',
    },
    whoFillsIt: {
      en: 'Liaison Officer, District Field Supervisor, or Project Coordinator.',
      hi: 'लाइजनिंग अधिकारी, जिला फील्ड सुपरवाइजर अथवा प्रोजेक्ट कोऑर्डिनेटर।',
    },
    dataSourceSummary: {
      en: 'Hardcopy Joint Commissioning Report signed on-site with official CSPDCL sub-division round seal and meter test card readings.',
      hi: 'CSPDCL उप-संभाग की आधिकारिक गोल सील और मीटर टेस्ट कार्ड रीडिंग सहित साइट पर हस्ताक्षरित हार्डकॉपी JCR।',
    },
    howToFillSummary: {
      en: 'Select consumer site, enter JCR Number, Date of Joint Inspection, CSPDCL Officer Name & Designation, Net Meter Make & Serial Number, upload the signed JCR PDF, and mark status as "JCR Signed".',
      hi: 'उपभोक्ता साइट चुनें, JCR नंबर, निरीक्षण तिथि, CSPDCL अधिकारी का नाम व पद, नेट मीटर मेक व सीरियल नंबर भरें, हस्ताक्षरित JCR पीडीएफ अपलोड करें और "JCR Signed" चुनें।',
    },
    exampleSummary: {
      en: 'Recording JCR No. JCR-DURG-2026-0814 signed on 21-Feb-2026 by Er. K. Sharma (AE CSPDCL Durg) with bi-directional net meter serial GEN-881920.',
      hi: 'इंजी. के. शर्मा (सहायक अभियंता, CSPDCL दुर्ग) द्वारा 21-फरवरी-2026 को हस्ताक्षरित JCR No. JCR-DURG-2026-0814 और नेट मीटर GEN-881920 दर्ज करना।',
    },
    documentSourceSummary: {
      en: 'Physical 3-page Tripartite JCR Document on green ledger paper bearing signatures of Consumer, Vendor, and CSPDCL AE/JE with Discom seal.',
      hi: 'उपभोक्ता, वेंडर और CSPDCL सहायक/कनिष्ठ अभियंता के हस्ताक्षर व डिस्कॉम सील युक्त हरे लेजर पेपर पर 3-पेज का मूल JCR दस्तावेज़।',
    },
    dependency: {
      en: 'Requires site to be in "Portal Updated" stage.',
      hi: 'साइट का "Portal Updated" चरण में होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'Site completes technical grid synchronization verification. Unblocks formal commissioning certificate issuance and billing docket preparation.',
      hi: 'साइट का तकनीकी ग्रिड परीक्षण पूर्ण हो जाता है। औपचारिक कमीशनिंग प्रमाणपत्र और बिलिंग डॉकेट का मार्ग प्रशस्त होता है।',
    },
    nextAction: {
      en: 'Proceed to Inspection & Commissioning (/commissioning) to record final energization and close out the lot 30-day clock.',
      hi: 'अंतिम ग्रिड चालू करने और लॉट की 30-दिवसीय समय-सीमा पूर्ण करने के लिए Inspection & Commissioning (/commissioning) पर जाएं।',
    },
    formModalName: {
      en: 'Record Signed JCR & Net Meter Details',
      hi: 'हस्ताक्षरित JCR एवं नेट मीटर विवरण दर्ज करें',
    },
    keyActionButtons: [
      {
        label: 'Record JCR',
        action: { en: 'Opens modal to record JCR signing date, net meter details, and upload signed PDF.', hi: 'JCR हस्ताक्षर तिथि, नेट मीटर विवरण और हस्ताक्षरित पीडीएफ अपलोड करने का फॉर्म खोलता है।' },
        location: { en: 'JCR table row action', hi: 'JCR तालिका पंक्ति एक्शन' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'Signed Joint Commissioning Report (JCR)', hi: 'हस्ताक्षरित संयुक्त कमीशनिंग रिपोर्ट (JCR)' },
        badge: 'Discom Statutory Document',
        description: {
          en: 'Tripartite document certifying grid synchronization, anti-islanding protection test, and bi-directional meter parameters.',
          hi: 'ग्रिड सिंक्रोनाइज़ेशन, एंटी-आइसलैंडिंग सुरक्षा और बाई-डायरेक्शनल मीटर मापदंडों को प्रमाणित करने वाला त्रिपक्षीय दस्तावेज़।',
        },
        relevantFields: ['JCR Number', 'Inspection Date', 'CSPDCL Officer Name', 'Net Meter Serial', 'Initial Meter Readings'],
        sampleReference: 'Signed_JCR_PM2582152.pdf',
      },
    ],
    formFields: [
      {
        name: 'jcrNumber',
        label: { en: 'JCR Number', hi: 'JCR क्रमांक (JCR Number)' },
        meaning: { en: 'Unique folio/memo number assigned to the JCR by the CSPDCL sub-division.', hi: 'CSPDCL उप-संभाग द्वारा JCR को दिया गया विशिष्ट क्रमांक।' },
        whyRequired: { en: 'Primary reference required by CSPDCL accounts department to release subsidy and contractor invoices.', hi: 'CSPDCL लेखा विभाग द्वारा बिल और सब्सिडी भुगतान जारी करने हेतु मुख्य संदर्भ।' },
        whereToFind: { en: 'Top right corner of the physical JCR sheet.', hi: 'मूल JCR प्रपत्र के शीर्ष दाईं ओर।' },
        howToFill: { en: 'Type exact string stamped on the physical paper.', hi: 'हार्डकॉपी पर लिखा पूरा क्रमांक दर्ज करें।' },
        sampleValue: 'JCR-DURG-2026-0814',
        required: true,
        commonMistakes: { en: 'Leaving JCR number blank or writing "Pending".', hi: 'JCR नंबर खाली छोड़ना या "Pending" लिख देना।' },
      },
      {
        name: 'netMeterSerial',
        label: { en: 'Bi-Directional Net Meter Serial Number', hi: 'बाई-डायरेक्शनल नेट मीटर सीरियल नंबर' },
        meaning: { en: 'Serial number of the newly installed Discom bi-directional energy meter.', hi: 'विद्युत वितरण कंपनी द्वारा लगाए गए नए बाई-डायरेक्शनल मीटर का सीरियल नंबर।' },
        whyRequired: { en: 'Verifies replacement of consumer unidirectional meter with solar net meter.', hi: 'पुराने मीटर के स्थान पर सोलर नेट मीटर लगने की पुष्टि के लिए।' },
        whereToFind: { en: 'Nameplate of the newly sealed net meter and test card sheet.', hi: 'नए सील किए गए नेट मीटर की नेमप्लेट और टेस्ट कार्ड से।' },
        howToFill: { en: 'Enter exact meter serial as recorded on the JCR.', hi: 'JCR पर लिखे अनुसार सटीक मीटर सीरियल दर्ज करें।' },
        sampleValue: 'GEN-881920',
        required: true,
        commonMistakes: { en: 'Recording the old consumer meter number instead of the new net meter.', hi: 'नए नेट मीटर के स्थान पर पुराना मीटर नंबर लिख देना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Recording Signed JCR for Consumer PM-2582152',
        hi: 'उपभोक्ता PM-2582152 के लिए हस्ताक्षरित JCR दर्ज करना',
      },
      scenario: {
        en: 'Liaison Officer attends joint inspection with CSPDCL Assistant Engineer. The tripartite JCR is signed, sealed with sub-division stamp, and net meter GEN-881920 is energized.',
        hi: 'लाइजनिंग अधिकारी CSPDCL सहायक अभियंता के साथ संयुक्त निरीक्षण में शामिल हुए। त्रिपक्षीय JCR पर हस्ताक्षर हुए, सील लगी और नेट मीटर GEN-881920 चालू हुआ।',
      },
      stepByStep: [
        { en: 'Open JCR Status module -> search consumer "PM-2582152".', hi: 'JCR Status खोलें -> उपभोक्ता "PM-2582152" खोजें।' },
        { en: 'Click "Record JCR" on the row.', hi: 'पंक्ति में "Record JCR" पर क्लिक करें।' },
        { en: 'Enter JCR Number "JCR-DURG-2026-0814", Inspection Date "2026-02-21".', hi: 'JCR नंबर "JCR-DURG-2026-0814", निरीक्षण तिथि "2026-02-21" भरें।' },
        { en: 'Enter CSPDCL Officer "Er. K. Sharma (AE)", Net Meter Serial "GEN-881920".', hi: 'अधिकारी "Er. K. Sharma (AE)", नेट मीटर "GEN-881920" भरें।' },
        { en: 'Upload scanned high-resolution copy of signed 3-page JCR.', hi: 'हस्ताक्षरित 3-पेज JCR की साफ स्कैन पीडीएफ अपलोड करें।' },
        { en: 'Click "Save JCR". Status displays "JCR Signed".', hi: '"Save JCR" दबाएं। स्थिति "JCR Signed" दिखेगी।' },
      ],
      explanation: {
        en: 'Signed JCR is the core statutory document proving that the solar plant has synchronized with the grid.',
        hi: 'हस्ताक्षरित JCR वह मूल कानूनी दस्तावेज़ है जो प्रमाणित करता है कि सोलर प्लांट ग्रिड से जुड़ चुका है।'
      },
      systemImpact: {
        en: 'Site clears the technical inspection gate and is immediately queued for final commissioning certificate.',
        hi: 'साइट तकनीकी निरीक्षण गेट को पार कर अंतिम कमीशनिंग प्रमाणपत्र हेतु तैयार हो जाती है।',
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Locate Inspected Site', hi: 'निरीक्षित साइट खोजें' },
        instruction: { en: 'Find site with completed CSPDCL joint field visit.', hi: 'वह साइट खोजें जिसका CSPDCL फील्ड दौरा पूरा हो चुका है।' },
      },
      {
        step: 2,
        title: { en: 'Input Meter and Officer Data', hi: 'मीटर और अधिकारी डेटा भरें' },
        instruction: { en: 'Enter JCR memo number, officer designation, and net meter serial number.', hi: 'JCR मेमो नंबर, अधिकारी का पद और नेट मीटर का सीरियल दर्ज करें।' },
      },
      {
        step: 3,
        title: { en: 'Upload Signed Document', hi: 'हस्ताक्षरित दस्तावेज़ अपलोड करें' },
        instruction: { en: 'Attach color PDF scan showing all 3 signatures and Discom seal.', hi: 'तीनों हस्ताक्षर और डिस्कॉम सील दर्शाने वाली रंगीन पीडीएफ संलग्न करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'JCR details are locked and permanently linked to the consumer docket.', hi: 'JCR विवरण लॉक होकर हमेशा के लिए उपभोक्ता डॉकेट से जुड़ जाते हैं।' },
      { en: 'Site status advances to Commissioning module.', hi: 'साइट स्थिति Commissioning मॉड्यूल में आगे बढ़ जाती है।' },
    ],
    nextModule: {
      name: 'Inspection & Commissioning',
      path: '/commissioning',
      reason: {
        en: 'To record the final commissioning certificate and close out the lot 30-day timeline.',
        hi: 'अंतिम कमीशनिंग प्रमाणपत्र दर्ज करने और लॉट की 30 दिवसीय समय-सीमा पूर्ण करने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Uploading JCR without official CSPDCL sub-division seal or missing AE counter-signature.', hi: 'CSPDCL उप-संभाग की सील के बिना या सहायक अभियंता (AE) के हस्ताक्षर के बिना JCR अपलोड करना।' },
        impact: { en: 'CSPDCL corporate accounts rejects the billing docket during invoice processing.', hi: 'बिलिंग के समय CSPDCL कॉर्पोरेट लेखा विभाग डॉकेट को खारिज कर देता है।' },
        solution: { en: 'Verify that all 3 parties have signed and the round sub-division seal is clearly legible before uploading.', hi: 'अपलोड करने से पहले जांचें कि तीनों पक्षों के हस्ताक्षर और गोल सील पूरी तरह स्पष्ट हों।' },
      },
    ],
    proTips: [
      { en: 'Always take a clear close-up photograph of the newly installed net meter display showing 000000 initial reading alongside the JCR paper.', hi: 'JCR पेपर के साथ नए लगे नेट मीटर की 000000 प्रारंभिक रीडिंग की भी स्पष्ट फोटो अवश्य लें।' },
    ],
  },

  // 13. Inspection & Commissioning
  {
    id: 'commissioning',
    stepNumber: 13,
    title: {
      en: 'Grid Synchronization & Commissioning',
      hi: 'ग्रिड सिंक्रोनाइज़ेशन एवं कमीशनिंग (Commissioning)',
    },
    shortLabel: {
      en: 'Inspection & Commissioning',
      hi: 'निरीक्षण एवं कमीशनिंग',
    },
    group: 'CSPDCL Process',
    path: '/commissioning',
    iconName: 'PackageCheck',
    badge: {
      en: 'Stage 12 · 30-Day Clock Completion',
      hi: 'चरण 12 · 30-दिवसीय क्लॉक पूर्णता',
    },
    purpose: {
      en: 'Formally certifies complete operational energization of the solar rooftop plant and stops the 30-day legal countdown clock. Records the official Commissioning Certificate issued by the CSPDCL Executive Engineer (EE), establishing the baseline date for 5-year CMC warranty and vendor milestone billing.',
      hi: 'सोलर रूफटॉप प्लांट के पूर्ण चालू होने को आधिकारिक रूप से प्रमाणित करता है और 30-दिवसीय कानूनी उलटी गिनती को रोकता है। CSPDCL कार्यपालन अभियंता (EE) द्वारा जारी कमीशनिंग प्रमाणपत्र दर्ज करता है, जो 5 वर्षीय CMC वारंटी और बिलिंग का आधार है।',
    },
    whenToOpen: {
      en: 'Immediately upon grid synchronization and issuance of the official CSPDCL Commissioning Certificate (target before Day 30).',
      hi: 'ग्रिड सिंक्रोनाइज़ेशन और आधिकारिक CSPDCL कमीशनिंग प्रमाणपत्र प्राप्त होते ही (दिन 30 से पहले)।',
    },
    whoFillsIt: {
      en: 'Project Coordinator, Liaison Manager, or Project Head.',
      hi: 'प्रोजेक्ट कोऑर्डिनेटर, लाइजनिंग मैनेजर अथवा प्रोजेक्ट हेड।',
    },
    dataSourceSummary: {
      en: 'Signed Commissioning Certificate issued by CSPDCL Circle/Division office, Net meter energization report, and live inverter cloud telemetry data.',
      hi: 'CSPDCL कार्यालय द्वारा जारी हस्ताक्षरित कमीशनिंग प्रमाणपत्र, मीटर ऊर्जीकरण रिपोर्ट, और इन्वर्टर का लाइव क्लाउड डेटा।',
    },
    howToFillSummary: {
      en: 'Open site in Commissioning queue, record official Commissioning Date, upload the CSPDCL Commissioning Certificate PDF, verify initial import/export meter readings, and click "Confirm Commissioned".',
      hi: 'कतार से साइट खोलें, आधिकारिक कमीशनिंग तिथि भरें, CSPDCL कमीशनिंग प्रमाणपत्र की पीडीएफ अपलोड करें, प्रारंभिक मीटर रीडिंग दर्ज करें और "Confirm Commissioned" पर क्लिक करें।',
    },
    exampleSummary: {
      en: 'Commissioning Consumer PM-2582152 on Day 24 (24-Feb-2026). Clock stops 6 days before Day 30 deadline with zero LD liability.',
      hi: 'उपभोक्ता PM-2582152 को 24वें दिन (24-फरवरी-2026) कमीशन करना। 30 दिन की सीमा से 6 दिन पहले समय-सीमा पूरी, शून्य पेनल्टी।',
    },
    documentSourceSummary: {
      en: 'Official CSPDCL Solar Commissioning Certificate on Discom letterhead signed by Executive Engineer (O&M).',
      hi: 'CSPDCL के लेटरहेड पर कार्यपालन अभियंता द्वारा हस्ताक्षरित आधिकारिक सोलर कमीशनिंग प्रमाणपत्र।',
    },
    dependency: {
      en: 'Requires signed JCR recorded in JCR Status module.',
      hi: 'JCR Status मॉड्यूल में हस्ताक्षरित JCR दर्ज होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'The site 30-day countdown clock officially stops. Site is marked "Commissioned". When all sites in a lot are commissioned, the lot locks for billing.',
      hi: '30-दिवसीय उलटी गिनती आधिकारिक तौर पर रुक जाती है। साइट "Commissioned" हो जाती है। लॉट की सभी साइटें पूरी होने पर लॉट बिलिंग हेतु तैयार हो जाता है।',
    },
    nextAction: {
      en: 'Navigate to Lot Docket & Billing (/invoicing) to bundle all site certificates and raise the contract invoice to CSPDCL.',
      hi: 'सभी साइट प्रमाणपत्रों को संकलित करने और CSPDCL को इनवॉइस भेजने के लिए Lot Docket & Billing (/invoicing) पर जाएं।',
    },
    formModalName: {
      en: 'Confirm Site Commissioning Form',
      hi: 'साइट कमीशनिंग पुष्टि फॉर्म',
    },
    keyActionButtons: [
      {
        label: 'Confirm Commissioned',
        action: { en: 'Stops the 30-day clock and officially marks the site commissioned.', hi: '30-दिवसीय समय-सीमा को रोकता है और साइट को आधिकारिक तौर पर कमीशन घोषित करता है।' },
        location: { en: 'Commissioning modal footer', hi: 'कमीशनिंग फॉर्म फुटर' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'CSPDCL Commissioning Certificate', hi: 'CSPDCL कमीशनिंग प्रमाणपत्र' },
        badge: 'Official Completion Certificate',
        description: {
          en: 'Final statutory certificate signed by Executive Engineer certifying the plant is commissioned and feeding solar electricity into the grid.',
          hi: 'कार्यपालन अभियंता द्वारा हस्ताक्षरित अंतिम कानूनी प्रमाणपत्र जो प्रमाणित करता है कि प्लांट ग्रिड में बिजली भेज रहा है।',
        },
        relevantFields: ['Commissioning Date', 'Certificate No', 'EE Signature', 'Initial Export Reading'],
        sampleReference: 'COMM-CERT-CSPDCL-2026-991',
      },
    ],
    formFields: [
      {
        name: 'commissioningDate',
        label: { en: 'Commissioning Date', hi: 'कमीशनिंग तिथि' },
        meaning: { en: 'Official legal date on which the plant successfully exported power to the CSPDCL grid.', hi: 'आधिकारिक कानूनी तारीख जिस दिन प्लांट ने पहली बार ग्रिड में बिजली भेजी।' },
        whyRequired: { en: 'Crucial milestone that stops the LD penalty clock and initiates the 5-year CMC warranty clock.', hi: 'पेनल्टी रोकने और 5 वर्षीय CMC वारंटी शुरू करने वाली सबसे महत्वपूर्ण तारीख।' },
        whereToFind: { en: 'Date stamped on the CSPDCL Commissioning Certificate.', hi: 'CSPDCL कमीशनिंग प्रमाणपत्र पर अंकित तारीख से।' },
        howToFill: { en: 'Select date using date picker.', hi: 'कैलेंडर से सही तारीख चुनें।' },
        sampleValue: '2026-02-24',
        required: true,
        commonMistakes: { en: 'Entering the physical installation date instead of the net meter energization date.', hi: 'मीटर चालू होने की तारीख के स्थान पर केवल उपकरण लगने का दिन दर्ज करना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Achieving Site Commissioning on Day 24 with Zero LD Penalty',
        hi: 'शून्य पेनल्टी के साथ 24वें दिन साइट कमीशनिंग पूर्ण करना',
      },
      scenario: {
        en: 'Lot 1 (allotted 01-Feb-2026, due 03-Mar-2026) has site PM-2582152 commissioned on 24-Feb-2026. The 30-day clock stops on Day 24, successfully avoiding any liquidated damages.',
        hi: 'लॉट 1 (आवंटन 01-फरवरी, अंतिम तिथि 03-मार्च) की साइट PM-2582152 को 24-फरवरी को कमीशन किया गया। 24वें दिन क्लॉक रुक गई और पेनल्टी से पूर्ण बचाव हुआ।',
      },
      stepByStep: [
        { en: 'Open Commissioning module -> select consumer "PM-2582152".', hi: 'Commissioning मॉड्यूल खोलें -> उपभोक्ता "PM-2582152" चुनें।' },
        { en: 'Click "Confirm Commissioned" button on the table row.', hi: 'तालिका पंक्ति पर "Confirm Commissioned" बटन दबाएं।' },
        { en: 'Select Commissioning Date "2026-02-24".', hi: 'कमीशनिंग तिथि "2026-02-24" चुनें।' },
        { en: 'Upload CSPDCL Commissioning Certificate PDF (signed by EE).', hi: 'कार्यपालन अभियंता द्वारा हस्ताक्षरित कमीशनिंग प्रमाणपत्र पीडीएफ अपलोड करें।' },
        { en: 'Click "Save Commissioning". Site displays green badge "Commissioned".', hi: '"Save Commissioning" दबाएं। साइट पर हरा बैज "Commissioned" दिखेगा।' },
      ],
      explanation: {
        en: 'Commissioning locks the technical stage and frees the consumer record for inclusion in the CSPDCL billing docket.',
        hi: 'कमीशनिंग तकनीकी कार्य को पूर्ण कर उपभोक्ता रिकॉर्ड को बिलिंग डॉकेट में शामिल करने हेतु तैयार करती है।'
      },
      systemImpact: {
        en: 'The lot commissioned site counter increments. When 100% of sites are commissioned, the lot moves to Invoicing.',
        hi: 'लॉट के कमीशन साइट काउंटर में वृद्धि होती है। सभी साइटें पूर्ण होते ही लॉट Invoicing में चला जाता है।'
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Locate JCR-Signed Sites', hi: 'JCR-हस्ताक्षरित साइट्स खोजें' },
        instruction: { en: 'Check sites that have completed joint discom meter testing.', hi: 'वे साइट्स देखें जिनका मीटर परीक्षण पूर्ण हो चुका है।' },
      },
      {
        step: 2,
        title: { en: 'Attach Commissioning Certificate', hi: 'कमीशनिंग प्रमाणपत्र संलग्न करें' },
        instruction: { en: 'Upload scanned copy of the official Discom commissioning certificate.', hi: 'आधिकारिक डिस्कॉम कमीशनिंग प्रमाणपत्र की स्कैन प्रति अपलोड करें।' },
      },
      {
        step: 3,
        title: { en: 'Confirm and Lock', hi: 'पुष्टि करें और लॉक करें' },
        instruction: { en: 'Confirm commissioning to officially stop the 30-day delivery countdown clock.', hi: '30-दिवसीय समय-सीमा को समाप्त करने हेतु कमीशनिंग की पुष्टि करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Site status updates to "Commissioned". LD exposure calculation drops to zero.', hi: 'साइट स्थिति "Commissioned" हो जाती है। पेनल्टी (LD) जोखिम शून्य हो जाता है।' },
      { en: '5-year CMC maintenance clock automatically begins from this commissioning date.', hi: 'इस तिथि से 5-वर्षीय CMC रखरखाव समय-सीमा स्वतः शुरू हो जाती है।' },
    ],
    nextModule: {
      name: 'Lot Docket & Billing',
      path: '/invoicing',
      reason: {
        en: 'To generate the comprehensive billing docket and raise the tax invoice to CSPDCL.',
        hi: 'संपूर्ण बिलिंग डॉकेट तैयार करने और CSPDCL को टैक्स इनवॉइस भेजने के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Delaying certificate upload until days after actual grid energization.', hi: 'ग्रिड चालू होने के कई दिनों बाद तक प्रमाणपत्र अपलोड करने में देरी करना।' },
        impact: { en: 'System clock continues counting, falsely reporting the lot as overdue or subject to LD.', hi: 'सिस्टम क्लॉक चलती रहती है, जिससे लॉट गलत तरीके से विलंबित या पेनल्टी में दिखने लगता है।' },
        solution: { en: 'Record commissioning within 24 hours of receiving the energized meter certificate.', hi: 'प्रमाणपत्र प्राप्त होने के 24 घंटे के भीतर कमीशनिंग दर्ज करें।' },
      },
    ],
    proTips: [
      { en: 'When all sites in a lot are commissioned, immediately export the Lot Commissioning Dossier from the Reports module.', hi: 'लॉट की सभी साइटें कमीशन होते ही Reports मॉड्यूल से लॉट कमीशनिंग डोजियर तुरंत निर्यात करें।' },
    ],
  },

  // 14. Lot Docket & Billing
  {
    id: 'invoicing',
    stepNumber: 14,
    title: {
      en: 'Lot Docket Preparation & CSPDCL Billing',
      hi: 'लॉट डॉकेट निर्माण एवं CSPDCL बिलिंग',
    },
    shortLabel: {
      en: 'Lot Docket & Billing',
      hi: 'लॉट डॉकेट एवं बिलिंग',
    },
    group: 'Billing & Payment',
    path: '/invoicing',
    iconName: 'WalletCards',
    badge: {
      en: 'Stage 13 · Invoice Generation & Docket Submission',
      hi: 'चरण 13 · इनवॉइस निर्माण एवं डॉकेट जमा',
    },
    purpose: {
      en: 'Compiles the exhaustive mandatory CSPDCL Billing Docket per lot: 100% completed surveys, design approvals, delivery challans, inspection reports, signed tripartite JCRs, and commissioning certificates. Generates the commercial Tax Invoice (basic value + 18% GST), tracks submission to CSPDCL Accounts, and monitors the 3-day post-commissioning docket SLA.',
      hi: 'प्रति लॉट अनिवार्य CSPDCL बिलिंग डॉकेट संकलित करता है: सभी सर्वे, डिजाइन स्वीकृति, डिलीवरी चालान, हस्ताक्षरित JCR और कमीशनिंग प्रमाणपत्र। टैक्स इनवॉइस (मूल राशि + 18% GST) बनाता है, CSPDCL लेखा शाखा में डॉकेट जमा ट्रैक करता है, और 3-दिवसीय सबमिशन SLA की निगरानी करता है।',
    },
    whenToOpen: {
      en: 'As soon as 100% of consumer sites in a lot are commissioned, within 3 days of lot commissioning.',
      hi: 'लॉट की शत-प्रतिशत साइट्स कमीशन होते ही, कमीशनिंग के 3 दिनों के भीतर।',
    },
    whoFillsIt: {
      en: 'Billing Specialist, Accounts Officer, or Finance Head.',
      hi: 'बिलिंग विशेषज्ञ, लेखा अधिकारी अथवा वित्त प्रमुख।',
    },
    dataSourceSummary: {
      en: 'All completed site records in the lot, Contract LOA rate card per kW, Tax GST registration, and CSPDCL docket submission guidelines.',
      hi: 'लॉट के सभी पूर्ण साइट रिकॉर्ड्स, अनुबंध LOA की प्रति kW दरें, जीएसटी विवरण, और CSPDCL डॉकेट नियम।',
    },
    howToFillSummary: {
      en: 'Open commissioned lot, verify all billing gate checks show green (Survey, Design, Dispatch, Installation, QC, Portal, JCR, Commissioning), click "Build Docket", enter Tax Invoice Number and Date, print complete PDF docket binder, and record CSPDCL submission inward receipt.',
      hi: 'कमीशन लॉट खोलें, जांचें कि सभी गेट्स हरे हैं, "Build Docket" पर क्लिक करें, इनवॉइस नंबर व तिथि भरें, पीडीएफ डॉकेट प्रिंट करें, और CSPDCL आवक रसीद नंबर दर्ज करें।',
    },
    exampleSummary: {
      en: 'Building Docket for Lot 1 (Raipur, 50 sites, 150 kW). Invoice INV-2026-004 raised for ₹32,50,000 + 18% GST = ₹38,35,000. Submitted to CSPDCL EE Accounts on 26-Feb-2026.',
      hi: 'लॉट 1 (150 kW) का डॉकेट तैयार करना। इनवॉइस INV-2026-004 कुल ₹38,35,000 (टैक्स सहित) का बनाया गया। 26-फरवरी को CSPDCL में जमा किया गया।',
    },
    documentSourceSummary: {
      en: 'Commercial GST Tax Invoice, CSPDCL Docket Checklist, Inward Letter Receipt with Discom diary seal, and Tripartite JCR bundle.',
      hi: 'कमर्शियल जीएसटी टैक्स इनवॉइस, CSPDCL डॉकेट चेकलिस्ट, डिस्कॉम आवक डायरी सील युक्त पत्र, और JCR का पूरा बंडल।',
    },
    dependency: {
      en: 'Requires 100% of sites in the lot to achieve status "Commissioned".',
      hi: 'लॉट की शत-प्रतिशत साइटों का "Commissioned" स्थिति में होना अनिवार्य है।',
    },
    expectedResult: {
      en: 'The formal financial receivable is booked. The 80% first tranche payment clock begins in the Payment Tracker.',
      hi: 'औपचारिक बिल दर्ज हो जाता है। Payment Tracker में 80% प्रथम किश्त भुगतान की समय-सीमा शुरू होती है।',
    },
    nextAction: {
      en: 'Navigate to Payment Tracker (/payment-tracker) to monitor Discom payment clearance and RTGS UTR credits.',
      hi: 'डिस्कॉम भुगतान निकासी और बैंक UTR क्रेडिट की निगरानी के लिए Payment Tracker (/payment-tracker) पर जाएं।',
    },
    formModalName: {
      en: 'Raise Lot Tax Invoice & Docket Submission',
      hi: 'लॉट टैक्स इनवॉइस बनाएं एवं डॉकेट जमा दर्ज करें',
    },
    keyActionButtons: [
      {
        label: 'Build Docket',
        action: { en: 'Compiles all beneficiary records, JCRs, and certificates into a single audited PDF binder.', hi: 'सभी हितग्राही रिकॉर्ड, JCR और प्रमाणपत्रों को एक प्रमाणित पीडीएफ बाइंडर में संकलित करता है।' },
        location: { en: 'Invoicing view lot card', hi: 'इनवॉइसिंग लॉट कार्ड' },
      },
      {
        label: 'Record CSPDCL Submission',
        action: { en: 'Logs the official inward diary number when physical docket is submitted to Discom accounts.', hi: 'डिस्कॉम लेखा शाखा में भौतिक डॉकेट जमा करने पर आधिकारिक आवक डायरी नंबर दर्ज करता है।' },
        location: { en: 'Invoicing table row action', hi: 'इनवॉइसिंग तालिका पंक्ति एक्शन' },
      },
    ],
    dataSources: [
      {
        docName: { en: 'CSPDCL Inward Acknowledgment Receipt', hi: 'CSPDCL आवक पावती रसीद' },
        badge: 'Discom Office Inward',
        description: {
          en: 'Office copy of invoice bearing the official stamped inward seal, diary number, and signature of CSPDCL Accounts Officer.',
          hi: 'CSPDCL लेखा अधिकारी के हस्ताक्षर, आवक सील और डायरी नंबर युक्त इनवॉइस की कार्यालय प्रति।',
        },
        relevantFields: ['Invoice Number', 'Inward Diary No', 'Submission Date', 'Received By'],
        sampleReference: 'INW-CSPDCL-ACCT-2026-4412',
      },
    ],
    formFields: [
      {
        name: 'invoiceNo',
        label: { en: 'Tax Invoice Number', hi: 'टैक्स इनवॉइस क्रमांक' },
        meaning: { en: 'Official commercial GST tax invoice series reference.', hi: 'कंपनी का आधिकारिक जीएसटी टैक्स इनवॉइस क्रमांक।' },
        whyRequired: { en: 'Legal document against which CSPDCL processes payment and files GST returns.', hi: 'कानूनी दस्तावेज़ जिसके आधार पर CSPDCL भुगतान करता है और जीएसटी रिटर्न भरता है।' },
        whereToFind: { en: 'Generated from company accounting software (Tally / SAP).', hi: 'कंपनी के अकाउंटिंग सॉफ्टवेयर (Tally/SAP) से प्राप्त।' },
        howToFill: { en: 'Enter format (e.g. INV-2026-004).', hi: 'इनवॉइस फॉर्मेट अनुसार दर्ज करें (जैसे INV-2026-004)।' },
        sampleValue: 'INV-2026-004',
        required: true,
        commonMistakes: { en: 'Issuing duplicate invoice numbers across different packages.', hi: 'विभिन्न पैकेजों में एक ही इनवॉइस नंबर दोबारा उपयोग करना।' },
      },
      {
        name: 'invoiceAmount',
        label: { en: 'Total Invoice Amount including GST (₹)', hi: 'कुल इनवॉइस राशि जीएसटी सहित (₹)' },
        meaning: { en: 'Gross claim amount submitted to CSPDCL for the commissioned lot.', hi: 'कमीशन हुए लॉट के लिए CSPDCL में प्रस्तुत कुल दावा राशि।' },
        whyRequired: { en: 'Establishes the accounts receivable ledger balance.', hi: 'प्राप्य खाता लेजर बैलेंस निर्धारित करने के लिए।' },
        whereToFind: { en: 'Calculated as: Commissioned kW × Contract Rate + 18% GST.', hi: 'गणना: कमीशन kW × अनुबंध दर + 18% GST।' },
        howToFill: { en: 'System auto-computes based on contract rate; verify against accounts copy.', hi: 'सिस्टम अनुबंध दर अनुसार स्वतः गणना करता है; खातों से मिलान करें।' },
        sampleValue: '3835000',
        required: true,
        commonMistakes: { en: 'Calculating GST at 12% instead of current applicable solar composite rates.', hi: 'लागू दरों के स्थान पर गलत जीएसटी दर से गणना करना।' },
      },
    ],
    practicalExample: {
      title: {
        en: 'Generating Lot 1 Billing Docket and Raising Tax Invoice',
        hi: 'लॉट 1 का बिलिंग डॉकेट बनाना और टैक्स इनवॉइस जारी करना',
      },
      scenario: {
        en: 'Lot 1 (Raipur) has all 50 sites (150 kW) commissioned. Accounts team compiles the docket, raises Invoice INV-2026-004 for ₹38,35,000, and submits it to CSPDCL Accounts.',
        hi: 'लॉट 1 की सभी 50 साइटें (150 kW) कमीशन हो चुकी हैं। टीम ने डॉकेट बनाया, ₹38,35,000 का इनवॉइस INV-2026-004 तैयार किया और CSPDCL में जमा किया।',
      },
      stepByStep: [
        { en: 'Open Lot Docket & Billing module -> locate Lot 1.', hi: 'Lot Docket & Billing मॉड्यूल खोलें -> लॉट 1 खोजें।' },
        { en: 'Check that all 8 gate indicators show green (Survey, Design, Dispatch, Install, QC, Portal, JCR, Commissioning).', hi: 'जांचें कि सभी 8 गेट संकेतक हरे दिख रहे हैं।' },
        { en: 'Click "Build Docket" to merge all 50 site certificates into a single binder.', hi: 'सभी 50 साइट प्रमाणपत्रों को एक फाइल में जोड़ने हेतु "Build Docket" दबाएं।' },
        { en: 'Enter Tax Invoice Number "INV-2026-004", Invoice Date "2026-02-26".', hi: 'टैक्स इनवॉइस नंबर "INV-2026-004" और तिथि "2026-02-26" भरें।' },
        { en: 'Submit physical binder to CSPDCL Accounts, receive inward diary stamp, and click "Record CSPDCL Submission".', hi: 'CSPDCL में फाइल जमा कर आवक डायरी सील लें और "Record CSPDCL Submission" दबाएं।' },
      ],
      explanation: {
        en: 'Submitting the docket within 3 days of lot commissioning satisfies internal financial SLAs and locks in payment priority.',
        hi: '3 दिनों के भीतर डॉकेट जमा करने से वित्तीय नियम पूरे होते हैं और भुगतान प्राथमिकता तय होती है।'
      },
      systemImpact: {
        en: 'Receivable is created in the Payment Tracker for tracking milestone disbursements.',
        hi: 'किश्तों के भुगतान की निगरानी हेतु Payment Tracker में प्राप्य राशि दर्ज हो जाती है।'
      },
    },
    tutorialSteps: [
      {
        step: 1,
        title: { en: 'Verify Billing Gates', hi: 'बिलिंग गेट्स की पुष्टि करें' },
        instruction: { en: 'Ensure no missing documents or uncommissioned sites remain in the lot.', hi: 'सुनिश्चित करें कि लॉट में कोई अधूरा दस्तावेज़ या बिना कमीशन साइट न बची हो।' },
      },
      {
        step: 2,
        title: { en: 'Compile Document Docket', hi: 'दस्तावेज़ डॉकेट संकलित करें' },
        instruction: { en: 'Click Build Docket to assemble the complete tripartite paper bundle.', hi: 'पूरा कानूनी दस्तावेज़ बंडल तैयार करने हेतु Build Docket दबाएं।' },
      },
      {
        step: 3,
        title: { en: 'Record Invoice and Inward', hi: 'इनवॉइस और आवक दर्ज करें' },
        instruction: { en: 'Enter invoice number and CSPDCL inward acknowledgment receipt number.', hi: 'इनवॉइस नंबर और CSPDCL आवक पावती रसीद नंबर दर्ज करें।' },
      },
    ],
    postSubmissionFlow: [
      { en: 'Lot status updates to "Billed — Inward Acknowledged".', hi: 'लॉट स्थिति "Billed — Inward Acknowledged" हो जाती है।' },
      { en: 'Lot ledger flows directly into Payment Tracker for tranche clearance.', hi: 'भुगतान निगरानी हेतु लॉट लेजर सीधे Payment Tracker में पहुँच जाता है।' },
    ],
    nextModule: {
      name: 'Payment Tracker',
      path: '/payment-tracker',
      reason: {
        en: 'To monitor payment disbursements from CSPDCL (Milestone 1: 80%, Milestone 2: 10%, Milestone 3: 10%).',
        hi: 'CSPDCL से प्राप्त होने वाले भुगतानों (किश्त 1: 80%, किश्त 2: 10%, किश्त 3: 10%) की निगरानी के लिए।',
      },
    },
    commonMistakes: [
      {
        mistake: { en: 'Submitting billing docket when even 1 site in the lot lacks an uploaded JCR copy.', hi: 'लॉट में किसी एक भी साइट का JCR अधूरा होने पर डॉकेट जमा कर देना।' },
        impact: { en: 'CSPDCL Accounts returns the entire 50-site docket with audit objections, delaying payment by weeks.', hi: 'लेखा विभाग पूरे 50 साइटों का डॉकेट वापस कर देता है, जिससे हफ्तों का विलंब होता है।' },
        solution: { en: ' SuraySetu automatically disables the "Build Docket" button until 100% of sites clear all gates; do not bypass gates.', hi: 'SuryaSetu 100% पूर्णता से पहले बटन निष्क्रिय रखता है; गेट्स को बायपास न करें।' },
      },
    ],
    proTips: [
      { en: 'Maintain an indexed softcopy USB drive matching the paper docket order when handing the submission to the CSPDCL Accounts Officer.', hi: 'लेखा अधिकारी को फाइल देते समय उसी क्रम में इंडेक्स की गई पेनड्राइव भी साथ दें।' },
    ],
  },
]

