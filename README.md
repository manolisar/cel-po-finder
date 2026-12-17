# CEL PO Finder

Local-only Celebrity Cruises fleet **Purchase Order, Requisition, and AMOS** workspace rebuilt in **Vite 7 + React 19 + TypeScript + Tailwind CSS v4**.

- **Live App (GitHub Pages)**: https://manolisar.github.io/cel-po-finder/
- **Repository**: https://github.com/manolisar/cel-po-finder

---

## Privacy & Offline Architecture

- **Zero PO data ever leaves your computer**: Enforces `Content-Security-Policy: connect-src 'none'`. All Excel parsing runs locally inside a browser Web Worker using SheetJS (`xlsx 0.20.3`), and all UI fonts (`Atkinson Hyperlegible Next` & `Atkinson Hyperlegible Mono`) are bundled locally with zero external network/CDN calls.
- **No sensitive files in Git**: `PO_Data/`, `/data/`, `*.xlsx`, `*.xls`, `*.xlsm`, `*.xlsb`, `*.csv`, and the legacy `CEL_PO_Finder.html` are strictly gitignored.
- **Local Folder Sync & Fallback**: Chromium browsers (Edge/Chrome over HTTPS) connect directly to your local `PO_Data` folder via `window.showDirectoryPicker()`, persisting only the folder handle in `IndexedDB` (never storing PO rows). Non-Chromium browsers fall back cleanly to **Import Excel files…** and drag-and-drop.
- **Built-in Account Structure**: `src/data/oracleAccounts.json` ships with the non-sensitive RCG/Celebrity chart metadata (220 accounts, 6 Marine Operations orgs, 9 AMOS orgs, 9 companies, 69 ships, 133 AMOS 10.4 stock-class defaults) and is automatically overridden in memory if a newer `ORACLE_ACCOUNTS*.xlsx` is present in `PO_Data`.

---

## Supported Exports & Normalization Rules

| Input File | Role | Key Rules |
|---|---|---|
| **HUB-1018** | Oracle PO lines (53 cols) | Multiple split exports merge oldest-first so newer files supersede older lines on the same PO + line. Warns if Power BI hits the 150,000-row export cap. |
| **HUB-1019** | Oracle Requisitions (43 cols) | Deduplicated against loaded HUB-1018 POs by PO #, Requisition #, and AMOS #. Excludes `SPLIT`/cancelled/withdrawn/rejected lines; captures Negotiation #. |
| **AMOS Order Report** *(optional)* | Shipboard AMOS status & estimates | Adds AMOS status, grey-italic `≈ $X` estimate fallback when Oracle USD is blank/0 (non-USD shown with ISO code, excluded from USD totals), AMOS vs. Oracle discrepancies, and **AMOS-only** orders not yet in Oracle. |
| **ORACLE_ACCOUNTS\*.xlsx** *(optional)* | Chart of Accounts override | Replaces built-in `oracleAccounts.json` in memory on import/sync. |

Core normalization applied on ingestion:
- Keeps **Celebrity** brand rows only (preserving blank-Brand rows).
- Excludes food account **`121101`** completely (tracks dropped line/PO counts in Local Data Status).
- Normalizes Celebrity Flora (`CFL` / `CFLLR` → `CFL`) and person names (`"Last, First"` → `"First Last"`).
- Pre-wired to recognize an Oracle approver column (`Final Approver`, `Approver`, `Approved By`, `PO Approver`) if added to future Power BI exports.

---

## Workspace & Tool Features

### Navigation & Studio UI
- **Collapsible Floating Left Sidebar** (`264px` expanded / `84px` icon + code mini-rail):
  - **Orders**: `3017` Marine Deck · `3021` Marine Technical · `3031` Electrical · `3033` Hotel Tech & Refurb. · `3036` Riding Crew · `3213` Global Security Ops · `CapEx` *(exclusive: 6 orgs on `16xxxx` or with an Oracle Project #)* · `Others`
  - **Tools**: **OpEx GMO** · **Account check** · **Cancelled** *(styled in red for quick visibility)* · **Account structure**
- **3D Studio Depth & Focus Hierarchy**: Day light theme + Night Watch dark theme (`localStorage`-persisted), elevated panels, hover-lifting KPI cards, recessed search/tab wells, tactile filter pills, and lifted focus frames on expanded rows.
- **Global Scope Bar**: Multi-ship fleet chips (`localStorage`-persisted), quick periods (`All`, `YTD`, `Last 6m`, `Last 3m`) + exact `From` / `To` dates, and an always-visible **Active view** strip with removable chips and `Reset filters`.
- **Quick Command Palette (`⌘K` / `Ctrl+K`)**: Fleet-wide PO/AMOS # jump + org/tool navigation + quick actions (Export, Theme, Density, Sidebar rail, Print summary, Reset filters).

### Purchase Orders Workspace (Search-First)
- **Workspace Sub-Tabs**: `Purchase orders` *(default)* | `Dashboard & drivers` | `Spend by account & month` *(org tabs)* | `CapEx by project` *(CapEx tab)*. Clicking any chart, KPI, spend driver, or ledger cell drills straight back into matching POs.
- **Cross-Org Global Search**: Searches across all orgs & disciplines by default (`All orgs` / `This org` toggle pill, `/` shortcut), tagging matches with org badges.
- **Filters & Virtualized Table**: `Search in` (PO + lines / Line items only), Excel-style multi-select **Account Picker** (`Select all`, `Clear`, hover `Only`), multi-select Oracle Status, Order Owner, AMOS Status, Past Due toggle, PO sub-filter pills (`All active`, `Past due`, `Services`, `AMOS vs Oracle`, `AMOS not in Oracle`, `Cancelled`), `Comfortable` / `Compact` density toggle, hover 1-click Copy on PO # & AMOS #, clipped/ellipsized semantic status pills with tooltips, and a **Floating Bottom Selection Pill** (`Export selected`, `Copy PO #s`, `Copy AMOS #s`, `Clear`).
- **In-Place Expandable Row Details (`PoDetailPanel`)**: Clicking any PO or requisition row expands its full details directly in place inside the table (with dynamic virtualized row height, `↑`/`↓` stepping, and `Esc` to collapse) — showing the **5-step Procurement Workflow stepper** (`AMOS` → `Requisition` → `Approval` → `On Order` → `Received`), alerts & replacement links, metadata grid, and a wide structured **Line Items** table.

### Specialized Tools
- **OpEx GMO**: Executive summary split into **GMO** (Hotel Tech `3033` non-refurb + Marine 5 orgs) and **Refurbishment** (`632xxx`, `625113`), excluding CapEx, with drydock share, 3-month trend, ship ranking, top suppliers/requisitioners, and clickable **OpEx by Stage** stacked bars (monthly or quarterly).
- **Account check (`MarineCheck`)**: Audits Hotel Technical (`631xxx`, `625108`) POs for likely Marine orders (`High` / `Medium`), Hotel Ops (`X`-coded), Non-TGSC, and Org/Location mismatches. Includes inline expandable PO details, local verdict persistence (`Miscoded`, `OK`, `Later`, target account, notes), and Excel export.
- **Cancelled**: Highlighted in red; compares cancelled/withdrawn/rejected POs against all loaded live orders on the same ship across all dates (−15 to +240 days) using Title, Line-Item, and Part/Maker-Ref similarity scoring (`High` ≥75%, `Medium` 50–74%, `Low` 35–49%, `Not recreated` <35%). Renders a vertically aligned fixed-column **Org → Account → PO** tree with inline expandable PO & matched replacement previews, plus 3-sheet Excel export (`Not recreated`, `By Org & Account`, `Recreated (matched)`).
- **Account structure**: Interactive 5-segment Oracle account decoder (`company.ship.location.org.account`), live spend roll-ups, and searchable reference tables for Accounts, Orgs, Companies, Ships, and AMOS 10.4 Stock Classes.

---

## Project Structure

```text
cel-po-finder/
├── .github/workflows/deploy.yml   # CI test + build + GitHub Pages deploy
├── public/
│   ├── favicon.svg                # Maritime Ship + PO Checklist icon
│   └── manifest.webmanifest
├── scripts/
│   └── golden.ts                  # Local-only aggregate count check on PO_Data/*.xlsx
├── src/
│   ├── assets/fonts/              # Local Atkinson Hyperlegible Next & Mono (.woff2)
│   ├── data/oracleAccounts.json   # Built-in ORACLE_ACCOUNTS structure
│   ├── types/                     # account.ts, po.ts
│   ├── parsers/                   # helpers, hub18, hub19, amos, account, assemble, worker, folderSync
│   ├── engines/                   # searchFilter, marineCheck, opexGmo, capex, cancelled, spendLedger, decoder, excelExport
│   ├── store/usePoStore.ts        # Zustand store + localStorage persistence
│   ├── components/                # AppHeader, Sidebar, ScopeBar, AccountPicker, PoTable, PoDetailPanel, CommandPalette, BulkActionPill, EmptyStartScreen
│   └── views/                     # OrgWorkspaceView, OpexGmoView, AccountCheckView, CancelledTreeView, AccountStructureView
├── vite.config.ts                 # Dual target: GitHub Pages (dist/) + single-file HTML (dist-single/)
└── package.json
```

---

## Development, Testing & Builds

```bash
npm install          # Install dependencies
npm run dev          # Start local Vite dev server
npm run typecheck    # Strict TypeScript check (app + node configs)
npm test             # Run Vitest unit tests
npm run golden       # Local-only aggregate verification against PO_Data/*.xlsx (prints counts only)
npm run build        # Build for GitHub Pages (dist/)
npm run build:single # Build standalone offline single-file HTML (dist-single/index.html)
```

Pushing to `main` automatically runs `npm ci`, `npm test`, `npm run build`, and deploys `dist/` to **GitHub Pages** via `.github/workflows/deploy.yml`.
