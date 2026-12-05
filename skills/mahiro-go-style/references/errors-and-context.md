# Errors and Context

A failure has at least two readers: the caller deciding what to do, and the maintainer diagnosing what failed. Keep a stable classification for the first, useful bounded detail for the second, and a cancellation/lifetime contract that actually reaches blocking work.

## Contents

- [Choose the failure contract](#choose-the-failure-contract)
- [Wrap, translate and log at the right boundary](#wrap-translate-and-log-at-the-right-boundary)
- [Context lifetime and deadlines](#context-lifetime-and-deadlines)
- [What cancellation does not prove](#what-cancellation-does-not-prove)
- [Examples and counterexamples](#examples-and-counterexamples)

## Choose the failure contract

| Failure | Typical owner and representation | Caller decision |
| --- | --- | --- |
| Expected missing row | Translate storage absence at the feature/storage seam if callers should not depend on the driver | Not found, possibly non-disclosing |
| Invalid business input or transition | Domain sentinel or typed violation where callers need fields or kind | Correct input or choose a valid transition |
| Constraint or competing write | Translate the known condition, preserving unrelated storage failures | Ask for newer state, reuse an accepted receipt, or stop |
| Dependency failure | Wrap with bounded operation detail; classify only proven retryability | Retry under a budget, reconcile, or fail safely |
| Cancellation/deadline | Keep the signal reachable when useful; name the scope of the timeout | Stop, retry read, or observe outcome before another write |
| Internal programming/boot error | Diagnose at the owning process/request boundary | Do not advertise success or expose private detail |

Sentinels suit stable categories; a typed error earns its shape when callers need structured detail. Favor `errors.Is` and `errors.As` over string matching when the target's version and contract support wrapping. Do not export a new category only for a log or force each layer to invent one. A reusable operation should not call the transport's response writer.

## Wrap, translate and log at the right boundary

- Use context such as `load invoice: %w` when it helps locate a failure and callers may legitimately inspect the cause. Wrapping exposes an error identity; translate instead of exposing an implementation detail callers should not depend on.
- Translate only a known constraint or result to a domain category. An unavailable table is not “record missing,” and a uniqueness error from an unrelated field is not proof a retry already succeeded.
- Keep domain failures purposeful and public codes stable. Avoid raw SQL, provider bodies, file paths and private identifiers in client errors. Prefer private cause/debug metadata with the existing redaction policy.
- Log or instrument at the boundary that can add useful correlation and make a decision. Repeating the same error at query, store, service, handler and middleware obscures volume. Distinguish expected handled outcomes from unexpected operational failures.
- If cleanup can fail, preserve the primary error and expose cleanup failure through the appropriate existing mechanism. A failed transaction commit cannot be reported as success because all statements returned nil.
- Panics are not ordinary input validation. Follow the existing boundary recovery policy, and remember process-level recovery has no bearing on goroutines without their own supervision.

~~~go
package reservation

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("reservation not found")

func loadID(ctx context.Context, db *sql.DB, id string) (string, error) {
	var found string
	err := db.QueryRowContext(ctx, `SELECT id FROM reservations WHERE id = $1`, id).Scan(&found)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		return "", ErrNotFound
	case err != nil:
		return "", fmt.Errorf("load reservation: %w", err)
	default:
		return found, nil
	}
}
~~~

This is an illustrative PostgreSQL lookup; scope remains the real operation's responsibility. Map the expected sentinel outside the lookup. If callers must not inspect any driver details, choose a private diagnostic path and a safe fallback contract instead of returning wrapped driver errors across a public package boundary.

## Context lifetime and deadlines

Use `ctx context.Context` first in Go operations that need it; preserve established framework signatures at their edge. Pass it to context-aware SQL, HTTP and provider APIs. Store shared dependencies on owning structs, not incoming request contexts.

| Lifetime | Parent | Expected shutdown |
| --- | --- | --- |
| Request or invocation | Caller/router/worker attempt | Stop on cancellation or caller deadline |
| One downstream operation | Caller with a smaller timeout if justified | Cancel child promptly; do not extend parent work |
| Worker loop or periodic scheduler | Process-owned context | Stop accepting work, then finish or relinquish according to the work contract |
| Final bounded cleanup | Context chosen for cleanup, not an already canceled request | Enforce the process shutdown budget explicitly |

Defer cancellation when creating a derived context, and keep per-iteration cleanup scoped if work repeats. Budget for attempts *and* delay and closing, not just one request. Do not replace request context with `context.Background()` inside a downstream call to make a failed timeout test pass. Do not use context values as discovery for ambient clients; if an established transaction/principal carrier uses context, trace it and test inheritance through nested calls.

Pass typed identity and business inputs when that makes ownership visible. Use context metadata only for actual cross-cutting propagation. For intentional detachment, state who owns the work and when it stops; if it must survive a process restart, record it durably rather than spawning a request goroutine with a detached context.

## What cancellation does not prove

A local timeout means the caller stopped seeing a response. A database commit, queue insertion or remote write may have taken effect. Exact behavior depends on the driver or provider and on where the timeout occurred. Distinguish a known rollback/failure from an unknown result. Prefer rediscovering the persisted/request state or reusing a durable request key over blindly replaying a mutation. See [provider integrations](provider-integrations.md) and [persistence](persistence.md).

### Boundary example: unexpected failure after a successful phase

A receipt-writing function saves a record and makes a provider call after commit. A caller sees a timeout while the provider may already have accepted it. Keep three things separate:

| Layer | Representation |
| --- | --- |
| Process diagnostic | Stable operation name and bounded correlation; cause may be wrapped inside the private boundary |
| Durable operation | Accepted with provider outcome unknown until reconciliation or a proved retry |
| Wire result | Existing accepted/retry/status contract; do not expose a raw network error or pretend rollback |

If changing only error text, do not accidentally detach `context.DeadlineExceeded` from callers that use `errors.Is`. If changing the behavior to pending, it is a contract change, not a cosmetic wrap. Check the bound/read and cancellation effect where the caller actually branches.

### Stop and cleanup order

After acquiring a database iterator, an HTTP body or similar handle, arrange closing at the smallest responsible scope. A loop over many results should not keep all resources open due to one outer `defer`. A cleanup error after an earlier failure should not erase the primary failure; choose scoped logging or deliberate error joining according to local policy. On a write path, check if closing or finishing a phase can surface a material failure before returning success.

When canceling a fan-out, make error collection and worker shutdown part of the same owner. A promise that the caller can stop waiting does not guarantee underlying goroutines have released network or database resources. Test cancellation with a controlled dependency rather than a clock-only assertion.

## Examples and counterexamples

- **Wrapped domain miss:** a store wraps an expected sentinel once. A mounted test catches a mapper using equality when it should recognize a wrapped error under the repo's contract.
- **Timeout budget:** caller deadline is shorter than the adapter's preferred timeout. The request should still resolve on the earlier deadline; verify context reaches a fake that blocks until cancellation.
- **Cleanup budget:** process cancellation arrives during graceful shutdown. Passing the already-canceled worker context to a required flush causes immediate abort. Use a separately bounded cleanup context at the process owner, not throughout domain code.
- **False failure:** a provider returns an ambiguous timeout after accepting the request. Do not label it safely retryable based solely on a generic timeout branch. Test the recovery decision, and say what only a real provider test could prove.
