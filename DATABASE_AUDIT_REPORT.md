# SuryaSetu ULA: Supabase connectivity audit

Date: 23 December 2026. Companion file: [database_fixes.sql](database_fixes.sql)

## 1. Result

Every module reads from Supabase. No live page uses dummy data or browser storage. The problems are in **how data is saved**, **missing database objects** and **access security**.

| Status | Modules |
|---|---|
| Working | 9 |
| Partially Working | 14 |
| Not Connected | 0 |
| Database Change Required | 12 of the 23 also need SQL (marked **+ SQL**) |

### How this was checked

- All API routes, the save layer, and every create, update and delete call in the UI were traced in code. Page layout code was not read line by line.
- The live database was queried **read-only** with the app's own key: tables, columns, types, foreign keys, orphans and duplicates.
- Data routes were confirmed to reject requests without a login (HTTP 401). The type check passes with no errors.
- `database_fixes.sql` was run on an in-memory Postgres with a simplified copy of the schema, not on your database.

### What was not checked

- **No test records were created, edited or deleted**, because this is live data. Insert, Update and Delete results come from code plus existing rows, not from clicking through the app.
- **The new `/api` save layer has little live proof.** All 319 stored file links are in the format of the previous version and none are in the new format. Existing rows were probably saved by the old version, so test each module once after deploying.
- Row Level Security state, triggers and indexes are not visible with the anon key. Part 0 of the SQL file shows them.

## 2. Module-wise status

✅ correct in code, and live rows exist · 🟡 correct in code, but no rows yet to prove it · ⚠️ has a defect (see section 3) · — not offered by design

| Module | Fetch | Insert | Update | Delete | Status |
|---|---|---|---|---|---|
| Login / session | ✅ | — | — | — | Partially Working (S2, S4) |
| Sign up | — | ⚠️ S1 | — | — | Partially Working |
| Users & Roles | ✅ | ✅ | ✅ | ✅ | Partially Working (S3) |
| Dashboard | ✅ | — | — | — | Working |
| Contract & Compliance | ✅ | ✅ | ⚠️ F7 | ✅ | Partially Working |
| Lots | ✅ | ⚠️ F1 | ⚠️ F1 | ⚠️ F3 | Partially Working **+ SQL** |
| Beneficiaries | ✅ | ⚠️ F1 | ⚠️ F1 | ⚠️ F1 | Partially Working **+ SQL** |
| Work Orders | ✅ | ⚠️ F3 | ⚠️ F2 | ⚠️ F2 | Partially Working **+ SQL** |
| Survey | ✅ | — | ⚠️ F1 | — | Working **+ SQL** |
| Design | ✅ | — | ⚠️ F1 | — | Working |
| Material & Purchase / Stock | ✅ | ⚠️ F3 | ⚠️ F1 | ⚠️ F1 | Partially Working **+ SQL** |
| Dispatch | ✅ | ⚠️ F3 | ⚠️ F2 | ⚠️ F2 | Partially Working **+ SQL** |
| Installation | ✅ | — | ⚠️ F5 | — | Partially Working **+ SQL** |
| QC | ✅ | — | ⚠️ F1 | — | Working |
| Portal Update | ✅ | — | ⚠️ F1 | — | Working |
| JCR Status | ✅ | — | ⚠️ F1 | — | Working |
| Commissioning | ✅ | — | ⚠️ F1 | — | Working |
| Invoicing / Payment Tracker | ✅ | ✅ | ⚠️ F1, F8 | — | Partially Working **+ SQL** |
| IP Payment | ✅ | ✅ | ⚠️ F1 | ✅ | Working **+ SQL** |
| CMC (visits, complaints, bills, handover) | ✅ | 🟡 | 🟡 | 🟡 visits only | Partially Working **+ SQL** (unproven: 0 rows) |
| System Info / Monitoring | ✅ | 🟡 | ⚠️ F9 | — | Partially Working **+ SQL** |
| Reports | ⚠️ F10 | — | — | — | Working, except the activity log |
| Settings, Dropdowns, Backup | ✅ | ⚠️ F4 | ⚠️ F4, F6 | ⚠️ F4 | Partially Working **+ SQL** |

"Working" with F1 means the data does reach the database, but the success message appears before that is confirmed.

Search, filters and pagination work on real records, but in the browser after loading the full table (see F10).

## 3. Issues found

### Security: fix first

**S1. Anyone can register and get near-admin access.** `/signup` is public and creates an active account with no page list. The app treats "no page list" as full access, including managing users. [signup/route.ts:60](app/api/auth/signup/route.ts#L60), [permissions.ts:50](lib/permissions.ts#L50)

**S2. The database is open to the public key.** `.env` has only the anon key, which Supabase intends to be public. With it I could read every business table, including `app_users`. The same key is also used to sign login sessions, so anyone who has it could forge a login. [auth.ts:35](lib/server/auth.ts#L35)

**S3. Permissions are not enforced on reads.** Any logged-in user, including an installation partner, can fetch every collection through the API, such as contracts and payments. The check exists (`canReadCollection`) but is never called. A Project Coordinator can also create an admin account.

**S4. All 4 user passwords are stored unhashed.** None are in the app's `scrypt` format, and login compares them directly.

**S5. Uploaded files are public.** A stored file opened with no login or key. These include electricity bills and signatures.

### Functional defects

**F1. Success is shown before the save is confirmed.** Most screens say "saved" immediately and send the request in the background. If it fails, an error appears afterwards, but the form has closed and the activity log already records success. [storage.ts:254](lib/ula/storage.ts#L254), [ui.tsx:144](components/ula/ui.tsx#L144)

**F2. Removing a link does not reach the database.** Declining or deleting a work order, or removing a site from a work order or dispatch plan, sets the link to `undefined`. That value is dropped from the request, so the old link stays and returns on the next refresh. [WorkOrdersView.tsx:78](components/ula/workorders/WorkOrdersView.tsx#L78), [PlanTab.tsx:70](components/ula/dispatch/PlanTab.tsx#L70)

**F3. Related saves run at the same time, with no transaction.** Creating a work order and linking its sites are separate, simultaneous requests, so one can succeed without the other. The same applies to GRN + stock, dispatch + stock + sites, and lot deletion.
- **Live evidence:** WO-0009 lists 36 sites, but **23 are not linked** to it. The log says all 36 were assigned, and the work order was re-saved 11 times. I could not confirm the exact error.
- Two deleted dispatches also left stock-out entries of 6 modules each.

**F4. Dropdown Management does not save correctly.** The app finds both dropdown tables empty and shows built-in defaults:
- Adding an option fails.
- Editing or disabling one reports success but changes nothing.
- Creating the first custom category would make **every built-in dropdown disappear**.

**F5. The server's duplicate logger/SIM check never runs.** It reads `reference_no`, which does not exist, and ignores the error. [route.ts:150](app/api/data/%5Bcollection%5D/route.ts#L150)
- **Live evidence:** 14 sites share values. One logger ID is on 11 sites and one SIM is on 12.

**F6. Settings problems.**
- Unsaved edits on General & SLA are wiped by the 15-second refresh. [SettingsView.tsx:76](components/ula/settings/SettingsView.tsx#L76)
- "Relaxed" photo policy always saves as "strict". [settings/route.ts:52](app/api/settings/route.ts#L52)
- A CMC share, minimum PR or minimum CUF of 0 is replaced by the default.

**F7. A failed contract upload looks successful.** The file name is stored as if the document exists. No live record is affected yet. [ContractFormModal.tsx:56](components/contracts/ContractFormModal.tsx#L56)

**F8. A custom payment source breaks the receipt form.** The calculation supports only the two built-in sources. [payment-logic.ts:29](components/ula/payments/payment-logic.ts#L29)

**F9. Monitoring records are hard to edit.** "First data received" is a timestamp in the database but a date in the form, so it reloads blank.

**F10. Lists are capped without warning.**
- The activity log loads 500 of 777 entries, and its caption wrongly says "recorded in this browser".
- Supabase normally returns at most 1,000 rows per request, so larger tables would be cut off (46 beneficiaries today).

**F11. Errors that are hidden.** Failed activity-log writes, guidance preferences and file deletions are not shown to the user. The backup export skips a table that failed to load, without saying so.

**F12. Simultaneous edits overwrite each other.** Each save sends the whole record, so the last person to save wins.

### Hardcoded values

| Where | Verdict |
|---|---|
| 21 form dropdown lists | Database-backed in design; need the F4 fix |
| Entity and role lists on Sign up | Hardcoded; move to the database, or remove with S1 |
| Payment sources in reports and calculations | Hardcoded; see F8 |
| Install checklist, photo list, CMC checks, stages, status filters | Fixed by workflow rules; safe to keep in code |
| Tender defaults (rate card, SLA) | Fallback only; live values come from Settings |
| `ModulePlaceholder.tsx` | Unused; not shown on any page |
| Districts, circles, divisions | Database-backed, but empty: add them in Settings > Areas |

### Missing database objects

| Object | Effect | SQL |
|---|---|---|
| `serial_no` on 13 tables | Blank serial numbers | A3 |
| `beneficiaries.reference_no` | Blank references, F5 | B2 |
| Dropdown rows | F4 | A4 |
| Foreign key: purchase order to lot | Orphans possible | A2 |
| Unique logger and SIM indexes | F5 | B1 |

All other link columns have working foreign keys, with no orphaned links.

### Migration files

The 7 committed files in `supabase/migrations` are deleted from disk but recoverable from git. `20261223_dropdown_management.sql` was never committed and I found no copy. Part A4 replaces it. I did not restore or change anything there.

## 4. What to do, in order

1. **Take a backup**, then run **Part 0** and keep the output.
2. **Run Part A.** It is safe now.
3. **Add two server variables** locally and on hosting: `SUPABASE_SERVICE_ROLE_KEY` (Supabase > Project Settings > API Keys) and `AUTH_SESSION_SECRET` (a long random string). Restart. Everyone will need to log in again. Never prefix them with `NEXT_PUBLIC_`.
4. **Correct the 14 duplicate logger/SIM values** with the real numbers, then run **Part B**.
5. **Review Part C** (the 23 unlinked sites and the stock entries).
6. **Code fixes** for S1, S3, S4 and F1 to F12.
7. **Run Part D last**: D1 after step 3 is tested on every server, D2 only after file links are updated in code.

## 5. Code work after the SQL

| Priority | Work |
|---|---|
| 1 | Close open sign-up, enforce read permissions, hash passwords at next login |
| 2 | Send `null` when removing links; save linked records in one database transaction |
| 3 | Wait for the database before showing success or writing the activity log |
| 4 | Fix settings, dropdown, contract upload, payment source and file link issues |
| 5 | Load large tables in pages; show hidden errors |
