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
- [x] **1.1 SQL Migrations:** Add `sql/migrations/mysql/010_create_budget_core_tables.sql` and `sql/migrations/oracle/010_create_budget_core_tables.sql` (7 core tables: `BUDGET_CYCLES`, `BUDGET_MAIN_TYPES`, `BUDGET_CATEGORIES`, `BUDGET_PLANS`, `BUDGET_LINES`, `BUDGET_PAYMENT_PLANS`, `BUDGET_TRANSACTIONS`).
- [x] **1.2 TypeORM Entities:** Create 7 UPPERCASE entities in `src/common/Entities/pursys/table/` with both `schema: 'PURSYS'` and `database: 'pursys'`.
- [x] **1.3 Module Scaffold:** Create `src/pursys/budget/budget.module.ts`, register entities on `mitsuConnection`, and import into `src/pursys/pursys.module.ts`.
- [x] **1.4 Verify:** `npm run build` passes cleanly.

### Phase 2: Master Setup APIs (Main Types, Category Tree, GL Mapping, Cycles & Roll-over)
- [x] **2.1 Main Types & Category Tree (`categories/`):**
  - Endpoints: `GET/POST/PATCH /budget/main-types`, `GET /budget/categories/tree`, `POST /budget/categories`, `PATCH /budget/categories/:id`, `PATCH /budget/categories/:id/status`.
  - Enforce RBAC: Accounting manages 2-digit main types, `SHARED_DEF`, `SHARED_POOL`; Departments manage own `DEPT` sub-categories.
  - Use `BudgetCategoryRepository` (`BaseRepository`) + `@UseTransaction('mitsuConnection')` when adding/reparenting nodes so parent `IS_LEAF` flips atomically (`1 → 0`). Block deactivation if referenced by active `BUDGET_LINES`.
- [x] **2.2 GL Account Mapping (`gl-mapping/`):**
  - Endpoints: `GET /budget/gl-mapping`, `PATCH /budget/gl-mapping/:categoryId`, `POST /budget/gl-mapping/bulk`.
  - Accounting-only RBAC; enforce leaf-only `N:1` GL mapping; bulk update uses `BudgetCategoryRepository` + `@UseTransaction('mitsuConnection')`.
- [x] **2.3 Budget Cycles & Annual Roll-over (`cycles/`):**
  - Endpoints: `GET /budget/cycles`, `POST /budget/cycles`, `PATCH /budget/cycles/:id`, `POST /budget/cycles/:id/rollover`.
  - Fiscal year = Apr–Mar (`fiscal_month` 1=Apr .. 12=Mar); cycles = `OB | MYR | FYR`; `LOCKED_UNTIL_MONTH` enforces actual lock in MYR/FYR.
  - Roll-over (`POST /budget/cycles/:id/rollover`) uses `BudgetCycleRepository` + `@UseTransaction('mitsuConnection') @UseForceTransaction()`: copies previous FY `OB` (`Y1 → Y0`, `Y2 → Y1 REFERENCE_TOTAL_THB`, `Y3 → Y2`, `Y4 → Y3`, `Y4 = 0`).
- [x] **2.4 Unit Tests:** Add specs under `test/pursys/budget/` and verify with `npx jest` + `npm run build`.

### Phase 3: Budget Plan Workspace, Payment Offset Calculator & Excel Engine
- [x] **3.1 Workspace Read & Auto-Rollup (`plans/`):**
  - Endpoints: `GET /budget/plans`, `GET /budget/plans/:id`.
  - Return 5-year structure (`Y0`, `Y1` monthly; `Y2–Y4` annual), auto-rollup totals from leaf nodes up to parent categories and 2-digit main types, locked month indicators, `REFERENCE_TOTAL_THB`, and payment schedules.
- [x] **3.2 Auto-Offset Payment Calculator:**
  - Endpoint: `POST /budget/plans/payment-preview`.
  - Pure domain service shifting `(targetYear, fiscalMonth)` by `+paymentOffsetMonths` (handling cross-fiscal-year rollover, e.g., Mar +1 → Apr next FY) while preserving manual override splits (`IS_MANUAL_OVERRIDE = 1`).
- [x] **3.3 Excel Export / Import:**
  - Endpoints: `GET /budget/plans/:id/excel-template`, `POST /budget/plans/:id/excel-import/validate`, `POST /budget/plans/:id/excel-import`.
  - Validate leaf-only rows, MYR/FYR locked months (reject edits on months `<= LOCKED_UNTIL_MONTH`), non-negative THB decimals, and valid category IDs.
- [x] **3.4 Unit Tests:** Test cross-FY offset math, rollup aggregation, and Excel validation edge cases in `test/pursys/budget/plans/`.

### Phase 4: Budget Control (YTD Soft Warning), PR/PO Ledger & Shared Pool Tracking
- [x] **4.1 YTD Soft-Control Check (`control/`):**
  - Endpoint: `POST /budget/control/check-ytd`.
  - Compute `YTD Budget (Apr..txMonth) - YTD Commitment - YTD Actual` in THB. Return `{ isOverBudget, warningMessage, ytdBudget, ytdCommitted, ytdActual, ytdAvailable }` — soft warning only, never hard-block.
- [x] **4.2 PR/PO Commitment, Release & Actual (`transactions/`):**
  - Endpoints: `POST /budget/transactions/commit`, `POST /budget/transactions/release`, `POST /budget/transactions/actual`, `GET /budget/transactions`.
  - Convert foreign currency to THB (`ORIG_AMOUNT * EXCHANGE_RATE`).
  - Log `CONSUMER_DIV_ID`, `CONSUMER_DEPT_ID`, `CONSUMER_COST_CENTER_ID` (mandatory for `SHARED_POOL`).
  - `actual` atomically inserts `ACTUAL` row and clears/offsets matching `COMMITMENT` row via `BudgetTransactionRepository` (`BaseRepository`) + `@UseTransaction('mitsuConnection')`.
- [x] **4.3 Shared Pool Monitor (`shared-pools/`):**
  - Endpoints: `GET /budget/shared-pools`, `GET /budget/shared-pools/:categoryId/consumers`.
  - Aggregate pool totals and consumer drill-down by Division / Department / Cost Center.
- [x] **4.4 Unit Tests:** Verify FX→THB conversion, YTD warning math, commitment-to-actual clearing, and Shared Pool consumer tracking in `test/pursys/budget/`.

### Phase 5: Dashboard, 5 Core Reports & Excel Export
- [x] **5.1 Report Visibility Service (`reports/`):**
  - Default source = approved `BUDGET_PLANS` / `BUDGET_LINES` / `BUDGET_PAYMENT_PLANS`.
  - `?includeInReview=true` allowed ONLY for `Accounting` and `Management` roles (reject or strip for other roles).
  - Define an injectable `InReviewBudgetProvider` token (returns `[]` until Phase 6 binds the `IEBGP_*` implementation) so Phase 5 is independently testable and deployable.
- [x] **5.2 Dashboard & 5 Report Endpoints:**
  - `GET /budget/dashboard`
  - `GET /budget/reports/actual-vs-budget` (Monthly / YTD / Full-Year; filter Org, Category, GL)
  - `GET /budget/reports/variance` (`OB` vs `MYR` vs `FYR` vs `Actual`, THB & %)
  - `GET /budget/reports/five-year` (`Y0–Y4` trend by Div / Dept / Main Type)
  - `GET /budget/reports/shared-pool-usage` (Consumer breakdown)
  - `GET /budget/reports/cash-flow` (Monthly cash outflow forecast across FY boundaries by payment month, Org, GL; Accounting/Management)
  - `GET /budget/reports/:reportType/export` (Excel export)
- [x] **5.3 Unit Tests:** Verify RBAC visibility rules, variance math, and cash-flow cross-FY grouping in `test/pursys/budget/reports/`.

### Phase 6 (FINAL PHASE — Separate Module): `IEBGP_` Documents Form & Publish-on-Approval
- [x] **6.1 SQL Migrations:** Add `sql/migrations/mysql/011_create_iebgp_form_tables.sql` and `sql/migrations/oracle/011_create_iebgp_form_tables.sql` (`IEBGP_FORM`, `IEBGP_FORM_DETAIL`, `IEBGP_PAYMENT_PLAN` in `WEBFORM`/`webform` schema + `FORMMST` registration).
- [x] **6.2 TypeORM Entities:** Create `IEBGP_FORM.entity.ts`, `IEBGP_FORM_DETAIL.entity.ts`, `IEBGP_PAYMENT_PLAN.entity.ts` in `src/common/Entities/webform/table/` with `@Entity({ name: '...', schema: 'WEBFORM', database: 'webform' })` and 5-field PK (`NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO`) joined to `WEBFORM.FORM`.
- [x] **6.3 `IeBgpModule` (`src/webform/ieform/ie-bgp/`):**
  - Endpoints:
    - `GET /webform/ieform/ie-bgp` (List forms)
    - `GET /webform/ieform/ie-bgp/:nfrmno/:vorgno/:cyear/:cyear2/:nrunno` (Form detail + payment plan + prior-cycle diff + Documents Form flow)
    - `POST /webform/ieform/ie-bgp/draft` (Save/replace draft header + details + payment plans)
    - `POST /webform/ieform/ie-bgp/:nfrmno/:vorgno/:cyear/:cyear2/:nrunno/submit` (`DRAFT → IN_REVIEW`, initiate `@amec/webasset` Documents Form flow)
    - `POST /webform/ieform/ie-bgp/:nfrmno/:vorgno/:cyear/:cyear2/:nrunno/approve` (Advance flow; on final `APPROVED`, atomically publish to `BUDGET_PLANS`, `BUDGET_LINES`, `BUDGET_PAYMENT_PLANS` with `IS_SNAPSHOT = 1` and `SRC_*` 5-key link)
    - `POST /webform/ieform/ie-bgp/:nfrmno/:vorgno/:cyear/:cyear2/:nrunno/reject` (`IN_REVIEW → REJECTED`)
  - Use `IeBgpRepository` + `BudgetPlanRepository` (both extending `BaseRepository`) with `@UseTransaction('mitsuConnection') @UseForceTransaction()` on all write endpoints.
- [x] **6.4 Bind `InReviewBudgetProvider`:** Implement provider reading `IEBGP_*` where `STATUS = 'IN_REVIEW'` (excluding `DRAFT`/`REJECTED`), tagging rows with `isPendingApproval: true` / `[Pending Approval]` for Phase 5 reports.
- [x] **6.5 Integration & Unit Tests:** Add specs under `test/webform/ieform/ie-bgp/` verifying draft replacement, MYR/FYR lock enforcement, rollback on publish failure, and `IN_REVIEW` report preview. Run `npx jest` and `npm run build`.

---

## 3. Tiered Sub-Agent Workflow & Ready-to-Use Per-Phase Prompts

Token-efficient execution strategy:
- **Phase 1–2 (Entities & CRUD):** Single Agent (`hydrogen`, `medium`) + deterministic shell checks (`find`, `npx jest`, `npm run build`). No Reviewer sub-agent needed.
- **Phase 3–6 (Complex Domain, Transactions, RBAC, Cross-Schema Publish):** 2-Subagent flow — `[Coder]` (`hydrogen`, `high`) implements & runs deterministic checks, then `[Reviewer]` (`neon`, `medium`) audits **`git diff` only** for business logic, RBAC, edge cases, and transaction boundaries.

### Phase 1 Prompt — Single Agent (`hydrogen`, `medium`)
```text
Model: hydrogen (effort: medium). Single agent — no reviewer sub-agent.
Read `AGENTS.md`, `docs/ACTION_PLAN_BUDGET_API.md` (Phase 1), and `sql/migrations/mysql/010_create_budget_core_tables.sql` + `sql/migrations/oracle/010_create_budget_core_tables.sql`.
Execute Phase 1 ONLY:
1. Create 7 UPPERCASE TypeORM entities in `src/common/Entities/pursys/table/` matching migration 010 (both `schema: 'PURSYS'` and `database: 'pursys'`). Inspect `QUOTATIONS.entity.ts` first for repo style.
2. Scaffold `src/pursys/budget/budget.module.ts`, register entities on `mitsuConnection`, and import into `src/pursys/pursys.module.ts`.
3. Run deterministic checks:
   - `find src -name '*.spec.ts' -o -name '*.test.ts'` (must be empty)
   - `npm run build`
4. Check off Phase 1 items in `docs/ACTION_PLAN_BUDGET_API.md` and report concise results.
```

### Phase 2 Prompt — Single Agent (`hydrogen`, `medium`)
```text
Model: hydrogen (effort: medium). Single agent — no reviewer sub-agent.
Read `AGENTS.md` and `docs/ACTION_PLAN_BUDGET_API.md` (Phase 2).
Execute Phase 2 ONLY inside `src/pursys/budget/` (`categories/`, `gl-mapping/`, `cycles/`):
1. Implement Main Types, unlimited-depth Category Tree (atomic parent `IS_LEAF` flip), Accounting-only GL `N:1` single & bulk mapping, Budget Cycles (`OB`/`MYR`/`FYR`, Apr–Mar, `LOCKED_UNTIL_MONTH`), and Annual Roll-over (`Y1->Y0`, `Y2->Y1 REFERENCE_TOTAL_THB`, `Y3->Y2`, `Y4->Y3`, `Y4=0`).
2. Follow `AGENTS.md`: all multi-table/multi-step writes MUST use `<object>.repository.ts` extending `BaseRepository` (`@InjectDataSource('mitsuConnection')`) + `@UseTransaction('mitsuConnection')` (+ `@UseForceTransaction()` for roll-over). NEVER use `@InjectRepository` for transactional writes in services.
3. Add unit tests under `test/pursys/budget/` (NEVER inside `src/`).
4. Run deterministic checks:
   - `find src -name '*.spec.ts' -o -name '*.test.ts'` (empty)
   - `npx jest test/pursys/budget/`
   - `npm run build`
5. Check off Phase 2 items in `docs/ACTION_PLAN_BUDGET_API.md` and report concise results.
```

### Phase 3 Prompt — 2 Sub-Agents (`hydrogen` high + `neon` medium)
```text
Execute Phase 3 of `docs/ACTION_PLAN_BUDGET_API.md` strictly following `AGENTS.md`.
Use 2 sub-agents (Implement -> Diff-Only Review -> Fix if needed):

1. Sub-agent [Coder] — Model: hydrogen (effort: high)
   - Implement Phase 3 ONLY in `src/pursys/budget/plans/`:
     * `GET /budget/plans`, `GET /budget/plans/:id` (5-year workspace: `Y0–Y1` monthly, `Y2–Y4` annual, leaf-to-root tree auto-rollup, locked months, `REFERENCE_TOTAL_THB`, payment schedules).
     * `POST /budget/plans/payment-preview` (auto-offset payment calculator handling cross-FY shift e.g. Mar +1 -> Apr next FY, preserving `IS_MANUAL_OVERRIDE = 1`).
     * `GET /budget/plans/:id/excel-template`, `POST /budget/plans/:id/excel-import/validate`, `POST /budget/plans/:id/excel-import` (leaf-only, block edits on MYR/FYR locked months `<= LOCKED_UNTIL_MONTH`, non-negative THB).
   - Add unit tests in `test/pursys/budget/plans/` and run `find src -name '*.spec.ts'`, `npx jest test/pursys/budget/plans/`, `npm run build`.

2. Sub-agent [Reviewer] — Model: neon (effort: medium)
   - Trigger ONLY after [Coder] passes build & tests.
   - Run `git diff` and audit ONLY changed lines for: cross-FY payment offset edge cases, tree rollup accuracy, MYR/FYR lock bypasses, `BaseRepository` + `@UseTransaction('mitsuConnection')` compliance, and test coverage.
   - Output ONLY `PASS` or numbered blocking defects (`file:line`).

3. Loop: If defects exist, send to [Coder] (`hydrogen`, `high`) to fix and re-run [Reviewer] (`neon`, `medium`) once. On `PASS`, check off Phase 3 in `docs/ACTION_PLAN_BUDGET_API.md`.
```

### Phase 4 Prompt — 2 Sub-Agents (`hydrogen` high + `neon` medium)
```text
Execute Phase 4 of `docs/ACTION_PLAN_BUDGET_API.md` strictly following `AGENTS.md`.
Use 2 sub-agents (Implement -> Diff-Only Review -> Fix if needed):

1. Sub-agent [Coder] — Model: hydrogen (effort: high)
   - Implement Phase 4 ONLY in `src/pursys/budget/` (`control/`, `transactions/`, `shared-pools/`):
     * `POST /budget/control/check-ytd` (YTD Soft-Control warning: `Budget YTD - Commitment YTD - Actual YTD` in THB; warn only, never hard-block).
     * `POST /budget/transactions/commit`, `/release`, `/actual`, `GET /budget/transactions` (FX->THB conversion via doc rate, mandatory Consumer Div/Dept/CC logging for `SHARED_POOL`, atomic `ACTUAL` insert + matching `COMMITMENT` clearing via `BudgetTransactionRepository` extending `BaseRepository` + `@UseTransaction('mitsuConnection')`).
     * `GET /budget/shared-pools`, `GET /budget/shared-pools/:categoryId/consumers`.
   - Add unit tests in `test/pursys/budget/` and run `find src -name '*.spec.ts'`, `npx jest test/pursys/budget/`, `npm run build`.

2. Sub-agent [Reviewer] — Model: neon (effort: medium)
   - Trigger ONLY after [Coder] passes build & tests.
   - Run `git diff` and audit ONLY changed lines for: YTD math (Apr..txMonth), FX->THB precision, atomic commitment-to-actual clearing rollback safety, Shared Pool consumer validation, and `AGENTS.md` compliance.
   - Output ONLY `PASS` or numbered blocking defects (`file:line`).

3. Loop: If defects exist, send to [Coder] (`hydrogen`, `high`) to fix and re-run [Reviewer] (`neon`, `medium`) once. On `PASS`, check off Phase 4 in `docs/ACTION_PLAN_BUDGET_API.md`.
```

### Phase 5 Prompt — 2 Sub-Agents (`hydrogen` high + `neon` medium)
```text
Execute Phase 5 of `docs/ACTION_PLAN_BUDGET_API.md` strictly following `AGENTS.md`.
Use 2 sub-agents (Implement -> Diff-Only Review -> Fix if needed):

1. Sub-agent [Coder] — Model: hydrogen (effort: high)
   - Implement Phase 5 ONLY in `src/pursys/budget/reports/`:
     * Define injectable `InReviewBudgetProvider` token returning `[]` by default (bound to `IEBGP_*` in Phase 6).
     * Report visibility rule: default = approved `BUDGET_*` only; `?includeInReview=true` allowed ONLY for `Accounting` and `Management` roles (strip/reject for other roles).
     * Endpoints: `GET /budget/dashboard`, `GET /budget/reports/actual-vs-budget`, `/variance`, `/five-year`, `/shared-pool-usage`, `/cash-flow`, and `GET /budget/reports/:reportType/export` (`.xlsx`).
   - Add unit tests in `test/pursys/budget/reports/` and run `find src -name '*.spec.ts'`, `npx jest test/pursys/budget/reports/`, `npm run build`.

2. Sub-agent [Reviewer] — Model: neon (effort: medium)
   - Trigger ONLY after [Coder] passes build & tests.
   - Run `git diff` and audit ONLY changed lines for: RBAC scope leaks (Dept/Div/Accounting/Management), `includeInReview` enforcement, variance THB/% division-by-zero handling, cross-FY cash-flow grouping, and `AGENTS.md` compliance.
   - Output ONLY `PASS` or numbered blocking defects (`file:line`).

3. Loop: If defects exist, send to [Coder] (`hydrogen`, `high`) to fix and re-run [Reviewer] (`neon`, `medium`) once. On `PASS`, check off Phase 5 in `docs/ACTION_PLAN_BUDGET_API.md`.
```

### Phase 6 Prompt (Final Phase — Separate Module `webform/ieform/ie-bgp`) — 2 Sub-Agents (`hydrogen` high + `neon` medium)
```text
Execute Phase 6 of `docs/ACTION_PLAN_BUDGET_API.md` strictly following `AGENTS.md`.
Use 2 sub-agents (Implement -> Diff-Only Review -> Fix if needed):

1. Sub-agent [Coder] — Model: hydrogen (effort: high)
   - Inspect `src/webform/ieform/ie-bgr/` and `src/common/Entities/webform/table/IETS_FORM.entity.ts` + `sql/migrations/{mysql,oracle}/011_create_iebgp_form_tables.sql` first.
   - Implement Phase 6 ONLY inside separate module `src/webform/ieform/ie-bgp/`:
     * Create 3 UPPERCASE entities in `src/common/Entities/webform/table/`: `IEBGP_FORM.entity.ts`, `IEBGP_FORM_DETAIL.entity.ts`, `IEBGP_PAYMENT_PLAN.entity.ts` (`schema: 'WEBFORM'`, `database: 'webform'`, 5-field PK: `NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO` joined to `WEBFORM.FORM`).
     * Create `IeBgpModule` (`src/webform/ieform/ie-bgp/`), register in `IeModule` / `WebformModule`, with endpoints: `GET /webform/ieform/ie-bgp`, `GET .../:nfrmno/:vorgno/:cyear/:cyear2/:nrunno`, `POST .../draft`, `POST .../submit`, `POST .../approve` (on final `APPROVED`, atomically publish to `BUDGET_PLANS` + `BUDGET_LINES` + `BUDGET_PAYMENT_PLANS` with `IS_SNAPSHOT = 1` & `SRC_*` 5-key ref), `POST .../reject`.
     * All write endpoints MUST use `IeBgpRepository` + `BudgetPlanRepository` (`BaseRepository`) with `@UseTransaction('mitsuConnection') @UseForceTransaction()`.
     * Bind `InReviewBudgetProvider` to query `IEBGP_*` where `STATUS = 'IN_REVIEW'` (excluding `DRAFT`/`REJECTED`) tagged `isPendingApproval: true` / `[Pending Approval]`.
   - Add tests in `test/webform/ieform/ie-bgp/` and run `find src -name '*.spec.ts'`, `npx jest test/webform/ieform/ie-bgp/`, `npm run build`.

2. Sub-agent [Reviewer] — Model: neon (effort: medium)
   - Trigger ONLY after [Coder] passes build & tests.
   - Run `git diff` and audit ONLY changed lines for: 5-field composite key mapping (`NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO`), atomic cross-schema publish & rollback safety (`@UseForceTransaction`), MYR/FYR locked-month guard on draft/submit, `DRAFT`/`REJECTED` exclusion in `InReviewBudgetProvider`, and `AGENTS.md` compliance.
   - Output ONLY `PASS` or numbered blocking defects (`file:line`).

3. Loop: If defects exist, send to [Coder] (`hydrogen`, `high`) to fix and re-run [Reviewer] (`neon`, `medium`) once. On `PASS`, check off Phase 6 in `docs/ACTION_PLAN_BUDGET_API.md`.
```
