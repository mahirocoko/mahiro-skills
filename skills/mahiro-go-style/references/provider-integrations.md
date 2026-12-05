# Provider Integrations

Put provider protocol knowledge at an adapter boundary while the feature keeps ownership of user-visible outcomes. Read the pinned SDK or protocol contract before claiming a timeout, retry or error means a specific thing.

## Contents

- [Composition and adapter ownership](#composition-and-adapter-ownership)
- [Budgets, responses and classification](#budgets-responses-and-classification)
- [Retry and unknown effects](#retry-and-unknown-effects)
- [Inbound events and reconciliation](#inbound-events-and-reconciliation)
- [Verification](#verification)

## Composition and adapter ownership

Compose reusable clients with environment-supplied configuration, authentication and transport settings at the process owner. Avoid per-request transport churn and hidden environment reads in feature functions. Respect the actual client's concurrency/lifecycle contract; initialization and close belong to the owner that acquired it.

| Layer | Keep there |
| --- | --- |
| Process composition | Endpoint, credential source, configured client, resource/close policy |
| Adapter | Request construction, timeouts within parent budget, protocol mapping, bounded parsing, provider request ID |
| Feature | What success means, which provider outcome can be retried, what operation identity persists |
| Transport / job executor | Public response or attempt status, correlation, cancellation and handoff |

Use typed consumer input/output and do not leak an entire SDK model into unrelated domain code. A feature may call its one concrete provider client directly if the responsibility stays clear. A seam earns its cost when it expresses a required operation, allowlisted destination, or controllable result; don't mirror the whole SDK in an interface. Keep any real endpoint and credentials out of tests and diagnostic examples.

## Budgets, responses and classification

- Pass the caller's context to the actual I/O; bound attempts and overall work using the project's budget. Distinguish connect, read, whole-request and provider-specific operation times before changing settings.
- For an HTTP adapter, close bodies on all successful transport responses; cap unexpected response data and handle status/body consistently. Avoid trusting an HTTP transport success as business success. Follow the target's explicit redirect policy and data scope.
- Translate stable provider categories when the contract documents them. Preserve a safe diagnostic identifier and measurable classification for operations; do not leak raw responses or credentials into client errors, test logs or high-cardinality metrics.
- Respect throttling guidance and explicit retry hints when meaningful, bounded by the remaining budget. Do not assume an SDK with auto-retry has only one attempt or that its goals match the product's.
- Distinguish authenticated request failure from terminal business rejection and provider outage. Do not degrade all three into “not found” or retryable.

## Retry and unknown effects

| Observation | Usual decision | Must establish |
| --- | --- | --- |
| Known request not sent | A bounded retry may be safe | Transport certainty and budget |
| Rejected before effect under the provider contract | Correct/retry only as documented | Same operation identity and rejection reason |
| Timeout or connection loss after possible acceptance | Reconcile before retrying, or reuse a verified idempotency key | Scope, lifetime, payload rules and duplicate behavior of the key |
| Provider accepted an async operation | Store remote ID, then poll or observe callbacks | Acknowledgement vs finished effect |
| Provider reports completion | Record local terminal state with appropriate correlation | Delivery/observation promised by the feature, not inferred from naming |

If the provider offers no safe dedupe/query, expose and recover an unknown outcome instead of manufacturing exactly-once delivery. A local request ID is not automatically a provider idempotency key. Store the key with the business intent before issuing effects if it must survive a retry; respect request payload consistency and replay horizon.

**Example:** billing provider accepts a write but the client deadline expires first. Persist the external reference when available, look up by the supported operation key, and resolve one local record. Do not create a new request identity merely to work around the timeout.

## Inbound events and reconciliation

Use the target's supported event verification and identity rules before authorizing any update. Treat provider deliveries as repeatable and potentially out of order. Map only documented event kinds, persist a stable receipt if deduplication matters, and make the guarded transition reject stale reversals. Record disposition rather than treating receipt itself as proof of completion.

Read-only status lookup and write recovery are different operations. Schedule reconciliation with rate budgets, observability, stop conditions and a clear owner for results requiring operator judgment. Do not log payloads to discover which event happened if safe metadata suffices.

### Transport-versus-domain counterexample

A Go adapter gets an HTTP 200 and a response containing a stable result field and an operation reference. If the result is pending, the feature may record that reference and return accepted, not completed. If the result is an unknown enum, an unconditional mapper defaulting to success can hide a newly released provider state. Favor the established unknown/failure policy and test the durable decision rather than silently accepting malformed response fields.

| Adapter proof | Feature proof |
| --- | --- |
| Path, method and approved headers/body match the provider contract | Attempt uses the business operation key and records the resulting state |
| Body is closed and unexpected data is bounded | Failure does not create a second business write |
| Caller cancellation reaches the request | A possibly accepted effect has a rediscovery/reconciliation owner |
| 429 or documented retry class is mapped | Retry budget accounts for SDK plus workers and caller attempts |

### Choose the least complex seam

If the only integration is a lookup returning one stable domain fact, a concrete adapter with one call and one local test suffices. If slow requests, provider auth refresh and ambiguous writes all use distinct lifecycles, split resource ownership at composition and expose a small operation-specific interface to the consumer. Before adding a generic dependency client, show two real operations sharing the same time/error policy, not just the same transport.

## Verification

Use a local fake/HTTP test server when proving path, method, approved headers/body, cancellation, bounded parsing, retries or request count. The [one-attempt fixture](../examples/catalog/internal/delivery/attempt_test.go) tests classified responses and single-call behavior at the adapter seam. It does not simulate a concrete provider transport. Include a successful acknowledgement with a pending result, a proven terminal failure, and an ambiguous outcome when relevant. Use the actual adapter from the consumer path if changing feature behavior. A fake establishes your response handling; only authorized provider or documented evidence can establish the external semantics.

**Counterexample:** a simulated 200 causes a test to pass even though the body says rejected. Check what the real caller receives and what durable state was written. If the provider's real body contract isn't known, label that gap instead of adjusting the fake to fit assumptions.
