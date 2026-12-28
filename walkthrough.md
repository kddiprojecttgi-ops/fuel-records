# Security Summary

**Reviewed Files**: 24
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| CSV Formula Injection | `src/utils/csvExport.ts` | 10 | User-supplied text (`party`, `note`, `depotName`) starting with `=`, `+`, `-`, `@`, tab, or CR was written directly to exported CSV files, allowing spreadsheet formula execution when opened in Excel. | Medium | Fixed | Added `FORMULA_TRIGGER_RE` prefix neutralization (`'`) on all exported text cells while preserving pure numeric columns. |
| NaN / Unbounded Settings & Payload Size | `server/apiApp.ts` | 648 | `PUT /api/settings` accepted `NaN`/non-finite alert thresholds and `POST /api/transactions/bulk` had no upper bound on transaction array length, risking server errors or heavy ledger replay DoS. | Medium | Fixed | Enforced `Number.isFinite` and `[0, 1_000_000]` bounds on alert thresholds, capped bulk imports at `5000` records, and added explicit JSON parse error handling. |
| Unvalidated Path Parameters | `server/apiApp.ts` | 455 | `PUT /api/transactions/:id` and `DELETE /api/transactions/:id` queried the database before checking whether `:id` was a valid UUID format. | Low | Fixed | Added early `UUID_REGEX` validation returning HTTP `400` before hitting Supabase. |
| Weak Fallback ID & Unsanitized JSON Backup Import | `src/utils/storage.ts`, `src/components/SettingsPage.tsx` | 30, 134 | Backup JSON imports passed unvalidated transaction objects and settings directly into state/API calls, and fallback ID generation used `Math.random()`. | Medium | Fixed | Replaced fallback ID generation with `crypto.getRandomValues` RFC4122 v4 UUIDs and added `sanitizeImportedTransactions` and `sanitizeSettingsInput` with a 2MB file size guard. |
| Missing Defensive Response Headers | `server/apiApp.ts`, `vercel.json` | 375, 1 | Express exposed `X-Powered-By` and omitted `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy` headers. | Low | Fixed | Disabled `x-powered-by` and added `nosniff`, `strict-origin-when-cross-origin`, `Permissions-Policy`, and `Cache-Control: no-store` on `/api/*`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server/apiApp.ts`, `.env.example` | `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are read exclusively on the server via `process.env`, never exposed to browser bundles or logged. |
| Database Queries & Integrity | `server/apiApp.ts`, `supabase/schema.sql` | Uses Supabase SDK parameterized filters/RPC (`sync_fuel_ledger`), RLS enabled on all tables, RPC execute restricted to `service_role`, and chronological replay prevents negative fuel stock. |
| Safe Rendering | `src/components/*.tsx` | React JSX text bindings only; zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval` usage across the codebase. |
| Dependency Security | `package.json`, `bun.lock` | `bun audit` verified zero runtime dependency vulnerabilities (3 moderate dev-only advisories confined to `vite-plugin-pwa > workbox-build`). |

## PoC Verification

### CSV Formula Injection Neutralization

#### Summary
| Field | Value |
|---|---|
| Issue Type | CSV Formula / DDE Injection |
| Impact | Medium |
| Affected File | `src/utils/csvExport.ts:10` |
| Test Scenario | Export a transaction whose `party` field is `=cmd\|' /C calc'!A0` or `+SUM(1,2)` |

#### How It Was Fixed
`escapeCsvCell` now checks text cells against `FORMULA_TRIGGER_RE = /^[\s\u00A0]*[=+\-@\t\r]/` and prepends a single quote `'` before standard CSV quoting.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `downloadTransactionsCsv` passes `tx.party` (`=cmd\|' /C calc'!A0`) into `escapeCsvCell` | Enters cell sanitizer |
| 2 | `typeof value === 'number'` is `false`; `FORMULA_TRIGGER_RE.test(raw)` matches leading `=` | Prepends `'` (`'=cmd\|' /C calc'!A0`) |
| 3 | Cell is emitted into the UTF-8 BOM CSV blob | **Handled Safely** (rendered as literal text in Excel) |

#### Conclusion
**Fix Verified** - Spreadsheet formula triggers in text cells are neutralized before CSV generation.

---

### Settings NaN Injection & Bulk Array Bound Check

#### Summary
| Field | Value |
|---|---|
| Issue Type | Input Validation / Unbounded Payload |
| Impact | Medium |
| Affected File | `server/apiApp.ts:535, 648` |
| Test Scenario | `PUT /api/settings` with `{"lowStockAlertCans":{"petrol":"invalid"}}` and `POST /api/transactions/bulk` with > 5000 items |

#### How It Was Fixed
`PUT /api/settings` verifies plain-object body structure and validates `Number.isFinite` and `[0, 1_000_000]` bounds; `POST /api/transactions/bulk` enforces `rawList.length <= 5000`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request reaches `PUT /api/settings` or `POST /api/transactions/bulk` | Enters route handler |
| 2 | `Number("invalid")` evaluates to `NaN`, failing `Number.isFinite(rawPetrol)` (or `rawList.length > 5000`) | Rejected at validation guard |
| 3 | Handler returns HTTP `400` JSON error before touching Supabase | **Handled Safely** |

#### Conclusion
**Fix Verified** - Malformed settings numbers and oversized bulk arrays are rejected before database execution.

---

### Malformed UUID Parameter & JSON Import Sanitization

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Path Parameter & Backup Import Deserialization |
| Impact | Medium |
| Affected File | `server/apiApp.ts:455`, `src/utils/storage.ts:75`, `src/components/SettingsPage.tsx:134` |
| Test Scenario | `DELETE /api/transactions/not-a-uuid` and importing a crafted JSON backup with invalid transaction unit/quantity |

#### How It Was Fixed
API `:id` routes reject non-UUID strings early with HTTP `400`, and `handleImportJson` enforces a 2MB limit plus `sanitizeImportedTransactions` and `sanitizeSettingsInput`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `DELETE /api/transactions/not-a-uuid` enters route; or crafted JSON file is selected in `SettingsPage` | Enters validation |
| 2 | `UUID_REGEX.test(id)` returns `false` on server; `sanitizeImportedTransactions` rejects invalid item fields on client | Validation fails cleanly |
| 3 | Returns HTTP `400` / inline error banner without mutating DB or localStorage | **Handled Safely** |

#### Conclusion
**Fix Verified** - Both malformed `:id` API calls and tampered JSON backup imports are blocked before state mutation.
