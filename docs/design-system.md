# Design System & Typography

All visual styles are driven by semantic CSS variables defined in `frontend/src/app/globals.css`, supporting **Light Mode (default)** and **Dark Mode** via `next-themes` (`attribute="class"`).

## Brand Color Palette

| Role | Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|---|
| **Growth Green (Primary)** | `--brand-primary` | `#16A34A` | `#22C55E` | Primary buttons, active nav bar, citations, success states |
| Growth Green Hover | `--brand-primary-hover` | `#15803D` | `#16A34A` | Primary button hover, active nav text |
| Growth Green Light | `--brand-primary-light` | `#DCFCE7` | `rgba(22,163,74,0.22)` | Badges, icon containers |
| Growth Green Soft | `--brand-primary-soft` | `#F0FDF4` | `rgba(22,163,74,0.12)` | Active sidebar pill, rewritten query highlight |
| **Deep Slate (Secondary)** | `--slate-primary` | `#1E293B` | `#F1F5F9` | Page headings, card titles, strong labels |
| Deep Slate Secondary | `--slate-secondary` | `#334155` | `#CBD5E1` | Navigation items, form labels |
| **Warm Amber (Tertiary)** | `--amber-primary` | `#F59E0B` | `#FBBF24` | Warnings, HyDE non-evidence badge, evaluation highlights |
| Warm Amber Light | `--amber-light` | `#FEF3C7` | `rgba(245,158,11,0.18)` | Degraded status badges, warning banners |
| App Background | `--background` | `#F8FAFC` | `#0B1120` | Page canvas |
| Card Surface | `--card` | `#FFFFFF` | `#111827` | Cards, panels, tables |
| Border | `--border` | `#E2E8F0` | `#1E293B` | Hairline 1px borders |

## Typography

- **Primary UI Font:** **Google Sans** loaded from the official Google Fonts stylesheet (`https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;600;700...`) in `frontend/src/app/layout.tsx`, with fallback `"Product Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`.
- **Monospace Code & Scores Font:** **JetBrains Mono** (`font-mono`) for code blocks (syntax highlighted via **Shiki** in `MarkdownRenderer`), chunk IDs, latency timings, and IR scores.
