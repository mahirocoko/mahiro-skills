# Replication workflow

Use the smallest comparison that can explain a visible difference. For a single component, include its immediate neighbors. For a full page, follow the reading order from header to footer.

## Establish comparable frames

- Pair the same viewport width **and height**, scroll position and state. Wait for fonts, images and layout to settle. For rotating content, match the slide and phase; inspect motion separately from the aligned stills.
- When authorized live inspection is available, measure DOM boxes with `getBoundingClientRect()` or equivalent and inspect resolved styling with `getComputedStyle()`. Record only what drives the composition: gutters, tracks, type size and line height, spacing, media fit and focal position. Compare the painted subject with its frame, not just the asset dimensions.
- Work in CSS pixels. Check screenshot scaling before cropping or overlaying. With supplied frames alone, label estimates and leave unseen behavior open.

## Find the first divergence

Map each major section to its start, height, columns and first visible content. For normal document flow, use the section's viewport top plus scroll offset; for a nested scroller, measure relative to its own scroll origin. Compare sticky or transformed elements in the same scroll state, using an in-flow anchor when necessary.

If several later sections start equally low, inspect the **first** changed gap, wrap or image height above them. If starts align but the reading order differs, inspect the internal grid and crop. Fix the owner rather than offsetting later sections. Matching total page height can hide two opposite errors.

## Probe responsive behavior

- Sample a wide, narrow and intermediate view. When the layout changes, check both sides of the transition. Hold width constant and vary height to distinguish a fixed aspect ratio from viewport-dependent sizing.
- Trace what moves, stacks, disappears or becomes horizontally scrollable. Check the last item is reachable. Compare the actual trigger, transition and return state, including focus and scroll position where relevant. A duration in CSS alone does not prove the interaction ran.

## Decide what to change

Classify each discrepancy before editing:

- **Intentional substitution:** keep the new content and assets; preserve their visual roles.
- **Implementation drift:** when authorized, correct the earliest cause and repeat the same comparison with real content. Recheck adjacent sections and the other viewport.
- **Possible reference defect:** if both versions clip a meaningful label, report the affected state and consequence separately from fidelity. Distinguish a deliberate crop from lost information. Propose the smallest correction and identify the departure; do not silently redesign or treat a faithful match as UX approval.

For a long or interactive review, offer paired views with shared section and viewport controls when supported. Label static captures separately from live renders and reset both to the corresponding anchor on selection. Otherwise use matched frames or a short measured comparison. Report remaining differences and untested states; leave visual acceptance to the user.
