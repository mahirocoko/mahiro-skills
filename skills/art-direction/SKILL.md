---
name: art-direction
description: Guide visual direction, rendered fidelity review, and data-heavy product-screen polish for websites and apps. Use when matching a chosen reference with new content and assets, adapting selected sections, creating an original direction, polishing or unslopping a dashboard, admin panel, board, analytics or settings screen, or critiquing rendered design. Not for mechanical code changes, UX/copy-only cleanup, asset generation, motion timing or Codrops research alone.
---

# Art direction

When the user selects a reference to follow, the reference is the design decision. Match it rather than redesigning it. The user owns approval. A brief, critique or reference is not permission to edit, generate, install, spend or publish.

## Choose the mode from intent

- **Replicate (default for a chosen target):** “Make it like this, with our copy and images.” Preserve the reference's composition and behavior. Follow the fidelity workflow below, then go straight to review. No alternative concepts, style mixing or novelty pass.
- **Adapt:** “Use this hero and that gallery” or “borrow only the mood.” Map each source to the requested section or quality. Preserve exact matches within locked sections; design only the open seams. Multiple screenshots of one target are not multiple directions.
- **Original:** develop a new concept when the brief asks for one. A missing reference alone does not reopen an approved design. If a named target is unavailable, request the missing view or mark the gap instead of inventing it.
- **Product-screen polish (data-heavy UIs):** “Clean up, polish or unslop this dashboard, admin panel, board, analytics or settings screen.” Follow the [product-screen polish workflow](references/product-screen-polish.md) to lock a content-and-behavior inventory first, diagnose hierarchy and density defects, and repair visual layers in order inside the target repository's own design system (or a restrained fallback when none exists). Do not impose an external visual skin or invent data.

A critique may use any mode without authorizing edits. If the reference could be either a fidelity target or inspiration and the difference matters, ask one focused question. Do not make the user choose a mode by name.

## Replicate: match first, substitute second

For Replicate only, read the [replication workflow](references/replication-workflow.md) to measure the reference, locate the first mismatch across sections and distinguish fidelity issues from defects in the reference.

1. Inspect the supplied frames or authorized live page. Identify the target section, viewport and state. Record section order, columns, gutters, type hierarchy, wrapping, spacing, color relationships, media bounds and subject crop. Inspect narrow layouts and interactions where available. Never infer unseen breakpoints or motion from a still.
2. Map those relationships to the target project's primitives. When implementation is authorized, establish the layout with equivalent content lengths and media proportions before tuning substitutions. Keep observed interaction triggers, anchors and transitions. Use approved or licensed materials; a visual reference does not grant permission to reuse source files, fonts or artwork.
3. Swap in the project's copy, imagery, branding and real data. Match the focal point and negative space of replacement media. For a longer title, try the intended line breaks and a local fit adjustment before changing the grid. Preserve meaning, accessibility and product behavior. Flag any material conflict rather than silently changing the direction.
4. Compare reference and render side by side at matching widths and states, including the real content. Separate intentional substitutions from unintended drift. Correct the largest mismatch first and recheck adjacent sections, narrow screens and the return interaction. Report what matched, what changed deliberately and what remains unverified. No rendered evidence means no fidelity verdict.

## Establish what is open in Adapt or Original

Read the brief, actual content, accepted screens and nearest product patterns. Identify who is looking, what they should notice first, what they must do next and what they should feel. Name the constraint that makes the choice hard. Ask only if a missing answer changes the direction; otherwise label the assumption.

- **New direction:** propose a point of view. If competing readings are plausible, contrast two genuinely different compositions using the same content, recommend one and explain the cost. Do not force options when the decision is clear.
- **Approved direction:** preserve the agreed layout, identity, behaviors and tokens. For a fidelity target compare against that target, not personal taste. For a taste reference extract relationships, not exact artwork or incidental crop. If the distinction changes the work, clarify it first.
- **Critique only:** diagnose against the brief. Separate visual judgment from functional defects and accessibility findings. Do not redesign a locked surface or add controls.

## Read before prescribing

For each relevant reference, name the source and the visible cue, then separate the inferred effect from what is actually visible. A gallery thumbnail can suggest a composition, not prove the live interaction or user response. If there are no references, start from the product's content and constraints; do not invent a precedent.

Compare equivalent moments, not just homepages. Trace the first, second and third reads. What controls the jump between them: scale, contrast, alignment, empty space, image gaze or movement? Which detail would survive if the logo vanished? Compare a counterexample before calling a repeated trait essential. See [comparison exercises](references/comparison.md) for competing readings and a worked critique.

## Extract the design DNA

For a substantial direction, describe the repeatable relationship, not a bag of style tags. Use **invariant → permitted variation → failure sign**. For example, a field guide might preserve the relative size of specimens, vary the number per spread, and fail if a tight crop makes a small specimen look larger than its neighbor. Choose from the brief, not the examples.

Only when exploring an original concept, before settling on a familiar genre cue, try a different organizing idea with the same content. If both proposals keep the same silhouette and only swap the palette, they are treatments of one direction. Keep the familiar solution when the task benefits from convention; explain why.

With multiple sources, build a small **reference matrix**: source and specific section | job it solves | observed cue | adapt or decline and why | missing evidence. Give conflicting references a tie-breaker from the product. Do not average palettes, stack signatures or invent references to fill rows. For a single inspiration source, name the specific quality to borrow and the parts to leave alone.

## Make the direction buildable

Write one sentence connecting audience, intent and a distinctive visual relationship. Replace adjectives with decisions. Choose only the dimensions that affect this brief:

- **Composition:** specify the focal element, supporting proof and quiet area. Describe alignment, proportion and density. Say what loses emphasis and why.
- **Type and rhythm:** assign roles to display, reading and utility text. Try the longest real title and relevant scripts. Explain where repetition builds recognition and where a break earns attention.
- **Image and material:** describe subject, viewpoint, light, color relationships, texture, crop and protected space for text. Distinguish available assets from proposed ones. Give a fallback when the image is missing.
- **Identity across surfaces:** carry the same relationship into a secondary or dense state and a narrow viewport. Name what must remain recognizable and what can reflow. A hero trick that hides the task elsewhere is not a system.
- **Motion character:** if movement helps, state what stays anchored, what changes and why. Describe the still equivalent. Leave durations, easing, interruption and reduced-motion choreography to `motion-design` when requested.

For open design choices only, remove the strongest flourish mentally. If nothing meaningful changes, consider cutting it. If the product becomes interchangeable, protect the relationship, not necessarily the effect. Do not treat awards, trends, minimalism or visual complexity as quality scores.

### Guardrails for open Original concepts

Apply these probes only when creating an **Original** concept with an open visual direction. Never let them override a **Replicate** target, a locked **Adapt** section, or an existing repository design system.

- **Opening format fit:** Match the opening viewport to the product's job. Workspaces, dashboards, documentation, news front pages, blogs, directories, utility tools, and resumes should open directly into live content or controls rather than pushing the task below a full-screen marketing banner; reserve a full-bleed hero for briefs where atmosphere or storytelling earns the opening frame.
- **Resist template reflexes:** Derive color, framing, and proportion from the subject's real materials and audience instead of defaulting to a 50/50 split hero with a 3–4 column stat strip underneath, warm beige/terracotta, or dark slate with neon glow. Avoid decorative eyebrows, non-interactive chips/badges, and synthetic status or scroll chrome unless product semantics justify them; leave copy cleanup to `mahiro-unslop` rather than imposing blanket punctuation bans.
- **Typography and viewport hygiene:** Start from at most two font families (using `tabular-nums` for aligned numerals rather than adding a third monospace font unless building a code or terminal tool), keep body prose and lists at a consistent scale, and avoid `< 13px` text above the fold. When live browser inspection is available, verify desktop (both opening viewport and scrolled sections) and narrow mobile (`390x844`) renders for overflow, wrapping, scrolled-header separation, and collisions.

## Choose the smallest useful intervention

For a fidelity critique, report deviations from the target rather than restyling it. For open choices, identify the problem before choosing an intervention. **Refine** an almost-right relationship; **amplify** a buried identity cue; **restrain** a competing accent; **distill** by removing redundant information, not required controls; **harmonize** conflicting roles across screens. **Explore** a new premise only when direction is open. These are choices, not a sequence. If the existing design works, leave it alone.

## Review and hand off

For a rendered critique, identify the actual frame, viewport and state. Locate the cue, explain the competing read, propose the smallest in-scope change and name the comparison that could disprove it. Check representative content, small screens and the next state where available. For image-led work inspect the painted subject, displayed image dimensions and container separately; a loaded file can still collapse. When reviewing copy placed over photography or layered artwork, `asset-designer`'s deterministic `check-contrast` helper (`asset-qa.ts check-contrast`) can audit pixel-level WCAG 2.1 contrast (median, worst-15%, sub-cell, bottom-30% last-line, and background luminance variance) on rendered PNG screenshots as supporting evidence alongside human visual review. For dense or expanding views compare the last required item, wrapping and scroll position before and after the action. Distinguish intentional scrolling from clipped content. If only a brief or source exists, give a review plan, not a rendered verdict. Do not infer motion from a still or conversion from aesthetics.

When revision is in scope, compare the raw render with the intended reading order before editing. Preserve the baseline, change the most consequential relationship, then repeat the same content, viewport and interaction. Check whether the fix damaged another state. Keep a change only when it resolves the observed conflict without breaking a protected choice. Stop at the brief or report the remaining tradeoff; do not iterate toward a personal style.

Return the recommendation first, then the decisive evidence, tradeoff, invariants, one thing to avoid and a concrete acceptance check. Scale this to the request. For implementation handoff, map decisions to existing primitives and list missing assets separately. Use `asset-designer` for production and `studying-codrops` only for explicitly named Codrops research. If a companion is unavailable, return the brief rather than claiming execution. Human visual acceptance remains open.

Keep UX task-recovery and copy-only cleanup in `mahiro-unslop`. See [provenance](references/provenance.md) for adapted source credits.
