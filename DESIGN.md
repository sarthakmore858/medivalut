---
name: MEDIVAULT
description: Calm, high-legibility hospital operations and digital medical records workspace anchored on warm stone surfaces, crisp white cards, and restrained clinical emerald.
colors:
  primary: "#047857"
  primary-hover: "#065f46"
  primary-bright: "#059669"
  primary-light: "#eaf5ef"
  primary-border: "#c6e3d3"
  canvas: "#f7f7f4"
  surface: "#ffffff"
  surface-sidebar: "#fbfbf9"
  hover: "#f4f4ef"
  line: "#e6e5de"
  line-strong: "#d5d4cb"
  ink: "#16201c"
  text: "#334039"
  muted: "#526058"
  subtle: "#5b6860"
  status-green-bg: "#e7f5ed"
  status-green-fg: "#0f5c3a"
  status-amber-bg: "#fef3d6"
  status-amber-fg: "#7c4a03"
  status-blue-bg: "#e9f2fc"
  status-blue-fg: "#1e548a"
  status-red-bg: "#fdeceb"
  status-red-fg: "#9b241c"
  status-slate-bg: "#eff1ee"
  status-slate-fg: "#45524b"
typography:
  headline:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0.04em"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: "6px"
  md: "10px"
  lg: "12px"
  modal: "14px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "40px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "20px"
---

# Design System: MEDIVAULT

## Overview

**Creative North Star: "The Clinical Ledger"**

MEDIVAULT is an **Operate-mode** hospital operations and digital medical records workspace serving six distinct clinical and administrative roles (`Admin`, `Reception`, `Laboratory`, `Doctor`, `OPD`, `IPD`). In a hospital environment, clarity, scanability, and visual calm take precedence over decorative flair: staff scan patient IDs, medication schedules, allergy warnings, diagnostic statuses, and bed availability under high cognitive load.

The interface pairs a warm stone canvas (`#f7f7f4`) with crisp white operational cards (`#ffffff`), muted botanical-charcoal typography (`#16201c` / `#334039`), and a single disciplined clinical emerald accent (`#047857`) reserved strictly for primary actions, active wayfinding, and live operational indicators.

**Key Characteristics:**
- **Restrained Operate Hierarchy:** One sans-serif family (`Inter`) with `tabular-nums` on every patient ID, metric, time slot, and table cell.
- **Clinical Legibility Floor:** Minimum `11.5px–12px` for metadata, labels, and table headers (`>= 13.5px` for primary table data and form controls), eliminating sub-10px micro-text.
- **WCAG AA+ Verified Contrast:** Every text/surface and semantic badge pair exceeds `5.4:1` contrast.
- **Role-Aware Continuity:** Identical component grammar across sign-in, overview dashboards, patient timelines, consultations, lab pipelines, and live bed trackers.

## Colors

The palette avoids harsh blue-gray SaaS defaults and decorative gradients in favor of warm, paper-like stone neutrals paired with a high-contrast clinical emerald accent.

### Primary
- **Clinical Emerald (`#047857`):** Primary CTAs, active tabs, selected time slots, focus rings, and key clinical emphasis.
- **Deep Pine (`#065f46`):** Hover/active state for primary buttons and dark notice copy on tinted emerald surfaces.
- **Signal Emerald (`#059669`):** Live status dots, chart primary series, and active nav dot markers.
- **Emerald Tint (`#eaf5ef`) & Border (`#c6e3d3`):** Selected card states, info notices, shared-record indicators, and active diagnostic pipeline stages.

### Neutral
- **Ink (`#16201c`):** Primary headings, patient names, KPI values, and active control text.
- **Body Text (`#334039`):** Standard prose, table cells, and clinical observations.
- **Muted (`#526058`):** Supporting descriptions, table column headers, and sidebar navigation labels.
- **Subtle (`#5b6860`):** Tertiary timestamps, keyboard shortcut hints, and footer metadata.
- **Warm Stone Canvas (`#f7f7f4`):** Main workspace and auth page background.
- **Sidebar Ivory (`#fbfbf9`):** Left navigation rail, subtly separated from the main canvas.
- **Card Surface (`#ffffff`):** Panels, metric cards, modals, and popovers.
- **Hairline (`#e6e5de`) & Strong Hairline (`#d5d4cb`):** Structural dividers, card borders, and form input outlines.

### Semantic Status
- **Green (`#0f5c3a` on `#e7f5ed`):** `Done`, `Completed`, `Available`, `Active`, `Collected`, `Admitted`.
- **Amber (`#7c4a03` on `#fef3d6`):** `Pending`, `Booked`, `Authorized`, and clinical allergy warnings.
- **Blue (`#1e548a` on `#e9f2fc`):** `Arrived`, `In Consultation`, `Sample Collected`, `Printed`.
- **Red (`#9b241c` on `#fdeceb`):** `Missed`, `Inactive`, `Cancelled`, `Locked`, and emergency admission flags.
- **Slate (`#45524b` on `#eff1ee`):** `Occupied` beds and neutral secondary tags.

**The One-Accent Rule.** Primary emerald is spent exclusively on actions, selection, live status, and focus indicators—never as background wallpaper or decorative stripes.

## Typography

**Primary Font:** `Inter`, `-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `sans-serif` (with `cv11` and `ss03` stylistic sets enabled for unambiguous `1`/`l`/`I` and `0` glyphs).
**Monospace / Numeric:** `ui-monospace`, `SFMono-Regular`, `Menlo`, `Monaco`, `Consolas`, `monospace` with `font-variant-numeric: tabular-nums`.

### Hierarchy
- **Page Heading (`h1`):** `26px–28px`, `600`, line-height `1.18`, tracking `-0.025em`, `text-wrap: balance`.
- **KPI Metric Value:** `32px–34px`, `600`, line-height `1.1`, tracking `-0.035em`, `tabular-nums`.
- **Section Heading (`h2`):** `15px–16px`, `600`, line-height `1.4`, tracking `-0.01em`.
- **Body & Table Data:** `13.5px–14px`, `400–500`, line-height `1.55`.
- **Secondary Cell / Form Hint / Metadata:** `12px`, `450–500`, line-height `1.45`.
- **Table Headers & Section Eyebrows:** `11.5px`, `600`, uppercase, tracking `0.05em–0.07em`.

## Layout

- **App Shell:** Fixed `244px` left sidebar (`220px` at `<= 1180px`, slide-over drawer at `<= 820px`) paired with a sticky `64px` frosted topbar (`rgba(255, 255, 255, 0.88)` + `backdrop-filter: saturate(1.4) blur(12px)`).
- **Main Container:** `max-width: 1440px`, centered with `28px 32px` desktop padding (`20px 16px` on mobile).
- **Dashboard Topology:** 4-column KPI metric strip above an asymmetric 2-column grid (`minmax(0, 1fr) 310px`) separating primary chart/table work from quick actions and live activity.
- **Responsive Touch Floor:** Interactive buttons, tabs, nav items, and form fields scale to `>= 44px` height below `768px`, and tables scroll cleanly inside `.table-scroll`.

## Elevation & Depth

- **Structural Hairlines First:** Cards and panels rely on `1px solid var(--line)` plus a whisper-soft `0 1px 2px rgba(22, 32, 28, 0.05)` shadow rather than heavy drop shadows.
- **Interactive Lift:** Hoverable metric cards and bed tiles intensify border contrast (`var(--line-strong)` or `var(--accent)`) with a subtle directional shadow (`0 8px 22px -14px rgba(22, 32, 28, 0.22)`).
- **Floating Layers:** Popovers, toasts, and `<dialog>` modals use crisp `1px` borders, `var(--shadow-md)`, and `backdrop-filter: blur(3px)` modal backdrops with `overscroll-behavior: contain`.

## Shapes

- **Inputs, Buttons & Small Controls:** `6px–8px` radius (`--mv-radius-sm`).
- **Cards, Panels, Bed Units & Metric Tiles:** `10px–12px` radius (`--mv-radius` / `--mv-radius-lg`).
- **Modals:** `14px` radius (`--mv-radius-modal`).
- **Status Badges & Tab Counts:** `999px` pill badges with subtle `1px` inset rings for crisp edge definition.

## Components

- **Buttons (`.btn`):** `40px` height (`34px` for `.btn-sm`), explicit `150ms` transitions on `background-color`, `border-color`, `color`, `box-shadow`, and `transform`, plus `touch-action: manipulation`.
- **Sidebar Navigation (`.nav-item`):** Elevated white active pill (`#ffffff`) with `1px solid var(--line)`, subtle shadow, and emerald active dot indicator.
- **Data Tables (`.data-table`):** Spacious `20px` horizontal cell padding, uppercase `11.5px` headers on `#fafaf7`, `tabular-nums` alignment, and visible hover states (`#f7f8f3`).
- **Forms & Search:** Unified `42px` control height, `0 0 0 3px rgba(4, 120, 87, 0.16)` focus ring on `:focus-visible` / `:focus-within`, and inline validation/allergy notices with full borders (never one-sided accent stripes).
- **Print Reports (`.print-report`):** Dedicated `@media print` sheet stripping navigation chrome and rendering crisp high-contrast laboratory reports on white paper.

## Do's and Don'ts

### Do
- Keep every status indicator paired with text or an icon—never communicate state by color alone.
- Use `tabular-nums` on all patient IDs, dates, timestamps, currency amounts, and metric counters.
- Preserve `opacity` and `color` state transitions under `prefers-reduced-motion: reduce` while eliminating spatial transforms and skeleton shimmer.
- Keep `min-width: 0` on flex/grid text wrappers so long names truncate or wrap cleanly without horizontal overflow.

### Don't
- Never use `transition: all`; always enumerate transitioned properties explicitly.
- Never render clinical labels, timestamps, or footer controls below `11.5px`.
- Never place decorative gridlines, watermark graphics, or one-sided stripe borders behind clinical content.
- Never let `.section-heading` lose horizontal/top padding inside `.panel` containers.
