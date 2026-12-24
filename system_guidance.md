# RBP Government Project Execution Software — Process Flow & Requirements (CSPDCL ULA)

**RBP Energy (India) Pvt. Ltd. · Gaurav Jain, Director · 3 October 2026**

**Source:** CSPDCL_ULA_Execution_Software_Process_Flow (1)(1).pdf (9 pages).

This is a structured, complete text conversion of the supplied PDF, including its flowchart, all requirement tables, stage gates, targets, roles, alerts and unresolved design questions. It retains the source's wording and requirements where practical. The numbered organization is for readability; it does not introduce new business rules. The open points at the end must not be treated as settled requirements. Tender references are transcribed from the supplied process-flow document, not independently verified against the underlying tender.

## 1. Purpose and scope (PDF page 1)

The software must run every CSPDCL ULA lot from allotment to final payment, with each beneficiary tracked as one record and each lot tracked against its 30-day clock. It replaces follow-up by phone and Excel with stage gates: a stage cannot close until its data, photos and documents are in the system, and the next team is notified automatically.

The Projects app (referred to as the right-hand screenshot in the PDF) is the right base. It already has Portal, Work Order, Survey, Dispatch & Receiving, Installation, Portal Update, Invoicing, JCR Status, Beneficiary Share, Insurance and IP Payment.

What it lacks is the purchase and stock link, lot deadlines and LD, the inspection and commissioning chain, the payment follow-up after submission, and the 5-year CMC.

### 1.1. Four rules that shape the design

1. **The beneficiary is the unit of record.** Every photo, serial number, document and status hangs off one beneficiary ID (the PM Surya Ghar application number).
2. **The lot is the unit of time and billing.** CSPDCL allots in lots of about 100–1000 kWp, LD runs per lot, and the bill and hard-bound docket are raised per lot.
3. **Government projects differ from market mode.** There is no sales, quotation or customer payment; the beneficiary list is fixed by the district administration and no money may be collected from households (Section 1, cl. 2.4).
4. **Simple screens, strict gates.** Each team sees only its own queue: what has arrived, what is due today, what is overdue.

## 2. Tender obligations the software must enforce (PDF pages 1–2)

The binding clock is 5 days for the feasibility and survey report from allotment, then 25 days to commission the whole lot (Corrigendum-1, amended cl. 1.5). Miss it and LD of 1% of the unfinished lot value per week starts. Every obligation below is a rule the system should hold, not just record.

### 2.1. Feasibility assessment and site survey

- **Obligation:** Feasibility assessment and site survey report within 5 days of allotment.
- **Tender reference:** Corr-1, amended cl. 1.5.
- **What the software must do:** Start a 5-day timer per beneficiary on allotment; flag sites found not feasible for CSPDCL review.

### 2.2. Design, supply, installation, testing and commissioning

- **Obligation:** Design, supply, install, test and commission the full lot within 25 days of the feasibility report (or of CSPDCL approval for reviewed sites).
- **Tender reference:** Corr-1, amended cl. 1.5.
- **What the software must do:** Lot due date = report date + 25 days; per-site due date for reviewed sites.

### 2.3. Liquidated damages (LD)

- **Obligation:** LD 1% of remaining lot value per week, cap 10% of contract value; refunded if delayed lot and next lot both finish on time (till 30.04.2027).
- **Tender reference:** Sec-4 cl. 8.1.
- **What the software must do:** LD exposure per lot, live; catch-up tracker for refund.

### 2.4. Allotment period

- **Obligation:** Allotment continues till 31.03.2027 or target reached.
- **Tender reference:** Sec-4 cl. 9.1.
- **What the software must do:** Lot register by package, circle and division.

### 2.5. Final beneficiary list and prohibition on collection from households

- **Obligation:** Final beneficiary list comes from district administration via CSPDCL; no changes; no money from beneficiaries.
- **Tender reference:** Sec-1 cl. 2.4.
- **What the software must do:** Import list as locked; block any receipt entry against a beneficiary.

### 2.6. Existing rooftop solar eligibility

- **Obligation:** Household must have no pre-existing rooftop solar.
- **Tender reference:** Sec-1 cl. 1.2.
- **What the software must do:** Mandatory survey check; ineligible flag.

### 2.7. Shading and yield simulation

- **Obligation:** Shading and yield simulation (PVsyst / Helioscope) approved by Engineer-in-Charge before installation.
- **Tender reference:** Sec-1 cl. 2.6, 2.8.
- **What the software must do:** Upload slot per site or per design type; approval status gates dispatch.

### 2.8. Geotagged photographs

- **Obligation:** Geotagged photos before installation and after commissioning.
- **Tender reference:** Sec-1 cl. 2.7, 2.8.
- **What the software must do:** App camera with GPS and timestamp only; no gallery uploads.

### 2.9. GTP, drawings and pre-dispatch inspection

- **Obligation:** GTP and drawings approved by CSPDCL; pre-dispatch inspection notice 15 days ahead, within 21 days of LOA; whole lot inspected at one time.
- **Tender reference:** Sec-5 cl. 12.11.4–12.11.5, 12.17.1.
- **What the software must do:** Vendor-approval and inspection-call tracker before first dispatch.

### 2.10. DCR modules and serial tracking

- **Obligation:** DCR modules from ALMM List-I with List-II cells; RFID inside glass; serial and wattage per module.
- **Tender reference:** Sec-2; Sec-6 cl. 1.1, 1.8, 1.13; Annex F, I.
- **What the software must do:** Module serial master with DCR certificate link; DCR undertaking (Annex I) auto-filled per beneficiary.

### 2.11. Material storage, custody and insurance

- **Obligation:** Material delivered to district HQ store; vendor holds custody and insurance (transit, storage, erection, third party).
- **Tender reference:** Sec-1 cl. 2.0; Sec-4 cl. 11(III, IV); Sec-5 cl. 12.2.7–12.2.8.
- **What the software must do:** Store-wise stock; insurance policy register with expiry alerts.

### 2.12. Data logger and M2M SIM

- **Obligation:** Data logger with M2M SIM, at least hourly data to National Portal and CSPDCL.
- **Tender reference:** Sec-1 cl. 1.6(VII), 2.1; Corr-1 S.No. 10.
- **What the software must do:** Logger ID, SIM number and first-data date per site.

### 2.13. Portal upload and CSPDCL-side timelines

- **Obligation:** Installation details and photos uploaded on portal within 3 working days of installation; CSPDCL inspects in 5, meters in 7, commissions in 2.
- **Tender reference:** Annex G.
- **What the software must do:** Portal-upload and CSPDCL-side timers, so delays on their side are evidenced for extension of time.

### 2.14. PR and CUF

- **Obligation:** PR at least 75% at commissioning; CUF 19% and PR 75% through CMC.
- **Tender reference:** Sec-5 cl. 12.8; Sec-6 cl. 1.2.
- **What the software must do:** PR reading at commissioning; quarterly PR and CUF per site.

### 2.15. Lot docket

- **Obligation:** Lot docket: installation report signed by consumer, JIR signed by consumer, AE of sub-division and vendor, portal completion report, invoice, warranty certificate; hard-bound, original plus 2 copies, to ED (RA&PM).
- **Tender reference:** Sec-4 cl. 7.4, 7.5; Sec-5 cl. 12.17.1.
- **What the software must do:** Docket builder per lot that refuses to close until every beneficiary is complete.

### 2.16. Payment structure

- **Obligation:** 80% on commissioning (CFA from MNRE direct; SFA plus district share from CSPDCL); 20% CMC in quarterly instalments over 5 years.
- **Tender reference:** Sec-4 cl. 7.3, 7.7, 7.8.
- **What the software must do:** Receivable per lot split by source; 20 CMC bills per lot.

### 2.17. CMC visits and service

- **Obligation:** Quarterly CMC visits, cleaning and checks; half-yearly report; service centres.
- **Tender reference:** Sec-4 cl. 11.2; Sec-5 cl. 12.6; Annex A.
- **What the software must do:** CMC schedule, visit log with photos, complaint tickets.

### 2.18. Performance Bank Guarantee (PBG)

- **Obligation:** PBG 10% of contract value, valid 5 years plus 1-year claim period.
- **Tender reference:** Sec-3 cl. 3.10.
- **What the software must do:** BG register with renewal alerts 60 and 30 days ahead.

### 2.19. Warranty transfer

- **Obligation:** Warranty transfer deed to beneficiary at handover after 5 years.
- **Tender reference:** Sec-1 cl. 1.8, 2.5.
- **What the software must do:** Handover checklist at CMC end.

**Source documents cited in the PDF:** RfS CSPDCL/NIT/ULA-114.23 MW-/1095 dated 14.07.2026, Corrigendum-1.

## 3. End-to-end process flow (PDF pages 2–4)

After a one-time contract set-up, each lot moves through 15 stages, and purchase (stage 4) must start on day 0 alongside survey and design for the lot to close by day 30. Day counts are from lot allotment (D0).

Internal targets are tighter than the tender because CSPDCL's own inspection, metering and commissioning steps can take up to 14 working days after portal upload (Annex G).

### 3.1. Complete flowchart in text (PDF page 3)

**Figure: CSPDCL ULA lot flow, allotment to payment and CMC.**

A lot closes by day 30 only if purchase starts on day 0, beside the survey.

#### Day 0 to 7 — prepare (field and purchase in parallel)

Two simultaneous tracks:

- Field track: Lot allotted (CSPDCL list, D0) → Survey (feasibility, D5) → Design (simulation, D6) → Dispatch plan (Project confirms).
- Purchase track: Lot BOM (vs stock, D0) → Purchase (PO, inspect, GRN) → Material Ready (to Dispatch, D7) → Dispatch plan (Project confirms).
- Both tracks meet at the Dispatch plan → Dispatch (challan, serials).

#### Day 8 to 20 — build

Dispatch → IP receives (shortage photos) → Installation (IP, D8 to D20) → QC check (photos, checklist) → Portal sync (within 2 days) → CSPDCL visit (JIR, net meter).

- If QC rejects, return to Installation for reject and redo, then repeat QC check.
- If QC passes, continue to Portal sync.

#### Day 20 to 30 and after — close and get paid

CSPDCL visit → Commissioned (certificate, D30) → Lot docket (invoice, 3 sets) → District office (file inward) → HO, RA&PM (verify, sanction) → Payment (80% of lot value) → CMC 5 years (20%, quarterly).

After D30, LD of 1% of unfinished lot value per week (cap 10% of contract value).

Purchase and survey start together on D0 and meet at the dispatch plan; QC rejections loop back to the installer, and the lot is billed only once every site carries a signed commissioning certificate.

### Stage 0. Contract set-up (once per package)

- **Owner:** Tender / Commercial.
- **Starts when:** LOA issued.
- **Done when (gate):**
  - LOA accepted (3 days).
  - PBG submitted (10 days).
  - Agreement signed.
  - GTP and drawings approved.
  - Insurance in place.
  - Inspection call given (within 21 days of LOA).
- **Internal target:** LOA + 21 days.

### Stage 1. Lot allotment

- **Owner:** Project Coordinator.
- **Starts when:** CSPDCL allotment letter and beneficiary list received.
- **Done when (gate):**
  - Lot created.
  - List imported and locked.
  - Each beneficiary mapped to district, division and IP.
- **Internal target:** D0.

### Stage 2. Survey and feasibility

- **Owner:** Survey team / IP.
- **Starts when:** Beneficiary assigned.
- **Done when (gate):**
  - Pre-installation geotagged photos.
  - Roof and shade check.
  - No existing RTS confirmed.
  - Consumer signature obtained.
  - Feasibility report sent to CSPDCL.
  - Non-feasible sites sent for CSPDCL review.
- **Internal target:** D5 (tender limit).

### Stage 3. Design and simulation

- **Owner:** Engineering.
- **Starts when:** Survey accepted.
- **Done when (gate):**
  - Layout and structure type fixed.
  - Simulation report approved by Engineer-in-Charge.
- **Internal target:** D6.

### Stage 4. Material planning and purchase

- **Owner:** Purchase / Stores.
- **Starts when:** Lot created (D0), using the tender kW mix; refined after survey.
- **Done when (gate):**
  - Lot BOM checked against stock.
  - POs raised for shortfall.
  - Pre-dispatch inspection cleared.
  - GRN done.
  - "Material Ready" sent to Dispatch and Project.
- **Internal target:** D7.

### Stage 5. Dispatch planning

- **Owner:** Project team.
- **Starts when:** Material Ready plus survey and design done.
- **Done when (gate):** Site-wise dispatch plan by cluster and route, confirmed by IP readiness.
- **Internal target:** D7.

### Stage 6. Dispatch

- **Owner:** Dispatch team.
- **Starts when:** Dispatch plan approved.
- **Done when (gate):**
  - Vehicle loaded.
  - Delivery challan, tax invoice and e-way bill made.
  - Module and inverter serials scanned against beneficiary.
- **Internal target:** D8 onward.

### Stage 7. Material receipt

- **Owner:** IP / District store.
- **Starts when:** Vehicle reaches district store or site.
- **Done when (gate):**
  - Receipt acknowledged in app.
  - Shortage or damage logged with photos.
- **Internal target:** Same day.

### Stage 8. Installation

- **Owner:** IP.
- **Starts when:** Material received at site.
- **Done when (gate):**
  - Installed.
  - Serials confirmed by scan.
  - Data logger and SIM live.
  - Post-installation geotagged photos.
  - Installation report signed by consumer.
  - Consumer trained.
- **Internal target:** D8–D20.

### Stage 9. QC

- **Owner:** QC team.
- **Starts when:** Installation marked complete.
- **Done when (gate):** Photo and checklist review passed (sample physical visits); rejections back to IP with reason.
- **Internal target:** Install + 1 day.

### Stage 10. Portal synchronisation

- **Owner:** Portal / Sync team.
- **Starts when:** QC passed.
- **Done when (gate):**
  - Details, photos, serials, DCR certificate and electricity bill uploaded on National Portal.
  - Net-meter applied.
- **Internal target:** Install + 2 working days.

### Stage 11. CSPDCL inspection, net meter, commissioning

- **Owner:** Liaison / Project team.
- **Starts when:** Portal upload done.
- **Done when (gate):**
  - JIR signed by consumer, AE and RBP.
  - Meter installed.
  - PR of at least 75% recorded.
  - Portal commissioning certificate generated and signed.
- **Internal target:** D30 (tender limit).

### Stage 12. Lot docket and invoice

- **Owner:** Billing team.
- **Starts when:** Every beneficiary in the lot commissioned.
- **Done when (gate):**
  - Hard-bound docket (original plus 2 copies) with invoice, JIRs, installation reports, portal completion reports, warranty certificates.
  - Submitted with inward number.
- **Internal target:** Lot commissioned + 3 days.

### Stage 13. Payment follow-up

- **Owner:** Accounts / Liaison.
- **Starts when:** Docket submitted.
- **Done when (gate):**
  - CFA (MNRE, via portal) and SFA plus district share (CSPDCL) received.
  - Reconciled against the lot, with TDS and LD noted.
- **Internal target:** Tracked weekly.

### Stage 14. IP payment

- **Owner:** Accounts.
- **Starts when:** QC passed and site commissioned.
- **Done when (gate):** IP bill verified against commissioned sites, less deductions for rework, shortage or damage.
- **Internal target:** Per IP terms.

### Stage 15. CMC (5 years)

- **Owner:** O&M team.
- **Starts when:** Commissioning date.
- **Done when (gate):**
  - Quarterly visits logged with photos.
  - PR and CUF report per site.
  - Complaints closed.
  - Quarterly CMC bill per lot verified by AE.
  - Warranty transfer at year 5.
- **Internal target:** Every quarter.

## 4. Module-wise requirements (PDF pages 4–6)

The proposed menu keeps all 14 existing Projects-app modules (Beneficiary Share and Insurance fold into Portal and Contract & Compliance), extends 11 of them and adds 5 new ones: Contract & Compliance, Material Planning & Purchase, QC, Payment Tracker and CMC & Service.

Each module works as a queue: items arrive when the previous gate closes, and leave only when this module's gate closes. The full menu table lists the following 17 entries.

### 4.1. Dashboard

- **Status:** Extend.
- **What it holds and does:** Drill-down Package → Lot → District → Beneficiary; stage-wise count and kW; days left per lot; LD exposure; money receivable by source.
- **Gate it controls / automation:** None (read-only).
- **Alerts:** Daily 9 am summary to management.

### 4.2. Contract & Compliance

- **Status:** New.
- **What it holds and does:** LOA, agreement, PBG and other BGs, insurance policies (move existing Insurance here), GTP and drawing approvals, inspection calls, L1 rate card (1 kW Rs 50,370; 2 kW Rs 88,670, excluding GST).
- **Gate it controls / automation:** No dispatch for a package until GTP approved and insurance valid.
- **Alerts:** BG or policy expiry 60 and 30 days ahead.

### 4.3. Portal (Lots & Beneficiaries)

- **Status:** Extend.
- **What it holds and does:** Lot register (allotment letter, date, kWp, district, division); beneficiary import from CSPDCL Excel; list locked after import; district share status (merge Beneficiary Share).
- **Gate it controls / automation:** Creates lot clock D0, D5, D30.
- **Alerts:** New lot to all team heads.

### 4.4. Work Order

- **Status:** Extend.
- **What it holds and does:** Lot split into IP work orders by district or cluster, with site count, kW and due dates.
- **Gate it controls / automation:** IP sees only sites in its work order.
- **Alerts:** Work order not accepted by IP in 24 hours.

### 4.5. Survey

- **Status:** Extend.
- **What it holds and does:** Mobile form: roof type, area, shade, orientation, existing RTS (yes / no), structure type, consumer signature, pre-installation geotagged photos; feasibility report export; simulation report upload and approval.
- **Gate it controls / automation:** Site cannot be dispatched until survey accepted and simulation approved.
- **Alerts:** D4 for any pending survey.

### 4.6. Material Planning & Purchase

- **Status:** New.
- **What it holds and does:** Lot BOM auto-built from 1 kW / 2 kW counts and BOM templates; stock by warehouse and district store; shortfall → purchase request → PO → vendor inspection → GRN; DCR and ALMM papers per module batch.
- **Gate it controls / automation:** Sends Material Ready for a lot or part-lot to Dispatch and Project.
- **Alerts:** Shortfall on D1; PO delivery date at risk.

### 4.7. Dispatch & Receiving

- **Status:** Extend.
- **What it holds and does:** Dispatch plan by route and cluster (Project approves); delivery challan, tax invoice and e-way bill per vehicle; serial scan of modules and inverters against beneficiary; IP receipt in app with shortage or damage photos.
- **Gate it controls / automation:** Serial numbers become locked to the beneficiary at dispatch.
- **Alerts:** Vehicle not received in 48 hours.

### 4.8. Installation

- **Status:** Extend.
- **What it holds and does:** Mobile checklist for IP: structure, modules, inverter, ACDB / DCDB, earthing, LA, data logger and SIM, serial re-scan, post-installation geotagged photos (fixed photo list), installation report signed by consumer, PR reading, training done.
- **Gate it controls / automation:** Site goes to QC only when every field and photo is filled.
- **Alerts:** Site installed but not submitted same day.

### 4.9. QC

- **Status:** New.
- **What it holds and does:** Review screen showing photos beside checklist; accept or reject with reason; sample physical visit log.
- **Gate it controls / automation:** Only QC-passed sites go to Portal Update and IP billing.
- **Alerts:** Rejections open over 48 hours.

### 4.10. Portal Update (Synchronisation)

- **Status:** Extend.
- **What it holds and does:** Portal application number; upload status of each portal field; net-meter application date; who uploaded and when.
- **Gate it controls / automation:** Starts the Annex G clock on CSPDCL's side.
- **Alerts:** Upload not done 2 working days after QC.

### 4.11. JCR Status (Inspection & Commissioning)

- **Status:** Extend.
- **What it holds and does:** CSPDCL inspection date and AE name; JIR scan signed by consumer, AE and RBP; meter installation date; commissioning certificate (portal-generated, signed); PR at commissioning.
- **Gate it controls / automation:** Site counts as commissioned only with signed JIR and certificate uploaded.
- **Alerts:** CSPDCL step over its Annex G days, logged as delay evidence.

### 4.12. Invoicing (Lot Docket & Billing)

- **Status:** Extend.
- **What it holds and does:** Auto-built docket per lot: index, invoice, SOR, JIRs, installation reports, portal completion reports, warranty certificates, DCR undertakings (Annex I); print-ready PDF; submission record with inward number, date, office.
- **Gate it controls / automation:** Lot cannot be billed until 100% of its beneficiaries are commissioned.
- **Alerts:** Lot commissioned but docket not submitted in 3 days.

### 4.13. Payment Tracker

- **Status:** New.
- **What it holds and does:** Per lot: amount by source (CFA from MNRE, SFA plus district share from CSPDCL); file movement District / Circle → HO → accounts → paid; queries raised and replies; TDS, LD and other deductions; bank receipt reconciliation.
- **Gate it controls / automation:** Lot closes only when receivable is zero or written off with approval.
- **Alerts:** Any stage idle over 7 days; weekly follow-up list.

### 4.14. IP Payment

- **Status:** Existing.
- **What it holds and does:** IP rate card; bill against QC-passed and commissioned sites; deductions for damage, shortage, rework.
- **Gate it controls / automation:** Pays only verified sites.
- **Alerts:** Bill pending approval over 7 days.

### 4.15. CMC & Service

- **Status:** New.
- **What it holds and does:** Quarterly visit schedule per site; visit log with photos; complaint tickets (from consumer, CSPDCL or monitoring); PR and CUF per quarter; quarterly CMC bill per lot; warranty transfer at year 5.
- **Gate it controls / automation:** CMC bill raised only for lots meeting PR 75% and CUF 19%.
- **Alerts:** Visit overdue; ticket open over 72 hours; site below PR or CUF.

### 4.16. System Info (Monitoring)

- **Status:** Extend.
- **What it holds and does:** Data logger ID, SIM number and expiry, last data received, daily and monthly generation.
- **Gate it controls / automation:** Site flagged "not reporting" after 24 hours with no data.
- **Alerts:** Not reporting; SIM recharge due.

### 4.17. Settings

- **Status:** Extend.
- **What it holds and does:** Masters: packages, circles, divisions, districts, IPs, warehouses, BOM templates, SLA days per stage, users and roles.
- **Gate it controls / automation:** None.
- **Alerts:** None.

## 5. Beneficiary data and document checklist (PDF pages 6–7)

Each beneficiary record needs 22 items before its lot can be billed. The system should show a completeness bar per beneficiary and per lot, and list exactly which items are missing.

| No. | Item | Captured at | By | Needed for |
| --- | --- | --- | --- | --- |
| 1 | Name, address, mobile, consumer (BP) number, portal application number, sanctioned kW | Lot allotment (import) | Project Coordinator | All stages |
| 2 | District, division, sub-division, AE name | Lot allotment | Project Coordinator | Inspection, docket |
| 3 | Latest electricity bill copy | Survey | Survey team / IP | Portal |
| 4 | Existing rooftop solar: none (declaration) | Survey | Survey team / IP | Eligibility |
| 5 | Roof type, usable area, shade, orientation, structure type | Survey | Survey team / IP | Design, feasibility report |
| 6 | Pre-installation geotagged photos (roof, space, shade obstacles) | Survey | Survey team / IP | Payment pre-condition (cl. 2.7) |
| 7 | Consumer signature on survey | Survey | Survey team / IP | Feasibility report |
| 8 | Simulation report (site or design type) and approval | Design | Engineering | Payment pre-condition (cl. 2.6) |
| 9 | Module serial numbers, make, Wp, ALMM model | Dispatch, re-confirmed at installation | Dispatch, IP | Portal, DCR undertaking, warranty |
| 10 | Inverter serial number and make | Dispatch, re-confirmed at installation | Dispatch, IP | Portal, warranty |
| 11 | DCR certificate (module supplier's PO, cell GST invoice) | GRN | Purchase | Portal, Annex I undertaking |
| 12 | Delivery challan and tax invoice reference | Dispatch | Dispatch team | Stock reconciliation, docket |
| 13 | Data logger ID and SIM number | Installation | IP | Monitoring, CMC |
| 14 | Post-installation geotagged photos: array, structure, inverter, ACDB / DCDB, earthing, grid point, beneficiary with plant | Installation | IP | Portal, payment pre-condition |
| 15 | Installation report signed by consumer and RBP | Installation | IP | Docket |
| 16 | Consumer training done, O&M manual and warranty card handed over (English and Hindi) | Installation | IP | Handover (cl. 12.16) |
| 17 | QC result | QC | QC team | Portal upload, IP payment |
| 18 | Portal upload date and net-meter application date | Synchronisation | Portal team | Annex G clock |
| 19 | JIR signed by consumer, AE and RBP | Inspection | Liaison / Project team | Docket, payment |
| 20 | Net-meter installation date | Inspection | Liaison / Project team | Commissioning |
| 21 | Commissioning certificate (portal-generated, signed by CSPDCL official) and PR reading | Commissioning | Liaison / Project team | Docket, CFA |
| 22 | Warranty certificate and Annex I DCR undertaking | Docket | Billing team | Docket |

**Photo rule:** Photos must be taken through the app camera so that GPS, date and time are stamped and cannot be edited. A fixed photo list per stage avoids repeat visits.

## 6. Roles, dashboards and escalation (PDF pages 7–8)

Every user gets a "My queue" home screen with three counts: arrived, due today, overdue. Overdue items escalate one level after 24 hours and to the Director after 48 hours.

| Role | Sees | Can do | Escalates to |
| --- | --- | --- | --- |
| Director / Management | Everything; package and lot dashboard; LD exposure; receivables | Approve write-offs, rate changes, IP onboarding | None |
| Project Head | All lots and stages | Approve dispatch plans; reassign IPs; request extension of time | Director |
| Project Coordinator | Lot register, beneficiary list | Create lots, import lists, issue IP work orders | Project Head |
| Survey team / IP surveyor | Assigned sites | Fill survey, upload pre-installation photos | Project Coordinator |
| Engineering | Surveyed sites | Upload design and simulation; mark approval | Project Head |
| Purchase / Stores | Lot BOMs, stock, POs | Raise PR and PO, record inspection and GRN, issue Material Ready | Director |
| Dispatch team | Material Ready lots and approved plans | Create DC, invoice, e-way bill; scan serials | Project Head |
| IP (Installation Partner) | Only its own work orders, through the mobile app | Acknowledge material, install, scan, photograph, collect signatures | Project Coordinator |
| QC team | Installed sites | Accept or reject with reason | Project Head |
| Portal / Sync team | QC-passed sites | Update portal fields and statuses | Project Head |
| Liaison team (district) | Sites awaiting inspection, meter, commissioning; dockets in transit | Record CSPDCL dates, JIR, certificates, file movement | Project Head |
| Billing / Accounts | Commissioned lots, payments, IP bills | Build docket, raise invoice, record receipts, approve IP bills | Director |
| O&M team | Commissioned sites | Log CMC visits, close complaints, upload PR and CUF | Project Head |

### 6.1. Management dashboard

The management dashboard should answer five questions at a glance:

1. How many kW are at each stage, by package and district?
2. Which lots will miss day 30, and what LD is at stake?
3. Where is material short, and when does it arrive?
4. Which CSPDCL steps are pending beyond their Annex G days?
5. How much money is due, from whom, and at which desk is the file?

### 6.2. Alert and notification channels

- Alerts go by WhatsApp or SMS for field staff and IPs.
- Alerts go by email for office teams.
- Daily 9 am summary to the Director.

## 7. Build priorities and release plan (PDF page 8)

Build in three releases, in the order money and penalties are at risk: first the 30-day chain that avoids LD, then the paperwork that releases payment, then CMC, which earns the last 20%.

### Release 1. Execution chain

**Modules:** Lots & Beneficiaries, Contract & Compliance, Work Order, Survey, Material Planning & Purchase, Dispatch & Receiving, Installation (mobile), QC, Dashboard.

**Needed by:** Before the first lot is allotted.

### Release 2. Paperwork and money

**Modules:** Portal Update, JCR Status (Inspection & Commissioning), Lot Docket & Billing, Payment Tracker, IP Payment.

**Needed by:** Before the first site is commissioned (about D15 of lot 1).

### Release 3. Five-year CMC

**Modules:** CMC & Service, System Info (Monitoring), PR and CUF reports, CMC billing.

**Needed by:** Before the first CMC quarter ends (3 months after first commissioning).

## 8. Open points to settle before the MIS team freezes the design (PDF pages 8–9)

These are unresolved questions in the source, not approved answers.

1. **Packages and contracting entity:** Which packages were allotted, and under which entity (RBP alone, or with Rotomag as partner)? This decides who raises the invoice and in whose name the BGs sit.
2. **Docket route:** The tender says hard-bound sets go to the ED (RA&PM) office in Raipur (cl. 7.5); current practice is submission at district level first. Confirm the actual desk sequence so the Payment Tracker shows the right steps.
3. **Invoice with material:** The tender asks for one tax invoice to CSPDCL per lot after completion (cl. 12.10). Accounts to confirm which document travels with each vehicle (delivery challan, e-way bill, or supplier invoice).
4. **Stores:** Central warehouse in Raipur only, or district stores as well (cl. 11(III) says district HQ store)?
5. **Beneficiary list format:** Format of CSPDCL's beneficiary list, so the import template matches it.
6. **Commissioning timeline:** Whether the 25 days includes CSPDCL's inspection and metering time; raise with SE (Solar), since Annex G gives CSPDCL up to 14 working days after upload.
7. **IP commercial terms:** IP rate card, payment terms and deduction rules.

---

## 9. Transcription notes (not additional system requirements)

- All nine pages, including the visual flowchart on page 3, have been converted. Source page references are included above; the repeated page footer reads "RBP Energy (India) Pvt. Ltd. · CSPDCL ULA execution software" with page numbers 1/9 through 9/9.
- The source distinguishes tender requirements from tighter internal targets. In particular, the tender portal-upload limit is 3 working days after installation, stage 10's internal target is installation + 2 working days, and the Portal Update alert is triggered 2 working days after QC. These have been retained as distinct statements.
- The source refers both to a 30-day lot clock and to the report date + 25 days (with per-site due dates for reviewed sites). Both are preserved; whether CSPDCL's own time is included remains an open point in the source.
- The source uses the labels "JCR Status" for the menu and "JIR" for the signed document. Both are preserved.
- The source's dispatch-stage tax invoice requirement and the open question about which paperwork travels with a vehicle are both retained. Its pictured payment route and the open question about the actual desk sequence are likewise retained. Do not resolve these ambiguities by assumption.
- The source states that 14 existing modules are retained, 11 extended and five added, while its proposed menu table contains 17 entries (11 Extend, 5 New and 1 Existing). The text and every displayed menu row are preserved without inventing any missing menu items.

