# Review Checklist

## Intent

Use this page as a practical review lens for AI-written code and refactors.

Its job is to catch two kinds of drift on a diff:

- repo-rule drift: the change ignores local doctrine or stable repo patterns
- Mahiro-shape drift: the change technically works but becomes thicker, vaguer, or less deliberate than the repo needs

Review this page against the actual diff. Do not treat it as a philosophy summary.

## Review Order

Always review in this winner order before making style judgments:

1. `AGENTS.md`
2. Other repo-local instruction files such as `CLAUDE.md`
3. Established repo patterns
4. Mahiro fallback doctrine

If a diff feels wrong, first identify which layer it violates. Do not jump straight to Mahiro taste when the repo already decided the rule.

## Truth Labels for Reviews

Before writing a review comment, label the claim:

- `Current Reality` - the diff violates a proven local rule or repeated pattern.
- `Preferred Direction` - the diff is acceptable locally, but Mahiro-style gives a better default for future work.
- `Not Established Yet` - the diff introduces a layer or abstraction the repo has not earned.
- `Adoption Triggers` - the diff should wait until the repo has repeated cross-owner need, stable contracts, or documented migration intent.

Do not phrase `Preferred Direction` as if it were `Current Reality`. That is how style reviews become fiction.

## Frontend Evidence and Accepted Scope

Choose the gates required by the claim; do not require a full browser or product pass for a naming-only change with no runtime or visual effect.

| Gate                 | Required evidence                                                                                                                             |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Ownership            | Canonical source, primitive API, token or recipe rule, and real consumer imports; use `../patterns/shared-ui-boundaries.md` for the preflight |
| Propagation          | The changed contract reaches relevant state, runtime consumers, persistence, exports, and generated outputs                                   |
| Rendered correctness | Relevant open/closed, selected, disabled, loading and error states; resolved paint, geometry, interaction, and console evidence               |
| Human acceptance     | The designated human product owner accepts the visual/product outcome                                                                         |

Source tests do not prove runtime integration. Computed styles do not prove visual coherence. A typography or interaction PASS is not a whole-product PASS, and no lower gate substitutes for human acceptance. Report the checked gates and unresolved ones explicitly; do not claim a gate that the task did not test. A reviewer may run focused self-checks, but a writer's self-check is not independent acceptance evidence.

When a flow spans layouts or entry points, verify the relevant behavior and
rendered consistency where the experience can differ. Report functional
verification and visual acceptance separately.

For theme claims, compare resolved role relationships against the local accepted
mapping in each supported mode: track/selected, card/popup and idle/hover are not
proved by token names alone. For a shared chart-palette contract, trace the same
semantic series through sibling plots, legends and tooltip markers to its owned
slot; unrelated datasets may have independent palettes. Fix an evidenced binding
or owner mismatch before retuning colors, and preserve authored values unless
changing them is part of the approved job. Use the project's color owner or
available focused color guidance for unresolved palette decisions.

For stateful visual configuration, map the actual lifecycle before reporting integration: draft and baseline, modified detection, Reset, navigation/history, persistence, export, runtime projection, and real-consumer visibility where applicable. Test sequential transitions such as `A → B → A` on one mounted consumer so stale or omitted values cannot hide. Open the actual overlay or disclosure state when its paint or affordance is part of the claim; a closed screenshot does not establish the open state.

When a browser route imports a helper, treat that runtime dependency as browser code even if the helper sits beside server-oriented modules. Check for Node-only imports or globals at the boundary, and require hydration/runtime evidence for a browser-safety claim; a build PASS alone cannot establish it. Typecheck, production builds, and `curl`/HTTP checks do not mount lazily opened client modals or portals. When a change wires hooks, queries, mutations, or dialog confirmations inside an overlay, open that overlay in a real browser, exercise validation/error/dismiss paths, and confirm zero console errors before reporting the integration verified. In rendered checks, inspect console errors and relevant warnings after load and after interactions, rather than ignoring a runtime failure because pixels appear correct.

Keep accepted direction and the requested edit layer intact. A named paint correction preserves geometry and content; a content-only request does not authorize redesign. Reviewers can report no-op handlers, accessibility defects, collisions, or paint drift, but must not disable controls, add explanatory UI, or change product semantics on their own. Route those decisions back to the product owner. Keep literal micro-position corrections in the existing rule below rather than reinterpreting them as a broader redesign.

## Selective product and evidence pain checks

Choose probes from the requested outcome before implementation or review, not
only at closeout. For component paint, spacing, geometry and icons use the
**Composed surface pain checks** in `../patterns/shared-ui-boundaries.md`;
draft lifetime belongs to `../patterns/stores-state.md`. Do not replay every row
for every edit or copy domain rules into this checklist.

| Recurring pain                                                       | Why it slips through                                              | Before writing                                                                                                           | Cheap disconfirming check                                                                                                                                                                                                             |
| -------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty components exist, but the empty page repeats useless sections  | Components get checked separately rather than as a page           | Separate first-use empty, empty subsection and filtered no-result; name the useful next action                           | Inspect the whole empty surface and a populated/filter-empty case; a long stack of repeated placeholders is not automatically good empty UX                                                                                           |
| A mode, template or control exists without a meaningful user outcome | Presence of a button or value replaces the product job            | Name what the user must understand or achieve; preserve the source taxonomy and truthful preview/availability            | Follow the action to its visible/persisted result; text-only choices, identical comparison layers or no-op handlers can pass mechanics while failing the job                                                                          |
| A label/counter advertises a different limit or unit from runtime    | UI copy and validators have separate owners                       | Recover the actual schema, locale and limit unit; use the existing shared owner where available                          | Exercise boundary values, including multibyte text where relevant, and verify every save/copy/preview action follows the same error state                                                                                             |
| Extraction or refactoring forgets recurring locale conventions       | A new project is treated as a blank architecture                  | Read the nearest existing locale routing and translation implementation before moving copy                               | Trace real labels through the render boundary and check routing/catalog behavior; do not invent a parallel translation layer merely to extract constants                                                                              |
| A QA report or screenshot is treated as proof of every state         | Filenames, test activity and reviewer confidence replace evidence | Name the required route, data state, viewport and evidence gate                                                          | Open the actual artifact; verify dimensions and visible state. A closed or one-time editor does not prove an open popup or conditional field; fixed chrome in a full-page capture may be an artifact, not unreachable runtime content |
| Documentation claims all consumers or full accessibility passed      | A scoped pass gets generalized during summarizing                 | List the actual consumers and distinguish form name, accessible name, keyboard evidence and assistive-technology testing | Check each claimed consumer; `aria-label` can name a control without a visible `label`, and DOM bindings do not prove a real screen-reader pass                                                                                       |

Classify each result as a source fact, runtime/measurement finding, or unresolved
visual/product choice. Preserve counterexamples that reject a suspected defect.
Technical positives and unchanged source hashes establish only their own gates;
they do not grant human acceptance or permission to fix an adjacent concern.

## Non-negotiable

- Check the diff against the exact four-level precedence order: `AGENTS.md` -> other repo-local instruction files -> established repo patterns -> Mahiro fallback doctrine.
- Reject reviews that treat Mahiro fallback doctrine as stronger than explicit local doctrine or repeated repo shape.
- Reject reviews that import a convention from another Mahiro repo without first naming the local evidence that makes it valid here.
- Flag route or screen files that grow into mixed ownership modules containing orchestration, domain contracts, config, helper maps, mock data, and rendering in one place.
- Flag extracted constants or config if the move weakens translation posture, especially in repos that already use Lingui or another explicit i18n flow.
- Flag naming that hides domain meaning behind vague buckets such as `data`, `items`, `list`, `meta`, or `config` when the business concept can be named directly.
- Flag nested module exports that become too generic for code search, such as `Sidebar` or `Avatar` from `profile/sidebar.tsx` or `profile/avatar.tsx`.
- Flag shared UI changes that absorb page-specific business rules just to reduce line count in a route or module file.
- Flag UI trees that get deeper without earning a real semantic, layout, accessibility, state, or ownership boundary.
- Ground findings in the agreed direction or an observed user problem. A visual technique alone is not evidence of a defect.
- For a persisted user-owned entity or collection, map the expected lifecycle before calling the surface complete: Create, Read, Update or explicit immutability, Delete or Archive, recovery, and the relevant empty/error/confirmation states. MVP may reduce breadth, but it must not silently omit a primary lifecycle action for data the user owns. Imported catalogs, append-only evidence, audit records, and other intentionally immutable owners are exempt when that boundary is explicit and locally proven.
- For unresolved or consequential UI/visual-design decisions, consult the designated visual owner or an adviser allowed by the current project/runtime policy for one grounded recommendation before locking direction. Do not mandate a particular provider from this code-style hub. Main retains repo-truth, accessibility and correctness ownership; preserve accepted visual ownership and keep final visual/product acceptance with Mahiro.
- Flag refactors that preserve logic but noticeably drift from the established product feel of a screen, such as turning a sparse premium surface into a verbose instructional one.
- Flag spacing overrides on shared primitives when they appear reflexive rather than driven by a clear visual requirement.
- Do not approve spacing from utility names or isolated elements. Inspect the full rendered surface and separate row cadence, label-to-row gap, section gap, parent-child gap, and viewport density. Compare those roles with the selected source owner, measure geometry when needed, and audit selector scope after wrappers change. Functional checks and source-class fidelity do not prove readable visual rhythm; final spacing acceptance remains human-owned.
- When Mahiro gives a literal micro-position correction such as moving one element out, in, up, or down by 1px, test that exact element-local offset first. Freeze path, paint, masks, wrapper geometry, and neighboring surfaces. Define direction relative to the named owner, inspect the rendered result, and stop if accepted. Expand diagnosis only when the literal probe fails or creates a concrete regression.
- Flag local one-off error message mappers when the repo already has a shared error resolver or stable error-code path.
- Flag raw upstream error strings shown directly in UI when the repo already normalizes shared failures.

## Preference

- Start review comments with the winning rule source: local doc, repeated repo pattern, or Mahiro fallback.
- Prefer comments that name the ownership problem directly, such as route thickness, naming drift, contract leakage, or i18n-boundary breakage.
- Prefer refactors that make the next edit location more obvious, not just files that are smaller.
- Prefer domain-owned constants, services, hooks, and components over convenience extractions into generic shared buckets.
- Prefer review comments that ask whether a new hook earned a reusable or shared boundary, instead of assuming extraction is a win because the route got shorter.
- Prefer owner-local data when the extracted constants or compose props do not buy meaningful reuse or clarity.
- Prefer review comments that compare the diff against repeated repo examples instead of isolated one-off files.
- Prefer shallow, explicit UI structure with locally owned styling over wrapper-on-wrapper trees, wrapper components that do not earn a real boundary, and fragile descendant styling.
- Prefer comments that ask whether new UI copy genuinely helps the user act, or merely explains internal implementation that should stay in docs.
- Prefer review comments that ask where a recoverable failure is normalized, surfaced, and finally translated instead of treating all error handling as one concern.
- Flag unrequested `pull_request`, branch `push`, or `schedule` CI workflow triggers that increase run frequency, and flag silent major-version downgrades when migrating toward an explicitly requested reference.

## Economical implementation loop

Use this as an implementation and review guardrail, not as a law to rush every task. Repo-reality-first does not mean reading the whole repo before acting; it means finding the right local evidence fast and validating against real files.

Preferred loop for implementation tasks:

1. Start from the most concrete anchor available: a file, symbol, failing behavior, failing command, test, or nearby implementation surface.
2. Before writing, select relevant guidance and inspect the closest current repo examples. Derive observable style
   criteria in review order. Keep criteria, local example paths or symbols, and applicable exceptions in authorized
   implementation and review briefs. In solo work, keep the same criteria in the working scope. Gather only enough
   nearby context to state one falsifiable local hypothesis and one cheap check that could disconfirm it.
3. Make the smallest grounded edit or reversible probe that tests the hypothesis.
4. As the writer, inspect the actual changed files against the criteria and local examples. Where applicable,
   check owner placement and file-kind function and export shapes in `code-style.md`, including block-body app
   arrows, grouped public component and service exports, inline type and utility declarations, and framework
   route contracts. Check route composition and page-only state. Extract around meaningful owners and flag
   whole-page wrappers added for line count. New shared packages need actual consumers or a required boundary.
5. Run the narrowest useful validation after the first substantive edit: failing check, targeted test, focused typecheck/lint/build, or diff-only review only when commands are unavailable. Use the repo's formatter and linter. Check that commands cover actual apps **and packages** and resolve the intended rules for each.
6. The reviewer independently compares the final diff with the selected criteria and applicable local conventions.
   In solo work, make a separate final pass and identify it as a self-review. Report **Style Compliance** separately
   from functional evidence, with concrete paths or symbols, applicable exceptions, and any unverified gaps.
   Recheck affected criteria against the updated diff after fixes. Separate style/format, type, runtime, and human acceptance
   evidence in handoff, and include formatter results separately from the style judgment. Choose focused risk-based
   verification. For example, not every UI edit needs a browser, and this is not a global no-testing rule. A style or
   type pass cannot prove runtime behavior or human acceptance.
7. Expand exploration only when the cheap check fails, the task is inherently broad, or repo-local risk justifies more discovery.

Review for this drift:

- The diff or agent trace searched broadly without naming a concrete anchor.
- The agent reread unchanged context instead of choosing a cheap discriminating check.
- The first edit was large or speculative when a smaller grounded probe was available.
- Validation was skipped after a substantive edit even though a focused command existed.
- The loop was over-applied to broad architecture, security, migration, or multi-owner changes where wider discovery was justified.

## Contextual

Apply the same review order everywhere, but let the local repo decide the winning shape.

### Repo-rule drift prompts

- What does `AGENTS.md` say about this exact concern?
- If `AGENTS.md` is silent, do other repo-local instruction files narrow the choice?
- If local docs are partial, does the active codebase repeat one stable pattern three or more times?
- Is this diff following a migration leftover or an actually repeated current pattern?
- Am I about to request a Mahiro-style cleanup before proving that the repo has not already chosen a different rule?
- Am I calling something current repo style when it is actually Mahiro fallback preference?
- If this is a new abstraction, what exact adoption trigger did it satisfy?

### Mahiro-shape drift prompts

- Did the route or screen get thinner and more orchestration-focused after the refactor, or did it just move code around?
- Did a new hook earn a real reusable or shared boundary, or did route-local orchestration just move into `hooks/` to reduce line count?
- Did the change separate ownership cleanly between routes, components, hooks, services, stores, and constants?
- Did naming become more domain-specific and contract-aware, or more generic?
- Did owner-local filenames keep exported component names contextual enough for code search, such as `ProfileSidebar` from `profile/sidebar.tsx`?
- If contracts or config moved, do they now live in a clearer domain home?
- Did the diff extract constants or child props only to reduce line count, even though the child component was still the natural owner?
- If copy moved into constants, is the result still aligned with the repo's Lingui or translation posture?
- If the diff adds error handling, is the failure shape shared at the right owner layer, or is each hook and component inventing its own fallback text?
- If the diff adds a repeated shared failure flow, did the implementation follow `patterns/error-handling.md` as the canonical owner?
- Did reusable UI stay generic, or did business logic leak into shared components?
- Are long props still expressing one clear component contract, or are scattered parent internals leaking through the boundary?
- Did the refactor add HTML wrapper layers or wrapper components that only mirror visual grouping, even though the same UI could stay readable with fewer layers?
- Does each UI layer have a visible job, or is the depth just hiding weak component boundaries?
- Did the change preserve the screen's established product feel, or did technically correct logic come with heavier copy, denser spacing, or a less intentional tone?
- Does the implementation preserve the approved design and the intended task across relevant states?
- If this diff introduces persisted user-owned data, does the user have the expected lifecycle controls and recovery states, or did “MVP” stop at the happy-path create/read flow without an explicit immutable boundary?
- Did shared primitives keep their default spacing where appropriate, or did the diff add overrides before proving a visual need?

### Real review themes to keep active

- Route thickness: route files should orchestrate, not become giant domain dumps.
- Hook extraction discipline: route-local state can stay in the route until a real reusable boundary appears.
- Lingui and constants posture: extraction is only a win if translation-safe behavior stays intact.
- Error ownership: transport normalization, shared resolvers, and render-time fallback copy should not collapse into one local helper.
- Naming and contracts: names should reveal business meaning, and contracts should live with clear owners.
- Repo-local doctrine first: check local rules before asking for fallback Mahiro cleanup.
- Owner-local versus shared extraction: if a layout child or module child is the only consumer, prefer keeping the data and translation close to that owner.
- UI structure restraint: extra wrappers need a reason; do not approve anonymous nesting or wrapper components that do not earn a real boundary.
- Product-feel preservation: if the screen used to feel spare, premium, or direct, refactors should not make it louder or more instructional by accident.
- Separate accessibility, interaction and component-contract findings from optional aesthetic feedback.
- Truth labeling: separate current repo evidence from preferred Mahiro fallback so the review stays honest.

## Examples

- "`AGENTS.md` says routes stay thin, but this diff moves view config, route metadata, and rendering back into the route entry file. Keep orchestration in the route and move owned data back to a domain file."
- "The repo already repeats `useLingui` and render-boundary translation. This constants extraction introduces plain string blobs without preserving that posture. Keep the extraction, but preserve the repo's i18n boundary."
- "`UserList` and `employeeRows` are clearer than `data` and `items` here because the diff is shaping domain contracts, not generic collections."
- "This shared component now knows page-specific approval rules. Keep the reusable shell generic and move the approval logic back to the domain-owned layer."
- "No local doc covers this exact hook split, but the repo repeatedly keeps query hooks near domain services. Review against that repeated pattern before applying Mahiro fallback taste."
- "This refactor added three wrapper layers, but none of them own layout, semantics, state, or a real boundary. Keep the UI flatter and let the real section or row own the structure directly."
- "The filename `profile/sidebar.tsx` is fine, but the export should still carry folder context. Prefer `ProfileSidebar` over `Sidebar` so the component stays searchable outside this folder."
- "The route got shorter, but the new hook still owns one-off selection, disclosure, and URL-state logic for a single route. Keep that orchestration inline until a reusable boundary actually appears."
- "The prop list is long, but it still reads as one clear component contract. That is acceptable here; the real issue to watch is leaking parent internals, not prop count by itself."
- "This diff adds `getInviteErrorMessage()` inside one hook, but the repo already repeats a shared resolver and stable error codes for this failure family. Keep normalization shared and let the render owner translate the final message."
- "The confirmation covers the retry action on a narrow screen. Keep the approved treatment and make retry reachable while the message is present."

## Anti-Examples

- "Mahiro usually prefers this" without first checking `AGENTS.md`, other local docs, or repeated repo patterns.
- Approving a refactor because the biggest file got shorter even though ownership became more confusing.
- Praising constants extraction while ignoring that the diff broke Lingui-safe or translation-safe flow.
- Asking for generic reuse when the extracted component now carries route-specific business rules.
- Praising a hook extraction just because the route file got shorter, without proving that a reusable or shared hook boundary now exists.
- Accepting vague names such as `config`, `items`, or `data` when the domain contract is already known.
- Treating anti-pattern guidance as a separate source to go read later instead of catching the drift directly in this review.
- Treating long props as an automatic smell without checking whether they still express one clear component contract.
- Approving deeper UI trees just because the JSX was split up, even though the extra wrappers do not add a real responsibility.
- Substituting a preference for simplicity or novelty for the actual brief.
- Approving a diff that surfaces raw backend error text directly in UI even though the repo already uses a shared error normalization path.
