# CEL PO Finder

Local-only Celebrity Cruises fleet Purchase Order, Requisition, and AMOS workspace built with **Vite + React 19 + TypeScript + Tailwind CSS v4**.

## Privacy & Offline Architecture
- **Zero data leaves your machine**: strict `Content-Security-Policy: connect-src 'none'`. All Excel parsing runs locally inside a browser Web Worker using SheetJS.
- **No PO data is ever committed**: `PO_Data/`, `*.xlsx`, `*.xls`, `*.csv`, and `CEL_PO_Finder.html` are strictly gitignored.
- **Built-in Account Structure**: `src/data/oracleAccounts.json` ships with the 220 Oracle accounts, 6 Marine Operations orgs, 9 companies, 69 ships, and 133 AMOS 10.4 stock-class defaults (overridable by placing a newer `ORACLE_ACCOUNTS*.xlsx` in `PO_Data`).

## Commands

```bash
npm install          # Install dependencies
npm run dev          # Start local dev server
npm test             # Run unit tests (Vitest)
npm run typecheck    # Strict TypeScript check
npm run build        # Build for GitHub Pages (dist/)
npm run build:single # Build standalone offline single-file HTML (dist-single/index.html)
npm run golden       # Local-only aggregate count check against PO_Data/*.xlsx
```

## Deploying to GitHub Pages
Push to `main` on GitHub and enable **Settings → Pages → Source: GitHub Actions**. The included `.github/workflows/deploy.yml` runs tests, builds `dist/`, and publishes automatically.
