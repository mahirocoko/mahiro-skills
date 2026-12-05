# Review and Verification

Review the affected contract before judging fallback style. Distinguish reachable defects, preference, open product decisions, and evidence gaps. A good report gives the maintainer a falsifiable claim and the smallest owner-level correction.

## Contents

- [Recover the review scope](#recover-the-review-scope)
- [Falsify one specific concern](#falsify-one-specific-concern)
- [Review checklist by boundary](#review-checklist-by-boundary)
- [Classify and report](#classify-and-report)
- [Examples and stopping rule](#examples-and-stopping-rule)

## Recover the review scope

- Confirm base/head and accepted behavior. If a PR or comparison revision is named, anchor findings to it, not the local default branch by assumption.
- Read the applicable instructions and similar current implementation. In a mixed repo, read the consumer contract, not all frontend code.
- Identify what is authorized: comment draft, review only, behavior-preserving refactor, actual patch or release verification. Review does not authorize editing or posting. A compatibility conversation does not authorize a contract change.
- Write the primary invariant: which caller, outcome and durable effects must survive? Review the smallest full path, including applicable registration/middleware, generated contract, migrations and release edges.

## Falsify one specific concern

1. **Anchor:** exact line and active owner.
2. **Claim:** the concrete condition and result that may be wrong.
3. **Check the opposite:** adjacent implementation, middleware, real constraint, helper semantics, consumer or rollout topology that might already prevent it. Name what would invalidate the claim.
4. **Prove or limit:** choose the appropriate fixture under the request's scope. For source-only work, explain consequence as source-supported or inferred, not reproduced.
5. **Recommend:** smallest suitable owner-level correction and proof, not an unrelated redesign or global framework change.

For example, “audit occurs after commit” is a source observation. “Caller gets a failure after mutation if this audit call errors” depends on the actual flow and mapper. “This happens in production” needs runtime evidence; do not assume it.

## Review checklist by boundary

| Boundary | Questions that catch regressions |
| --- | --- |
| Code shape | Is the operation readable at its caller? Did exports, tags, lifetime or observable errors change? Did the refactor earn its seams? |
| Ownership | Which process/feature now owns the rule? Can another entrypoint bypass or duplicate it? Are dependencies scoped to real consumers? |
| HTTP | Is the route mounted under the expected group? Does the existing consumer see its expected status, headers, body and completion signal? |
| Access/state | Who authorized the operation, which data qualifies, who owns durable state and what happens when state is stale or identity changes? |
| Persistence | Are predicates applied at the write boundary, values bound, null/zero/units preserved, transaction handle shared and commit error visible? |
| Schema/release | Who applies, how are paths triggered, does the artifact carry the migration, and can old/new processes coexist at that point? |
| Jobs/providers | What does the receipt prove? Is handoff atomic or reconciled? Are retries bounded and duplicate/unknown effects handled? |
| Runtime | Who owns resource creation/cleanup, deadlines, readiness and shutdown? Does the actual shipped process match assumptions? |
| Evidence | What did the fixture execute, which cases were skipped, and is there an actionable proof gap before acceptance? |

Use [testing](testing.md) for the actual proof plan. Do not turn the checklist into demands for unrelated checks.

## Classify and report

| Kind | When to use | Example |
| --- | --- | --- |
| Correctness finding | Reachable behavior breaks a supported contract | A write may commit but the caller retries it as if nothing happened |
| Maintainability recommendation | Local behavior works; an earned change would make it safer to evolve | Move a transition to the feature before a second caller adds a duplicate |
| Product decision | Local evidence does not define the intended outcome | Should a rejected application permit a new submission? |
| Open verification | A significant claim lacks check coverage or fixture access | Source suggests the new workflow misses migration-only pushes; no CI run verified |

Lead with material findings. Include location, trigger, consequence, recommendation and appropriate check. Separate exact observations from inferences. Do not block a PR for not following an unadopted fallback. Do not record “all clear” beyond the checked scope or credit a command the reviewer did not run.

### Worked review contrast

| Claim | Evidence to look for before posting | Classification if evidence falls short |
| --- | --- | --- |
| A new denial is missing | Real route group and policy plus a reachable stored write in the affected caller path | Keep as a question if the authoritative policy is unknown |
| Removing an import/adapter breaks wire shape | Actual tag, generated binding, response encoder and consumer behavior | Do not call a qualified-name change breaking by itself |
| A transaction silently uses the wrong handle | Inspect the context/handle actually passed after the boundary and how the helper retrieves it | Prefer targeted check; do not infer from function names |
| A published worker ignores older payloads | Read register/decode + rollout overlap or queue drain contract | Name the deployment precondition rather than asserting all releases break |
| An interface is unnecessary | Find no other consumer/required substitution and show impact on comprehension or ownership | Optional maintainability recommendation, not a correctness blocker |

### Apply the rubric to a style-only refactor

Record that route/method, body/headers, accepted inputs, storage scope and terminal states are preserved. Inspect the moved dependency and the nearest real caller rather than grading file count. Check changes to imports, generated artifacts, typed errors and lifetimes. If the refactor proposes better error classification or a different retry result, break that out as a behavior change for approval; don't hide it behind successful formatting.

## Examples and stopping rule

**Useful finding:** “The operation returns a job ID after the write commits while ignoring enqueue error. Under an enqueue failure the caller can see a receipt for work that does not exist. Put insertion in the owning transaction if supported, or return an honest pending state with reconciliation. Exercise the failure through the mounted caller and check durable state.”

**Do not manufacture:** “This feature package has a concrete store, so it must move to a repository interface.” Nothing in that statement shows target guidance, ownership pressure or regression. Report only if there is a concrete impact.

**Actionable no-finding:** “Mounted contract and transaction owner were reviewed against the specified revision; the focused fixture passed. Provider behavior and deployed rollout were not run.” The user can tell what remains and why.

Stop once the requested scope is checked and limited or blocked honestly. Do not run a larger release/probe because a source review cannot prove runtime, and do not claim a later human/product gate has passed.
