# ACTION_PLAN_BUDGET_API.md

Concise engineering action plan for implementing the **Enterprise Budget Management & Planning API** in this NestJS repository, strictly following `AGENTS.md` and `procurement/budget_spec.md` (v1.6).

---

## 0. Mandatory `AGENTS.md` Guardrails (Non-Negotiable)

1. **Test Location:** NEVER place `*.spec.ts` or `*.test.ts` inside `src/`. Mirror paths under `test/` using `src/...` imports. Run targeted tests with `npx jest test/<path>/<file>.spec.ts`.
2. **Entity Location & Naming:** NEVER place `*.entity.ts` inside feature folders.
   - Core Budget entities → `src/common/Entities/pursys/table/<UPPERCASE_TABLE>.entity.ts` with `@Entity({ name: '<TABLE>', schema: 'PURSYS', database: 'pursys' })`.
   - Approval Form (`IEBGP_*`) entities → `src/common/Entities/webform/table/<UPPERCASE_TABLE>.entity.ts` with `@Entity({ name: '<TABLE>', schema: 'WEBFORM', database: 'webform' })`.
3. **Multi-Table / Multi-Step Transactions:**
   - Every multi-table or multi-step write MUST go through `<object>.repository.ts` extending `BaseRepository` (`src/common/repositories/base-repository.ts`) with `@InjectDataSource('mitsuConnection') ds: DataSource`, using `this.getRepository(Entity)` / `this.manager`.
   - NEVER perform transactional writes via `@InjectRepository(...)` inside a Service.
   - Every transactional controller endpoint MUST be decorated with `@UseTransaction('mitsuConnection')` (add `@UseForceTransaction()` when spanning multiple repositories/services).
4. **Composite Key Standardization (`IEBGP_*`):**
   - `budget_spec.md` refers to the 5-field key as `nno, vorgno, cyear, cyear2, runno`.
   - Align DB columns and TypeORM entities with existing `WEBFORM.FORM` / `IETS_FORM` / `PURPO_FORM` convention: **`NFRMNO`, `VORGNO`, `CYEAR`, `CYEAR2`, `NRUNNO`**. Map route/DTO aliases if frontend sends `nno`/`runno`.
5. **Pre-Completion Verification:** Run `npx jest` on all new specs under `test/` and `npm run build` after each phase.

---

## 1. Module Architecture

- **Core Budget Module (Phases 1–5):** `src/pursys/budget/` (imported into `PursysModule`)
  - Sub-folders: `cycles/`, `categories/`, `gl-mapping/`, `plans/`, `control/`, `transactions/`, `shared-pools/`, `reports/`
- **Approval Form Module (Phase 6 — Final Phase, Separate Module):** `src/webform/ieform/ie-bgp/` (imported into `IeModule` / `WebformModule`)
  - Isolated from `pursys` so Documents Form (`@amec/webasset`) lifecycle stays under `webform/ieform`.

---

## 2. Phase Breakdown & Execution Checklist

### Phase 1: Database Schema & Core Entities (`PURSYS`)
- [ ] **1.1 SQL Migrations:** Add `sql/migrations/mysql/010_create_budget_core_tables.sql` and `sql/migrations/oracle/010_create_budget_core_tables.sql` (7 core tables: `BUDGET_CYCLES`, `BUDGET_MAIN_TYPES`, `BUDGET_CATEGORIES`, `BUDGET_PLANS`, `BUDGET_LINES`, `BUDGET_PAYMENT_PLANS`, `BUDGET_TRANSACTIONS`).
- [ ] **1.2 TypeORM Entities:** Create 7 UPPERCASE entities in `src/common/Entities/pursys/table/` with both `schema: 'PURSYS'` and `database: 'pursys'`.
- [ ] **1.3 Module Scaffold:** Create `src/pursys/budget/budget.module.ts`, register entities on `mitsuConnection`, and import into `src/pursys/pursys.module.ts`.
- [ ] **1.4 Verify:** `npm run build` passes cleanly.

### Phase 2: Master Setup APIs (Main Types, Category Tree, GL Mapping, Cycles & Roll-over)
- [ ] **2.1 Main Types & Category Tree (`categories/`):**
  - Endpoints: `GET/POST/PATCH /budget/main-types`, `GET /budget/categories/tree`, `POST /budget/categories`, `PATCH /budget/categories/:id`, `PATCH /budget/categories/:id/status`.
  - Enforce RBAC: Accounting manages 2-digit main types, `SHARED_DEF`, `SHARED_POOL`; Departments manage own `DEPT` sub-categories.
  - Use `BudgetCategoryRepository` (`BaseRepository`) + `@UseTransaction('mitsuConnection')` when adding/reparenting nodes so parent `IS_LEAF` flips atomically (`1 → 0`). Block deactivation if referenced by active `BUDGET_LINES`.
- [ ] **2.2 GL Account Mapping (`gl-mapping/`):**
  - Endpoints: `GET /budget/gl-mapping`, `PATCH /budget/gl-mapping/:categoryId`, `POST /budget/gl-mapping/bulk`.
  - Accounting-only RBAC; enforce leaf-only `N:1` GL mapping; bulk update uses `BudgetCategoryRepository` + `@UseTransaction('mitsuConnection')`.
- [ ] **2.3 Budget Cycles & Annual Roll-over (`cycles/`):**
  - Endpoints: `GET /budget/cycles`, `POST /budget/cycles`, `PATCH /budget/cycles/:id`, `POST /budget/cycles/:id/rollover`.
  - Fiscal year = Apr–Mar (`fiscal_month` 1=Apr .. 12=Mar); cycles = `OB | MYR | FYR`; `LOCKED_UNTIL_MONTH` enforces actual lock in MYR/FYR.
  - Roll-over (`POST /budget/cycles/:id/rollover`) uses `BudgetCycleRepository` + `@UseTransaction('mitsuConnection') @UseForceTransaction()`: copies previous FY `OB` (`Y1 → Y0`, `Y2 → Y1 REFERENCE_TOTAL_THB`, `Y3 → Y2`, `Y4 → Y3`, `Y4 = 0`).
- [ ] **2.4 Unit Tests:** Add specs under `test/pursys/budget/` and verify with `npx jest` + `npm run build`.

### Phase 3: Budget Plan Workspace, Payment Offset Calculator & Excel Engine
- [ ] **3.1 Workspace Read & Auto-Rollup (`plans/`):**
  - Endpoints: `GET /budget/plans`, `GET /budget/plans/:id`.
  - Return 5-year structure (`Y0`, `Y1` monthly; `Y2–Y4` annual), auto-rollup totals from leaf nodes up to parent categories and 2-digit main types, locked month indicators, `REFERENCE_TOTAL_THB`, and payment schedules.
- [ ] **3.2 Auto-Offset Payment Calculator:**
  - Endpoint: `POST /budget/plans/payment-preview`.
  - Pure domain service shifting `(targetYear, fiscalMonth)` by `+paymentOffsetMonths` (handling cross-fiscal-year rollover, e.g., Mar +1 → Apr next FY) while preserving manual override splits (`IS_MANUAL_OVERRIDE = 1`).
- [ ] **3.3 Excel Export / Import:**
  - Endpoints: `GET /budget/plans/:id/excel-template`, `POST /budget/plans/:id/excel-import/validate`, `POST /budget/plans/:id/excel-import`.
  - Validate leaf-only rows, MYR/FYR locked months (reject edits on months `<= LOCKED_UNTIL_MONTH`), non-negative THB decimals, and valid category IDs.
- [ ] **3.4 Unit Tests:** Test cross-FY offset math, rollup aggregation, and Excel validation edge cases in `test/pursys/budget/plans/`.

### Phase 4: Budget Control (YTD Soft Warning), PR/PO Ledger & Shared Pool Tracking
- [ ] **4.1 YTD Soft-Control Check (`control/`):**
  - Endpoint: `POST /budget/control/check-ytd`.
  - Compute `YTD Budget (Apr..txMonth) - YTD Commitment - YTD Actual` in THB. Return `{ isOverBudget, warningMessage, ytdBudget, ytdCommitted, ytdActual, ytdAvailable }` — soft warning only, never hard-block.
- [ ] **4.2 PR/PO Commitment, Release & Actual (`transactions/`):**
  - Endpoints: `POST /budget/transactions/commit`, `POST /budget/transactions/release`, `POST /budget/transactions/actual`, `GET /budget/transactions`.
  - Convert foreign currency to THB (`ORIG_AMOUNT * EXCHANGE_RATE`).
  - Log `CONSUMER_DIV_ID`, `CONSUMER_DEPT_ID`, `CONSUMER_COST_CENTER_ID` (mandatory for `SHARED_POOL`).
  - `actual` atomically inserts `ACTUAL` row and clears/offsets matching `COMMITMENT` row via `BudgetTransactionRepository` (`BaseRepository`) + `@UseTransaction('mitsuConnection')`.
- [ ] **4.3 Shared Pool Monitor (`shared-pools/`):**
  - Endpoints: `GET /budget/shared-pools`, `GET /budget/shared-pools/:categoryId/consumers`.
  - Aggregate pool totals and consumer drill-down by Division / Department / Cost Center.
- [ ] **4.4 Unit Tests:** Verify FX→THB conversion, YTD warning math, commitment-to-actual clearing, and Shared Pool consumer tracking in `test/pursys/budget/`.

### Phase 5: Dashboard, 5 Core Reports & Excel Export
- [ ] **5.1 Report Visibility Service (`reports/`):**
  - Default source = approved `BUDGET_PLANS` / `BUDGET_LINES` / `BUDGET_PAYMENT_PLANS`.
  - `?includeInReview=true` allowed ONLY for `Accounting` and `Management` roles (reject or strip for other roles).
  - Define an injectable `InReviewBudgetProvider` token (returns `[]` until Phase 6 binds the `IEBGP_*` implementation) so Phase 5 is independently testable and deployable.
- [ ] **5.2 Dashboard & 5 Report Endpoints:**
  - `GET /budget/dashboard`
  - `GET /budget/reports/actual-vs-budget` (Monthly / YTD / Full-Year; filter Org, Category, GL)
  - `GET /budget/reports/variance` (`OB` vs `MYR` vs `FYR` vs `Actual`, THB & %)
  - `GET /budget/reports/five-year` (`Y0–Y4` trend by Div / Dept / Main Type)
  - `GET /budget/reports/shared-pool-usage` (Consumer breakdown)
  - `GET /budget/reports/cash-flow` (Monthly cash outflow forecast across FY boundaries by payment month, Org, GL; Accounting/Management)
  - `GET /budget/reports/:reportType/export` (Excel export)
- [ ] **5.3 Unit Tests:** Verify RBAC visibility rules, variance math, and cash-flow cross-FY grouping in `test/pursys/budget/reports/`.

### Phase 6 (FINAL PHASE — Separate Module): `IEBGP_` Documents Form & Publish-on-Approval
- [ ] **6.1 SQL Migrations:** Add `sql/migrations/mysql/011_create_iebgp_form_tables.sql` and `sql/migrations/oracle/011_create_iebgp_form_tables.sql` (`IEBGP_FORM`, `IEBGP_FORM_DETAIL`, `IEBGP_PAYMENT_PLAN` in `WEBFORM`/`webform` schema + `FORMMST` registration).
- [ ] **6.2 TypeORM Entities:** Create `IEBGP_FORM.entity.ts`, `IEBGP_FORM_DETAIL.entity.ts`, `IEBGP_PAYMENT_PLAN.entity.ts` in `src/common/Entities/webform/table/` with `@Entity({ name: '...', schema: 'WEBFORM', database: 'webform' })` and 5-field PK (`NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO`) joined to `WEBFORM.FORM`.
- [ ] **6.3 `IeBgpModule` (`src/webform/ieform/ie-bgp/`):**
  - Endpoints:
    - `GET /webform/ieform/ie-bgp` (List forms)
    - `GET /webform/ieform/ie-bgp/:nfrmno/:vorgno/:cyear/:cyear2/:nrunno` (Form detail + payment plan + prior-cycle diff + Documents Form flow)
    - `POST /webform/ieform/ie-bgp/draft` (Save/replace draft header + details + payment plans)
    - `POST /webform/ieform/ie-bgp/:nfrmno/:vorgno/:cyear/:cyear2/:nrunno/submit` (`DRAFT → IN_REVIEW`, initiate `@amec/webasset` Documents Form flow)
    - `POST /webform/ieform/ie-bgp/:nfrmno/:vorgno/:cyear/:cyear2/:nrunno/approve` (Advance flow; on final `APPROVED`, atomically publish to `BUDGET_PLANS`, `BUDGET_LINES`, `BUDGET_PAYMENT_PLANS` with `IS_SNAPSHOT = 1` and `SRC_*` 5-key link)
    - `POST /webform/ieform/ie-bgp/:nfrmno/:vorgno/:cyear/:cyear2/:nrunno/reject` (`IN_REVIEW → REJECTED`)
  - Use `IeBgpRepository` + `BudgetPlanRepository` (both extending `BaseRepository`) with `@UseTransaction('mitsuConnection') @UseForceTransaction()` on all write endpoints.
- [ ] **6.4 Bind `InReviewBudgetProvider`:** Implement provider reading `IEBGP_*` where `STATUS = 'IN_REVIEW'` (excluding `DRAFT`/`REJECTED`), tagging rows with `isPendingApproval: true` / `[Pending Approval]` for Phase 5 reports.
- [ ] **6.5 Integration & Unit Tests:** Add specs under `test/webform/ieform/ie-bgp/` verifying draft replacement, MYR/FYR lock enforcement, rollback on publish failure, and `IN_REVIEW` report preview. Run `npx jest` and `npm run build`.

---

## 3. Single-Phase Agent Handoff Prompts

Use one prompt per coding session to keep context clean and token usage low:

- **Phase 1:** `Read AGENTS.md and docs/ACTION_PLAN_BUDGET_API.md. Execute Phase 1 only (SQL migrations 010 for MySQL/Oracle, 7 PURSYS entities in src/common/Entities/pursys/table/, and BudgetModule scaffold). Run npm run build and verify checklist.`
- **Phase 2:** `Read AGENTS.md and docs/ACTION_PLAN_BUDGET_API.md. Execute Phase 2 only (Main Types, Category Tree, GL Mapping, Budget Cycles, Annual Roll-over) using BaseRepository + @UseTransaction('mitsuConnection'). Add tests under test/pursys/budget/ and run npx jest + npm run build.`
- **Phase 3:** `Read AGENTS.md and docs/ACTION_PLAN_BUDGET_API.md. Execute Phase 3 only (Budget Plan Workspace rollup, Auto-Offset Payment Calculator, Excel Template Export/Import Validation). Add tests under test/pursys/budget/plans/ and run npx jest + npm run build.`
- **Phase 4:** `Read AGENTS.md and docs/ACTION_PLAN_BUDGET_API.md. Execute Phase 4 only (YTD Soft-Control Check, PR/PO Commitment/Release/Actual Ledger with FX->THB & Consumer tracking, Shared Pool Monitor). Add tests under test/pursys/budget/ and run npx jest + npm run build.`
- **Phase 5:** `Read AGENTS.md and docs/ACTION_PLAN_BUDGET_API.md. Execute Phase 5 only (Dashboard, 5 Core Reports, Excel Export, and InReviewBudgetProvider token with Accounting/Management RBAC). Add tests under test/pursys/budget/reports/ and run npx jest + npm run build.`
- **Phase 6:** `Read AGENTS.md and docs/ACTION_PLAN_BUDGET_API.md. Execute Phase 6 only inside src/webform/ieform/ie-bgp/ (SQL migrations 011, 3 WEBFORM IEBGP_* entities with 5-field key NFRMNO/VORGNO/CYEAR/CYEAR2/NRUNNO, Draft/Submit/Approve+Publish/Reject endpoints with @UseTransaction + @UseForceTransaction, and bind InReviewBudgetProvider). Add tests under test/webform/ieform/ie-bgp/ and run npx jest + npm run build.`
