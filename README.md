# MEDIVAULT — Hospital Operations & Clinical Dataset Platform

A clean, modular React 19 + Vite frontend integrating all 8 healthcare CSV datasets (`patients.csv`, `encounters.csv`, `conditions.csv`, `allergies.csv`, `medications.csv`, `observations.csv`, `providers.csv`, `organizations.csv`) plus `payers.csv`, built on the **Clinical Ledger** design system (`DESIGN.md`).

## Project Structure

- `index.html`, `package.json`, `vite.config.js`, `DESIGN.md`
- `scripts/prepare-datasets.py` — Copies CSVs into `public/data/`, removes sensitive identifiers (`SSN`, `DRIVERS`, `PASSPORT`) from `patients.csv`, and partitions the 92 MB `observations.csv` (531,144 rows) into 32 lossless patient-bucketed shards + `index.json`.
- `public/data/` — Sanitized CSVs and sharded `observations/` files read directly in the browser.
- `src/data/` — `csvParser.js`, `datasetWorker.js` (background Web Worker), `datasetStore.jsx` (O(1) relational `Map` indices + lazy observation shard loader), and `hospitalStore.jsx` (preserved RBAC roles, lockout, `localStorage` workflow persistence).
- `src/components/` — `AppShell.jsx`, `UI.jsx`, `Charts.jsx`, `Modals.jsx`, `Brand.jsx`.
- `src/pages/` — `LoginPage.jsx`, `OverviewPage.jsx`, `PatientsPage.jsx`, `PatientDetailPage.jsx`, `ProvidersPage.jsx`, `OrganizationsPage.jsx`, `ClinicalAnalyticsPage.jsx`, `AppointmentsPage.jsx`, `LaboratoryPage.jsx`, `ConsultationsPage.jsx`, `AdmissionsPage.jsx`, `AdminPages.jsx`, `LegalPages.jsx`.

## Run Locally

```bash
cd C:\medi_vault
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
