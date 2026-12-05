# Persistence

Use this lens for SQL, repository boundaries, transaction scope, concurrent writes, audit and stored representation. Database correctness is the behavior of committed statements under the actual schema and engine; it is not the presence of a store interface.

## Contents

- [Read the actual persistence path](#read-the-actual-persistence-path)
- [Queries, representation and nullability](#queries-representation-and-nullability)
- [Pick the concurrency mechanism](#pick-the-concurrency-mechanism)
- [Make transaction ownership visible](#make-transaction-ownership-visible)
- [Audit, remote effects and partial success](#audit-remote-effects-and-partial-success)
- [Verify with the real engine](#verify-with-the-real-engine)

## Read the actual persistence path

Read the schema and the effective query, including builder/generated SQL, active constraints, driver placeholder behavior, and scopes. Find the caller and its expected affected-row/absence behavior. A builder that looks typed does not make a filter safe or prove that related queries share one transaction.

Choose one clear shape already supported by the repo: a feature-local database operation, an owner-local store adapter, or a shared query capability with actual callers. Adding an interface or abstraction is not a transaction guarantee. A multi-step operation must show which caller owns the whole unit of work.

## Queries, representation and nullability

- Bind data values using the driver or established query tooling. Column and sort choices should come from explicit supported identifiers or enum-to-query mapping, not unvalidated user-controlled SQL syntax.
- Select known columns at stable boundaries. Keep aliases and scan order visible; handle no-row, iterator errors, affected-row counts and late close failures as applicable. Use request/worker context on operations that support it. Returning a Go zero value is not an automatic interpretation of SQL NULL or no row.
- Keep tenant/owner predicates near the actual storage operation. Match count and list predicates, define deterministic ordering, and verify query shape when filters are combined.
- Model absence intentionally. A nullable database column, omitted input and empty value are distinct when the feature cares. Pin both scanners and response conversion to that decision.
- Carry units across wire, Go and schema. A precise Go type does not recover precision discarded by an approximate column; currencies, ranges, rounding, scale, and timezone need explicit rules. For durations, normalize units at the boundary rather than guessing by column suffix.
- For expensive reads or lock waits, measure the query and representative cardinality in an authorized test/staging environment. A new index has write, lock, storage and rollout effects; name the workload that needs it.

## Pick the concurrency mechanism

| Invariant | Candidate | Necessary check |
| --- | --- | --- |
| One record per key or relation | Unique constraint (+ proper null semantics) | Concurrent inserts; classify only the expected constraint |
| Transition only from an allowed state | Conditional update with affected-row or returned-row interpretation | Two writers deriving the same prior state; result at the real scope |
| Update depends on previous value and audit must match | Lock/read/update/audit inside one transaction, or one equivalent SQL statement | Each audit pair matches that committed update |
| Invariant spans rows/keys | Transaction, row/table locking, constraints, or suitable isolation defined by the target | Competing operations including conflicting lock order/retries |
| Same result for a repeated request | Durable key scoped to the business/principal, with agreed payload and response rules | Replay, conflicting usage, timeouts and restart if contract requires it |

Use informative prechecks for a better caller experience, not as the sole concurrent guard. For a simple write, a single conditional statement can be clearer than a read/lock/write sequence. If a zero-row result could mean missing, forbidden or a competing state change, preserve the chosen public resolution and non-disclosure policy.

**Example: reserve a remaining unit.**

~~~sql
UPDATE stock
SET remaining = remaining - 1
WHERE account_id = $1 AND sku = $2 AND remaining > 0
RETURNING remaining;
~~~

This illustrative PostgreSQL query guards the decrement where writers meet. The boundary still chooses how zero rows are presented. If the same operation must write a matching ledger row, place both under one transaction. A separate unlocked read of the prior quantity is not proof the ledger numbers match a serialized update.

## Make transaction ownership visible

1. The use case chooses what must commit or roll back together. Queries receive a transaction-bound handle/capability or use the target's verified context mechanism.
2. Start the transaction near the durable unit; acquire resources in a consistent order when several writers interact.
3. End every terminal path. Inspect iterator/statement errors, commit errors and rollback behavior of the actual abstraction.
4. Return a successful durable result only after the owning commit succeeds. If commit acknowledgement is lost, decide what the caller can rediscover before attempting another write.
5. If using a retrying transaction helper, verify which failures retry and whether the callback is rerun. Callback side effects outside SQL may repeat.

~~~go
package stock

import (
	"context"
	"database/sql"
	"fmt"
)

func recordAdjustment(ctx context.Context, db *sql.DB, accountID, sku string, delta int64) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin adjustment: %w", err)
	}
	defer tx.Rollback()

	var remaining int64
	err = tx.QueryRowContext(ctx, `
        UPDATE stock
        SET remaining = remaining + $1
        WHERE account_id = $2 AND sku = $3
        RETURNING remaining
    `, delta, accountID, sku).Scan(&remaining)
	if err != nil {
		return fmt.Errorf("adjust stock: %w", err)
	}
	if _, err := tx.ExecContext(ctx, `
        INSERT INTO stock_adjustments (account_id, sku, delta, remaining)
        VALUES ($1, $2, $3, $4)
    `, accountID, sku, delta, remaining); err != nil {
		return fmt.Errorf("record stock adjustment: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit adjustment: %w", err)
	}
	return nil
}
~~~

This illustrates scope, not a full inventory policy or database fixture. It presumes a compatible schema with the required invariants and numeric bounds. Production ownership must define expected errors, nonnegative balances if required, authorization and retry identity. The deferred rollback is a backstop; the commit determines success. Do not call an outer `db` method by accident inside the transaction. Nested helpers cannot be treated as savepoints or independent commits without inspecting the pinned implementation.

## Audit, remote effects and partial success

Audit may be a mandatory ledger, a separate administrative stream, or best-effort telemetry. Decide before choosing order:

| Requirement | Appropriate result |
| --- | --- |
| A mutation is invalid without its audit entry | Commit both together in the same database transaction where supported; failure must not leave the main mutation committed |
| Audit system is separate and must eventually observe changes | Record durable intent atomically or use an explicit reconciled failure model; define a retry/recovery owner |
| Only diagnostic logs are needed | Use normal observability and do not label it a durable audit trail |

Keep external network calls outside database transactions by default; a row lock cannot roll back a provider effect. If a proven cancellation or coordination contract intentionally holds a lock during network work, identify how long it can block and how the failure/unknown window is recovered. See [jobs](jobs-and-integrations.md) for durable handoff.

### A ledger case that looks atomic but is not

Suppose each adjustment reads the old balance, then applies `balance = balance + delta` and logs both numbers. The update is atomic on the balance row; two transactions can still have read the same old value before either acquired the update lock. The final total may be correct while the individual audit pair is not.

| Observation | Sufficient? |
| --- | --- |
| Final balance after both increments | No. It tells nothing about the prior value in each ledger row. |
| Both handlers returned success | No. It tells nothing about the contents, transaction or visibility of the ledger. |
| Each committed row's before/delta/after matches the serialized change, final balance agrees, and failure leaves no partial adjustment | Useful proof of that invariant under the tested engine and isolation. |

Fix the actual old-value selection and logging in the same guarded unit. A lock acquired after the unprotected read cannot retroactively make that value current. If the audit is separate by design, give it a durable association and a recovery contract instead of implying it was part of the commit.

### Production edge: selected scope and work bounds

A list can be logically correct but unbounded. Confirm limit, offset/cursor, deterministic order, matching scope for any count, and how filters combine. In a worker, avoid selecting a huge range and holding locks while each row makes a network call. If the workload earns batching, choose batch size from the query/lock semantics and retry owner, not a universal constant. Record the measurement boundary; a small disposable fixture proves semantics, not production query cost.

## Verify with the real engine

A fake proves caller mapping and orchestration. Verify locking, isolation, constraints, database types, SQL dialect and commit/rollback with the relevant disposable database and schema. Check after the transaction, not only the error returned to the Go caller. Compare an audit pair and persisted balance, verify denial leaves no row, or coordinate two connections and prove only the allowed transition commits. Include a transaction-failure case when transaction scope changed. Broaden only to the boundaries touched.

A new schema must also work across the supported upgrade and rollout path. See [migrations](migrations.md).
