# Product-screen polish

Use this workflow to audit or perform an authorized visual polish (“unslop”) on data-heavy product screens: dashboards, admin panels, SaaS workspaces, operations or kanban boards, analytics views, tables, and settings screens.

## Precedence and scope

Current user instructions, the target repository's design system, tokens, and primitives (light, dark, or multi-theme), and any locked **Replicate** or **Adapt** direction override every heuristic below. Do not transplant an external visual skin—such as a fixed palette, gradient chrome, brand accent, font pairing, or rigid pixel layout—onto a product with its own visual language.

Audit-only requests stay read-only. Do not alter business logic, API contracts, routes, authorization, or copy meaning; leave UX task-recovery flows and wording-only cleanup to `mahiro-unslop`. For marketing or editorial pages, games, or screens with no objective visual defect, skip these heuristics and keep only inventory and verification; no-change remains a complete result.

## Step 1 — Lock a content and behavior inventory first

Enumerate every existing element before editing:

- **Content:** labels, headings, numbers, units and currencies, dates and timestamps, statuses, navigation items, counts and badges, table columns, form fields, and chart series.
- **Behavior:** links, handlers, keyboard shortcuts, filters, tabs, validation/error/empty/loading states, routes, ARIA attributes, and test IDs.

Preservation contract:

- Keep every real name, number, date, and status verbatim.
- Never invent KPIs, deltas, trends, people, charts, or features to fill space. When a slot has no real data, remove the empty slot only when authorized rather than fabricating content.
- Preserve interactive behavior. Never hide required navigation, account or session access, or primary actions just to tidy a narrow viewport.
- Flag suspected source anomalies—duplicate navigation items, conflicting dates, or opaque internal codes—in the report. Remove clearly redundant chrome only when authorized, and never silently rewrite business data.
- When working from a screenshot alone, transcribe only legible content and mark unreadable text or unseen states as unknown rather than guessing.

## Step 2 — Diagnose concrete defects

Name only defects actually observed in the screen. Personal taste is not a defect.

1. **Unscaled spacing** — ad-hoc gaps breaking inner-versus-outer proximity grouping.
2. **Box-on-box noise** — borders or elevation applied equally to inputs, secondary actions, cards, and wrappers so nothing leads.
3. **Flat metric hierarchy** — key figures barely larger than labels, or multiple competing KPIs crammed into one card.
4. **Unrestrained color weight** — every badge or icon shouting at full saturation, or the whole view flattening into undifferentiated grey.
5. **Redundant or unsearchable text** — duplicated dates, labels that repeat their value, or opaque internal IDs nobody searches by. Keep searchable lookup IDs (order, shipment, or ticket numbers) secondary and scannable.
6. **Inconsistent or decorative icons** — mixed sets, mismatched stroke weights, or icons that fail to clarify their label.
7. **Decorative charts** — squeezed default line or pie charts, synthetic trends, or charts without real series data.
8. **Text or layout collisions** — clipped labels, unintended wraps, squeezed columns, diacritic clipping, or broken narrow viewports.
9. **Competing actions** — multiple primary-styled CTAs fighting for attention on one screen.

## Step 3 — Repair one layer at a time, in order

Fix structure before styling: color cannot rescue broken grouping, and type cannot fix overcrowded cards. Map every decision to the target repository's existing tokens and primitives (Tailwind theme, CSS variables, component library variants, or Figma variables) instead of scattering raw hex values or ad-hoc pixel numbers.

### 1. Space and structure

- Use one spacing scale—the target repository's own scale, or a compact rhythm such as `4, 6, 8, 12, 16, 20, 24, 32` when none exists.
- Keep gaps tighter inside a group than between cards, and tighter between cards than section or page margins.
- Give each KPI card one primary metric or idea; split overloaded cards or demote secondary figures.
- Align shared edges across the page header, KPI row, tabs or filters, and main data region.
- Keep nested radii coherent (outer containers larger than inner cards and controls) without imposing one fixed pixel ladder.

### 2. Surface, color, and action hierarchy

- Build structure primarily from semantic surface contrast and subtle `1px` hairlines rather than heavy shadows. Honor light, dark, and high-contrast themes equally; never assume white surfaces.
- Keep **one primary CTA per view** using the product's primary token. Demote secondary toolbar actions to ghost, text-plus-icon, or subtle outline controls, and keep utility search or filter inputs subordinate to the primary CTA.
- Reserve color for primary interactive intent and semantic status roles (success/done, warning/pending, error/problem, in-progress/info). Map the same status word to the same semantic token everywhere.
- Pair soft tinted fills with `>= 4.5:1` WCAG AA text in every active theme. Never communicate status by color alone.

### 3. Icons and visual cues

- Use one icon set (prefer the repository's existing set) with consistent optical size and stroke weight.
- Render icons in muted or secondary foreground by default and primary foreground when active.
- Limit high-emphasis colored icon tiles or badges to a few top-level anchors—when everything is colored, nothing stands out.
- Omit any icon that does not clarify its label.

### 4. Typography, numerals, and script safety

- Stay within the repository's font stack. When starting fresh, use at most two families, adding monospace only when code or structured IDs genuinely benefit.
- Create a clear scale jump (about 2x–3x) from label to primary KPI number, and keep the page title subordinate when metrics lead.
- Apply `font-variant-numeric: tabular-nums` wherever numbers align or update (KPIs, deltas, counts, currencies, table columns, and dates/times).
- Assign clear weight roles: regular for descriptions, medium for interactive controls, and semibold for headings and key figures. Avoid decorative all-caps.
- **Thai and non-Latin script hygiene:** avoid cramped micro-sizes (`10px–11.5px`), tight line heights (`<= 1.2`), or negative `letter-spacing` on Thai or diacritic-heavy scripts. Use comfortable line heights (`>= 1.45–1.6`) and readable minimums (`>= 12px` for utility tags and pills, `>= 13–14px` for body text and controls) so tone marks and vowels never clip or collide.

### 5. Data display, tables, forms, and micro-charts

- **Micro-charts (real series only):** show no chart when no series exists in the source. Match the smallest chart to the question:
  - activity density over time → compact dot or heatmap matrix
  - single series with peaks or distribution → compact tick or bar strip
  - part-of-a-whole or completion → progress bar with a clear start/fill cue plus explicit numeric text
  Highlight only the focal period or threshold in a semantic or primary accent and leave baseline context muted. If the chart covers a different period from the headline figure, label that period explicitly.
- **Tables:** use clean row hairlines (avoid card-around-every-cell noise), consistent row density, muted headers, right-aligned numeric columns with `tabular-nums`, and status rendered as compact non-button pills (small radius so they read as labels rather than buttons). Contain wide tables in a horizontal scroller on narrow viewports without silently dropping critical columns.
- **Forms and filters:** place the label above the field, keep control heights consistent, show helper text below, and pair an error border with actionable recovery copy without changing backend validation behavior.
- **Empty and loading states:** stay concise—an optional icon, one clear sentence, and one valid action. Avoid filler illustrations or fake skeleton metrics that misrepresent the real structure.
- **Boards and item cards:** keep one clear scan order: category and status → title and optional searchable lookup ID → primary figure or value → single non-duplicated date or metadata footer.

## Step 4 — Implement inside the target stack

Restyle existing components in place rather than replacing the app or bolting on a competing standalone stylesheet. Preserve or add interactive states (`hover`, `focus-visible`, `active`, `disabled`, `aria-current`, `aria-selected`) without inventing hover elevation or click affordances on static non-interactive surfaces.

Verify narrow viewports (`360px`–`390px`): reflow sidebars into accessible horizontal rows or drawers without dropping navigation or account access, and contain wide boards or tables in clean horizontal scrollers.

## Step 5 — Verify before handoff

Render and inspect in a real browser when available—desktop, `360px`–`390px` mobile, and active theme modes. When live rendering is unavailable, mark visual checks as unverified.

- [ ] Every item, value, route, handler, and test ID from Step 1 is preserved (or listed as an authorized removal).
- [ ] No clipped text, accidental wrapping, Thai/diacritic overlap, or page-level horizontal overflow at desktop or narrow mobile.
- [ ] Spacing follows one scale with clear proximity grouping.
- [ ] One primary CTA leads the view; secondary controls and search/filters do not compete with it.
- [ ] Squint test: primary figures or the primary work surface read first.
- [ ] `tabular-nums` is applied on aligned numeric figures and tables.
- [ ] Body and status text meet `>= 4.5:1` contrast in active theme(s), and status is never conveyed by color alone.
- [ ] Keyboard navigation and `:focus-visible` states work across controls, tabs, and filters.

## Step 6 — Report concisely

1. Audit findings or summary of completed implementation.
2. Three to five concrete `before -> after` visual changes with the defect each resolves.
3. Any authorized removals plus suspected source-data anomalies flagged without silently mutating user data.
4. Verified versus unverified checks. Human visual acceptance remains open.
