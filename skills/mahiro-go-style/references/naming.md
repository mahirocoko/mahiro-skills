# Names and Contracts

Good names let a reader distinguish an internal decision from a public promise. Apply familiar Go spelling and the target's domain vocabulary rather than copying TypeScript names or renaming an entire package to match a style lens.

## Contents

- [Stable vocabulary](#stable-vocabulary)
- [Packages, files and local names](#packages-files-and-local-names)
- [Use-case, type and error names](#use-case-type-and-error-names)
- [Units, status and serialized names](#units-status-and-serialized-names)
- [Review a rename](#review-a-rename)

## Stable vocabulary

List the nouns the caller already knows: account, organization, order, reservation, or document. Determine which one owns the affected row, permission and lifecycle. Two different identifiers with the same type are still different contracts, and similarly named objects across a provider and a domain must not silently swap.

If the same word means a transport DTO and a persisted entity, qualify it where ambiguity matters: `CreateRequest` versus `Order`, or `ExternalOrderID` versus `OrderID`. Avoid adding prefixes everywhere just to make a table look consistent. Choose names at the call site first.

## Packages, files and local names

- Prefer a short package name that describes a capability or owner. Read the import path and the qualified call together: `invoice.Reader` communicates more than `invoice.InvoiceReader`. A package that happens to contain adapters does not automatically need `interfaces` or `impl`.
- Keep domain vocabulary consistent across filenames when the package has several related operations. Use filenames like `approve.go` or `postgres.go` after the operation or adapter needs navigation; keep one file if a split would only create smaller islands. Preserve `_test.go` and applicable toolchain file suffixes.
- Short receivers and locals are fine in short scopes: `r` on a request, `tx` on a transaction, `n` on a length. Use specific names when variables cross multiple branches or scopes: `currentBalance` versus `delta`, `providerID` versus `requestID`.
- Pick idiomatic common initialisms (`ID`, `URL`, `HTTP`) within Go identifiers when the target has not decided. Preserve external keys and provider spelling through explicit tags/adapters.
- Name a package by its purpose rather than a catch-all. If it really has one focused general capability, name that capability. A generic-looking shared folder is not evidence of a shared responsibility.

## Use-case, type and error names

| Thing | Useful naming | Misleading unless contract supports it |
| --- | --- | --- |
| Domain transition | `Approve`, `Publish`, `Reserve` | `Update` for a transition with specific invariants |
| Singular lookup | `Get` or `Lookup` with documented absence | `Find` when apparent nil success is impossible to interpret |
| Demand or background action | `RequestExport`, `EnqueueDelivery` | `Export` or `Send` if the call only records intent |
| Wire shape | `CreateRequest`, `ListResult` within the owning feature | `SharedDTO` with unrelated responsibilities |
| Stable domain failure | `ErrNotFound`, `ErrConflict` in its package | `ErrSomethingWentWrong` as the public classification |
| Boolean | `includeArchived`, `isReady`, `hasMore` | `flag` or a double negative around a default |

Do not enforce a universal `Get` versus `Find` semantic. Read the target's established absent-result contract first. An exported sentinel or typed error is a promise to callers; define one only if callers truly branch on it. In a failed transition, `ErrInvalidState` is more useful than a status name if the caller can recover differently than on a missing record.

## Units, status and serialized names

**Preferred direction for new contracts:** when the target has no established convention, use idiomatic PascalCase for exported Go fields (`JobID`, `AcceptedAt`), camelCase for JSON keys (`jobId`, `acceptedAt`), and snake_case for PostgreSQL tables and columns (`export_jobs`, `accepted_at`). Use explicit JSON tags to keep the wire name independent of Go and SQL. Preserve the casing expected by existing consumers; do not rename public fields or database columns just to align these representations.

Name units at translation boundaries: `retryAfterSeconds`, `amountCents` when the currency has that fixed minor unit, `startsAt` for an instant, `localDate` for a date with no offset. Inside the domain prefer types such as `time.Duration` to flags whose numerical units depend on memory. Avoid “cents” when multiple currencies or variable scales are possible; carry currency and agreed minor-unit rules.

Status names should say what is true: `pending` records durable intent, `running` reflects the named owner claim, and `delivered` requires the stated effect evidence. If `accepted` means accepted by the provider, distinguish it from the system accepting a caller's request. Establish failure, retry and terminal words before they enter emitted jobs or dashboards.

~~~go
package export

import "time"

type Receipt struct {
	JobID        string    `json:"jobId"`
	AcceptedAt   time.Time `json:"acceptedAt"`
	PollAfterSec int       `json:"pollAfterSeconds"`
}
~~~

The tag is an independent contract. Rename the Go field for clarity if needed, retaining the tag, client expectation and generated output. A queue's job-kind string, metrics label value, environment variable or migration filename is similarly independent from an internal Go rename. Naming something a receipt does not define its status semantics; the [job contract](jobs-and-integrations.md) does.

### Trace one name across four representations

| Representation | Example | Who decides |
| --- | --- | --- |
| Domain phrase | “Payment accepted” | Product contract: accepted for processing or actually settled |
| Go identifier | `AcceptedAt` or `SettledAt` | Feature owner, reflecting the real event and timestamp |
| Wire/queue value | `"acceptedAt"` or `"payment_accepted"` | Public consumer and persisted payload compatibility |
| Storage/diagnostic column | `accepted_at` | Schema, queries and downstream analytics |

If a job previously used “done” to mean provider accepted, changing only the Go enum to “settled” invents a stronger state. Keep the mapping or introduce a real distinct transition. For metric names and payloads, avoid reusing a stable value with a different meaning; a release that changes meaning silently can make dashboards and retained work misleading.

### Precision at the call site

Compare `schedule(at, 10, true)` with `schedule(DeliveryWindow{StartsAt: at, MaxAttempts: 10})`: the latter is only better if “10” really is attempts, not retries after the first attempt, and there is a coherent delivery-window concept. If the independent third argument toggled whether a receipt is durable, hiding it inside another named field does not solve the ownership problem. Separate the concerns at the feature boundary.

Prefer domain verbs that distinguish reads from effects: `GetDelivery` reads unknown/pending state, `RetryDelivery` requests a recovery, and `ReconcileDelivery` compares the authoritative records. Avoid “sync” as the only name when the direction and source of truth matter. Use one name for request, attempt, idempotency key and provider reference rather than a single ambiguous `ID` when all four occur together.

## Review a rename

1. Find actual readers: Go imports, HTTP clients, provider contracts, config inputs, SQL scan/projection references, monitoring and queued payloads as applicable.
2. Preserve wire names and stable variants unless a contract change was authorized. If changing only a private name, scope the patch to the current owner.
3. Regenerate from the real source where needed. A changed tag with stale docs and clients is not a completed rename.
4. Check the affected boundary. Serialize a representative response or consume an old persisted payload if compatibility matters.

**Counterexample:** an internal `Send` is renamed `Enqueue` to say what it does. The serialized job kind cannot be renamed with it if workers still consume the old name. Keep both changes separate and plan compatibility explicitly if the external name must change.
