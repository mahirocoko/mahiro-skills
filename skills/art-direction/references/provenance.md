# Upstream provenance

## Source

- Upstream repository: <https://github.com/yasirnoori/unslop-dashboard>
- Consulted source files: `unslop-dashboard/SKILL.md`, `unslop-dashboard/references/components.md`
- Pinned revision: `dfdefd48ee9116746b7d3be188c71133bb2d510d`
- Upstream license: MIT (`Copyright (c) 2026 Yasir Ahmad Noori`); full text and attribution notice are preserved in [`../THIRD-PARTY-NOTICES`](../THIRD-PARTY-NOTICES)

## Adapted scope

`references/product-screen-polish.md` adapts the visual-polish methodology from the upstream skill:

- content-and-behavior inventory contract before edits and parity check at verification
- AI-generated dashboard defect checklist
- five-layer repair sequence (space → surface/color → icons → typography → data display and micro-charts)
- restrained single-CTA hierarchy, non-button status pills, and real-data-only micro-chart heuristics

The Fintrack visual skin (`assets/unslop.css`), fixed light-mode palette, brand blue gradients, fixed font and icon presets, and vanilla-HTML `innerHTML` chart helper (`assets/charts.js`) were not imported.

## Mahiro-local changes

The following are local engineering and doctrine decisions:

- rewritten to be design-system-agnostic and theme-neutral (mapping to existing light, dark, or multi-theme tokens and primitives)
- expanded coverage for tables, forms, empty and loading states, and restraint against inventing hover or click affordances on static surfaces
- added Thai and non-Latin typography and diacritic safeguards (minimum readable sizes, comfortable line heights, and avoiding negative letter-spacing)
- made `font-variant-numeric: tabular-nums` verification and narrow-viewport navigation/account preservation explicit
- aligned with `art-direction`'s audit-only, no-change, rendered-evidence, and human-acceptance gates, while keeping UX task-recovery and copy-only cleanup with `mahiro-unslop`
