---
name: mahiro-style
description: Mahiro's code, review, and implementation doctrine. Analyzes the requested job, selects relevant guidance, and asks focused scope questions only when needed; users need not remember subcommands. Use for Mahiro-style implementation, refactoring, or review, with repo-local rules first and fallback guidance for naming, structure, i18n, boundaries, state, services, and UI implementation boundaries. Does not set art direction.
---

# /mahiro-style - Mahiro Code Style Hub

Load Mahiro's code, review, and implementation doctrine before implementing, refactoring, or reviewing. This is Mahiro's style lens, not a repo-docs generator and not a blind override. It routes to canonical pages under `foundations/` and `patterns/` instead of acting like a second doctrine source.

## When to Use

- Refactoring code to feel more like Mahiro wrote it
- Reviewing AI-written code for style drift
- Rechecking an implementation against Mahiro's fallback taste after repo-local rules are satisfied
- Deciding whether something should live in routes, components, constants, services, or stores
- Checking whether UI structure depth or wrapper layers are justified
- Checking `interface` vs `type` usage
- Preserving i18n posture when extracting config/constants
- Building a reusable review checklist for repo-specific work

## Role Boundary

Review implementation, not visual taste. In creative exploration, leave composition
and expression to the designer. In production, preserve the agreed direction and
check the actual experience against the brief and local contracts. Distinguish a
demonstrable usability defect from an aesthetic preference; report conflicts
without silently redesigning the work.

`mahiro-style` answers: "How should Mahiro-shaped code be implemented or reviewed when the repo has not already decided?"

It does not answer: "What is this repo's current rule set?" Inspect the repo for that. Docs generation belongs to `/mahiro-docs-rules-init`; do not mutate repo docs automatically. This skill can supply `Preferred Direction`, `Not Established Yet`, and `Adoption Triggers`, but it must not label Mahiro preference as `Current Reality` unless the target repo proves it.

Choose the project context before applying guidance:

- **New project:** use `PROJECT-GUIDE.md` to propose a concrete small runtime, tooling, tree, and first working flow. Label unapproved choices `Preferred Direction`; a proposal is not permission to install or scaffold.
- **Existing repo:** local docs, framework requirements, tooling, and repeated current patterns win.
- **Explicitly requested reference:** transfer ownership and code conventions adapted to the target's actual SPA/SSR requirements. Style guidance alone does not authorize copying reference infrastructure; explicit human scope and target framework requirements retain authority. When migrating toward an explicitly requested reference, evaluate matching its major framework and toolchain versions upfront and surface any compatibility trade-off before choosing an older major line. Once a retiring framework is removed during cutover, evaluate retiring temporary coexistence scaffolding (such as parallel app roots or interim manifests) to match the reference's standard structure unless a concrete target constraint justifies keeping it.

## Priority Order

1. `AGENTS.md`
2. Other repo-local instruction files such as `CLAUDE.md`
3. Established repo patterns
4. Mahiro fallback doctrine

If rules conflict, explicit beats implicit, specific beats general, and repeated repo patterns beat isolated examples.

## Start from the job, not a lens name

Calling `/mahiro-style` is enough. Treat the lenses below as internal retrieval
routes and optional shortcuts, not a menu the user must learn. Keep this entry
point thin: select existing doctrine rather than duplicating it here.

1. **Recover the target and outcome.** Use the current request, agreed task,
   recent decisions, and bounded inspection of local instructions and the named
   file, diff, or surface. Distinguish implementation, refactoring, read-only
   review, and a specific correction. Do not search other projects to invent a
   target or ask questions the local evidence already answers.
2. **Resolve only material ambiguity.** If two plausible goals would change
   the edit boundary or required proof, ask one short question with concrete
   alternatives and a recommendation. Ask about the outcome, not which guidance
   filename or subcommand to load. When context already makes the job clear,
   proceed without a questionnaire or confirmation gate.
3. **Select the smallest useful guidance.** Before implementation or refactoring,
   read `foundations/code-style.md` plus the canonical guidance for each affected
   ownership boundary. For review, start with the primary lens from the retrieval
   map and add supporting pages for concrete findings. Honor an explicit lens while
   respecting the target repo and requested scope; do not load the entire hub.
   Use `patterns/naming.md` when creating, moving, or renaming files or symbols.
   Use `patterns/services.md` when editing or reviewing service code, including
   JavaScript and TypeScript service JSDoc.
   For a UI implementation or review, select the relevant pain probes in
   `patterns/shared-ui-boundaries.md` and `foundations/review-checklist.md`
   before writing or judging the surface. For draft/navigation concerns, load
   `patterns/stores-state.md`. Users do not need a separate checklist command.
   When the unresolved question is layout, color, typography, accessibility,
   asset quality or motion direction, use the project's design owner or an
   available focused skill; these probes do not replace that expertise. For
   motion, use `motion-design` when available and the job actually needs it,
   not for every incidental transition. Do not copy domain systems into this hub
   or invent unavailable skills as mandatory dependencies.
4. **State the scope and style criteria briefly.** Before writing or judging the
   diff, inspect the closest current repo examples. Name the relevant local owner
   and observable checks from the winning local conventions and selected guidance.
   Carry the criteria, relevant local examples, and applicable exceptions into
   authorized implementation and review briefs. Use the same checks when working
   solo. Follow `foundations/review-checklist.md`, including the existing shared-UI
   preflight and evidence gates where applicable.
5. **Stay within the authorized action.** Review does not authorize fixes;
   fixing paint does not reopen geometry or product direction. Routing chooses
   guidance, not permission. Inspect the touched diff against the selected criteria
   before handoff. Report Style Compliance separately from functional evidence and
   recheck the affected criteria after fixes. End with findings or changes,
   checked evidence, and unresolved decisions appropriate to the requested job.

### Goal-driven routing examples

| Request                                                     | Route and boundary                                                                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| “Make this code feel like mine” with a named component/diff | Inspect local conventions; start with `code-style`, adding `structure` only if ownership is involved. Preserve behavior unless changes were requested. |
| “Check whether this form really uses our design system”     | Start with `boundaries` and the shared-UI preflight; use `review` evidence gates for consumer/state/geometry claims. An import alone is not proof.     |
| “Review this diff”                                          | Start with `review`; load domain guidance only for the concrete findings. Report without editing.                                                      |
| “The locale handling isn't how I normally do it”            | Start with `i18n`, recover the repo's existing locale/macro owner, and avoid a parallel architecture.                                                  |
| Bare invocation with no recoverable target or outcome       | Ask what file/surface to work on and whether the user wants review or changes; do not present the full lens catalog.                                   |

For genuinely ambiguous scope, ask: “Should I check code structure, design-system
integration, or both? I'd start with integration because that's the mismatch
you named.” Do not ask this when the user has already selected the scope.

## Optional shortcuts

```bash
/mahiro-style
/mahiro-style code-style
/mahiro-style structure
/mahiro-style i18n
/mahiro-style error
/mahiro-style boundaries
/mahiro-style review
/mahiro-style anti
```

## Retrieval Lenses

- `code-style` -> `foundations/code-style.md`
- `structure` -> `foundations/project-structure.md`, `patterns/route-boundaries.md`, `patterns/shared-ui-boundaries.md`
- `error` -> `patterns/error-handling.md`, `patterns/services.md`, `patterns/hooks.md`, `patterns/constants-i18n.md`
- `i18n` -> `patterns/constants-i18n.md`
- `boundaries` -> `patterns/services.md`, `patterns/stores-state.md`, `patterns/shared-ui-boundaries.md`
- `review` -> `foundations/review-checklist.md` (includes economical anchor -> hypothesis -> edit -> validation loop)
- `anti` -> `foundations/review-checklist.md`, `patterns/best-practices.md`

## Document Map

- `PROJECT-GUIDE.md` - practical project-building playbook for applying Mahiro-style from app layout through routes, services, hooks, stores, i18n, errors, and review

### Foundations

- `foundations/overview.md` - hybrid posture and how to read the skill
- `foundations/precedence.md` - conflict resolution and the full winner order
- `foundations/project-structure.md` - repo, app, and module layout, ownership, extraction posture
- `foundations/code-style.md` - imports, TypeScript surface choices, section order, export conventions, formatting posture
- `foundations/review-checklist.md` - practical review prompts for repo-rule drift and Mahiro-shape drift

### Patterns

- `patterns/constants-i18n.md` - extraction-safe copy, `msg`, render-boundary translation posture
- `patterns/error-handling.md` - stable error signals, resolver ownership, and render-boundary fallback flow
- `patterns/route-boundaries.md` - route thickness, extraction boundaries, domain ownership
- `patterns/shared-ui-boundaries.md` - shared UI, reuse thresholds, cross-domain seams
- `patterns/services.md` - transport, service layering, and service JSDoc
- `patterns/stores-state.md` - state lifetime, provider placement, store ownership
- `patterns/naming.md` - naming heuristics for files, symbols, and domain concepts
- `patterns/best-practices.md` - synthesis page for recurring implementation choices and cross-links

## Working Rule

Analyze the job first, clarify only consequential ambiguity, and select the matching canonical page; users need not choose a lens. Branch only when the prompt crosses ownership boundaries. Before applying fallback doctrine, define the repo-local acceptance checks that prove the local rule or shape is satisfied. Keep repo-local doctrine first, keep Mahiro doctrine as fallback, and keep this file as the index.

Use the docs-init vocabulary when reviewing ambiguous repos:

- `Current Reality` = repo-proven code, config, docs, scripts, or repeated patterns
- `Preferred Direction` = Mahiro-style fallback for new work when repo reality is silent or partial
- `Not Established Yet` = a layer or pattern the repo has not earned
- `Adoption Triggers` = concrete conditions that justify introducing the preferred shape later

ARGUMENTS: $ARGUMENTS
