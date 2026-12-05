---
name: mahiro-go-style
description: Implements, refactors, and reviews Go backend code in Mahiro's repo-first style. Use for Go code shape, APIs, SQL and migrations, workers, integrations, service lifecycle, testing, or Go PR reviews. Not for frontend-only work, other backend languages, or a substitute for a security audit.
---

# Mahiro Go Style

Use this Go sibling of `mahiro-style` to make backend code easier to read, change, and verify. Start at the caller and follow the operation to its real owners: the process, the HTTP contract, the persisted state, and any work that continues after the response. Do not turn these boundaries into mandatory layers.

## Operating posture

- **Existing repo:** treat the applicable instructions, current toolchain, mounted behavior, and repeated neighboring code as evidence. First find what the target already decided.
- **New service:** propose the smallest runnable slice and the check that proves its outcome. Use the project guide when a concrete baseline is needed, not as a scaffold to copy by default.
- **Requested reference:** transfer the reason a pattern works, not a package tree, library, deployment stack, or wire format. Name any prerequisite the reference has that the target does not.
- **Mixed stack:** use this lens for Go and `mahiro-style` for frontend code shape when available. Neither overrides the shared client/server contract.

This skill does not choose product policy, authorize a rewrite, install tools, deploy, or publish Git changes. A review does not authorize edits, posting or approval. Use domain-specific guidance for a security audit or a release procedure when that is the actual request.

## Decision sequence

1. **Frame the job.** Recover the target and outcome. Distinguish implementation, behavior-preserving refactor, review, and planning. Ask only if an unresolved decision would change behavior, authority, or the verification path.
2. **Ground it in one actual path.** Read the applicable local rules, nearest working peer, `go.mod` or workspace, and repo commands. Trace registration or the entrypoint through dependencies to its state or external result. Record the public or durable contract that must survive.
3. **Select the smallest useful guidance.** Read code shape before writing Go; add the one or two references for the changed boundaries. Start review from the checklist and inspect only the implicated paths. Use the project guide end to end only when that scope is useful.
4. **Make the owner-level decision.** Use a concrete local path until a second caller, distinct lifecycle, obscured transaction, or other demonstrated pressure earns a boundary. Preserve compatibility and distinguish an unsupported fallback from a correctness defect.
5. **Verify where the claim could fail.** Format with existing tooling. Match the check to the claim: mounted HTTP, real database, controlled provider double, process lifecycle, or release artifact. Report exactly what ran and what it did not prove.

## Routing examples

| User request | Start here | Keep in scope |
| --- | --- | --- |
| Clean up this Go file without changing behavior | Code shape and naming | Preserve exports, error behavior, and wire/data shape. |
| Add a protected list or lookup | HTTP and access state | Fit the existing REST or JSON RPC contract; check mounted middleware, response shape, ordering where relevant, and query scope. |
| Make this balance update safe with concurrent requests | Persistence and testing | Exercise the invariant on the real database engine; no new architecture from the request alone. |
| This job returns success but sometimes does nothing | Jobs, then provider or telemetry if implicated | Distinguish state committed, enqueue accepted, work running, and effect observed. |
| Start a new Go service or review its project layout | Project guide and ownership | Propose or implement only the authorized runnable slice. |
| Review my Go PR | Review and verification | Lead with material consequences and exact evidence; do not edit. |

## Foundations

| Question | Read |
| --- | --- |
| Which rule wins? What is proven, preferred, unearned, or ready to adopt? | [Precedence and adoption](references/precedence.md) |
| How should the file, imports, structs, functions, and seams read? | [Go code shape](references/go-code.md) |
| What should the package, method, ID, unit, status, and file be called? | [Names and contracts](references/naming.md) |
| How should modules, commands, packages, dependencies, and feature boundaries grow? | [Project and package structure](references/project-structure.md) |
| How do I review a diff, prove a finding, and close without overclaiming? | [Review and verification](references/review-and-verification.md) |

## Patterns

| Question | Read |
| --- | --- |
| What does the mounted REST or RPC API accept, promise, and return? | [HTTP and API contracts](references/http-contracts.md) |
| How do errors, cancellation, deadlines, and process-owned contexts travel? | [Errors and context](references/errors-and-context.md) |
| Who may act, and what data or state is authoritative? | [Access and state ownership](references/access-and-state.md) |
| How do SQL, constraints, transactions, and audit stay consistent? | [Persistence](references/persistence.md) |
| Who applies schema changes, and how do upgrades and mixed versions work? | [Migrations and rollout](references/migrations.md) |
| What do job receipts, retries, scheduler ownership, and recovery mean? | [Jobs and scheduling](references/jobs-and-integrations.md) |
| How should outbound clients, deadlines, and ambiguous effects be handled? | [Provider integrations](references/provider-integrations.md) |
| Who owns configuration, readiness, concurrency, and shutdown? | [Runtime and configuration](references/runtime-and-config.md) |
| What can operators observe, and what proves a deployment is ready? | [Observability and operations](references/observability-and-operations.md) |
| Which test, fixture, race check, or CI job actually proves the claim? | [Testing and evidence](references/testing.md) |

[Project guide](PROJECT-GUIDE.md) walks one small feature from mounted HTTP to process wiring and tests, then shows the decisions needed to move to PostgreSQL or a separate worker. Each stage labels what is implemented, verified, or illustrative.

## Output contract

- **Implementation/refactor:** name the actual owner, changed or protected contract, and strongest check run. A resolved typecheck is not a demonstrated request or durable write.
- **Review:** give material findings first: exact path, reachable trigger, consequence, minimal recommendation, and appropriate proof. Distinguish source inference from observed failure.
- **Planning:** name the slice and its check; mark choices `Preferred Direction`, `Not Established Yet`, or `Adoption Triggers` when the target has not decided. A plan is not permission to scaffold, migrate, release, or replatform.
