# Building a Go Project in Mahiro Style

This guide is a walkthrough, not a scaffold or a required stack. Build one observable feature first. Grow storage, authorization, or a separate process only when a concrete requirement exceeds the guarantee you already have.

The [catalog example](examples/catalog/go.mod) is a small Go 1.22+ standard-library module. It creates catalog items and reads them back through mounted HTTP. It is local-only and deliberately stores data in memory. The PostgreSQL examples are separate SQL exercises; the Go server does **not** run or connect to them. The worker stage includes a runnable one-attempt exercise against an in-process double, not a queue, dispatcher, or bundled daemon.

## Contents

- [1. Define the slice and the check](#1-define-the-slice-and-the-check)
- [2. Recover the target reality](#2-recover-the-target-reality)
- [3. Choose the initial tree](#3-choose-the-initial-tree)
- [4. Write the feature and name its state](#4-write-the-feature-and-name-its-state)
- [5. Mount and check the API](#5-mount-and-check-the-api)
- [6. Compose the server and observe it](#6-compose-the-server-and-observe-it)
- [7. Run and verify the small project](#7-run-and-verify-the-small-project)
- [8. Add a durable store when required](#8-add-a-durable-store-when-required)
- [9. Evolve the schema with a real upgrade path](#9-evolve-the-schema-with-a-real-upgrade-path)
- [10. Add a second caller and a worker](#10-add-a-second-caller-and-a-worker)
- [11. Review the final architecture](#11-review-the-final-architecture)

## 1. Define the slice and the check

The example user submits a SKU and a title, gets the created item, then reads it by SKU. The API must refuse a duplicate instead of silently replacing the original. This narrower promise is easier to check than “make a scalable backend.”

Before implementing in a different target, pick one user flow and fill in:

| Question | Catalog choice | Not implied |
| --- | --- | --- |
| What is success? | Item created, normalized title visible on GET | Survival across restart |
| What can retry do? | An already-used SKU yields conflict without replacing the item | Idempotent replay of a previous HTTP response |
| Where is truth? | One catalog instance's synchronized in-memory map | Shared state between instances |
| What does the caller send? | JSON SKU/title on POST; SKU path on GET | Authenticated tenant ownership |
| How do we know? | Mounted create/read, conflicts, invalid input without write, and local server start/stop | Live proxy, SQL integration, distribution, or real provider behavior |

The local catalog has no user identities. Do not expose it as a production API. If the actual product needs roles or immutable access records, those are now part of the first slice. Do not cut them out simply to preserve the example's size.

## 2. Recover the target reality

In an existing repo, find its conventions by walking one known endpoint or command. Read local guidance, actual mount and composition, module version, service/test scripts, schema runner and caller contract. Compare only an active peer with the same concern. If it already has a router, query system and health pattern, fit the next change there rather than introducing a parallel adapter.

For a new repo, the example's simple choices are **Preferred Direction** only: one module, one binary, private feature and one runnable flow. A queue, migration runner, ORM, front proxy and package registry are **Not Established Yet** unless already in the brief. Triggers for later adoption are explicit: data must survive restart, a role restricts rows, or work needs a delayed effect and retries. See [precedence](references/precedence.md).

## 3. Choose the initial tree

~~~text
examples/catalog/
  go.mod
  cmd/catalogd/
    main.go                  config, listen, compose, stop
    main_test.go             config and local listener behavior
  internal/catalog/
    item.go                  item contract and in-process owner
    http.go                  mounted request/response
    item_test.go             invariants and process-local contention
    http_test.go             mounted client-visible behavior
    rpc.go                   alternate lookup contract, test-mounted only
    rpc_test.go              RPC HTTP/envelope and permission assertions
  internal/delivery/
    attempt.go               one classified effect attempt, no queue
    attempt_test.go          provider double with bounded call count
  db/
    001_schema.sql           separate PostgreSQL example
    002_add_description.sql  separate additive upgrade example
    outbox-example.sql       optional separate handoff exercise
~~~

The tree exists because a binary wires a private feature; it is not a minimum folder count. Notice what is missing: shared DTOs, utility folders, framework wrappers, a base repository and a dependency container. The transport and data happen to sit next to the feature because there is one local consumer. The [structure lens](references/project-structure.md) explains when the tradeoff changes.

## 4. Write the feature and name its state

Open [item.go](examples/catalog/internal/catalog/item.go). The feature owns SKU and title validation, normalization and uniqueness. The HTTP DTO is separate so the endpoint can decide which fields are writable. The caller sees stable errors that distinguish invalid input, absent item and duplicate. The map is private; the feature returns values rather than sharing mutable internal state.

A title is trimmed and limited to 80 Unicode code points in this example, not 80 bytes or grapheme clusters. The HTTP byte limit is a separate transport contract. The fixture chooses a simple ASCII SKU grammar whose value can appear in a relative Location path. Treat title policy or allowed SKU characters as real product decisions when adapting this guide.

Uniqueness check and insert share one lock. Moving the lock after the check would let two writers pass it. The lock is suitable for the *local process*; it says nothing about another replica. A request context is checked, but a client cancellation can still coincide with an already completed operation. Do not claim cancellation reverses a committed change.

[Feature tests](examples/catalog/internal/catalog/item_test.go) check a multibyte title boundary, two simultaneous create candidates, and an already canceled operation before mutation. See [Go code shape](references/go-code.md), [names](references/naming.md), and [errors and context](references/errors-and-context.md).

## 5. Mount and check the API

Open [http.go](examples/catalog/internal/catalog/http.go). The mount declares actual method patterns. The decoder checks media type, byte limit, one JSON object and unknown fields; these are example choices for a new contract. Do not retrofit strict decoding into an API accepting extensions without a compatibility decision. This is not a rejection policy for every possible duplicate JSON key or Unicode edge; define those when the target requires them.

| Request | Expected fixture behavior |
| --- | --- |
| `POST /items` with new SKU and valid title | 201 JSON item and relative `Location` for the read |
| Same SKU again | 409 `ITEM_EXISTS`; original unchanged |
| Invalid shape / size / media type | 400 / 413 / 415 with stable code; no item |
| `GET /items/{sku}` | 200 JSON item or 404 `ITEM_NOT_FOUND` |
| Wrong method on a known pattern | ServeMux 405; the router's response is not the custom feature envelope |

The transport writes at most one response; it classifies domain errors without returning internal details. `GET` and `POST` call feature methods and pass the incoming context. [Mounted tests](examples/catalog/internal/catalog/http_test.go) exercise this exact route registration, include the Location and JSON shape, and check no stored item for invalid requests.

For a production feature with identities, introduce the established principal at the mounted boundary and enforce scope at the operation/query, not by copying a tenant ID from this request payload. Add a denied fixture that checks no write and, where applicable, no enqueue. See [HTTP contracts](references/http-contracts.md) and [access ownership](references/access-and-state.md).

### Run the same read as JSON RPC

The REST fixture teaches a resource-style baseline. For an API that uses named actions, the alternate Go mount calls the same `Catalog.Get` with `POST /catalog.get` and a JSON SKU. Nothing in item validation or storage needs to become “RPC code.” The Go adapter owns the permission wrapper, decoding and response mapping; the feature still owns the lookup.

Compare missing items: the REST route returns HTTP 404, while this RPC route returns HTTP 200 and `ok:false`. In another codebase, preserve whichever contract its consumers use rather than switching to whichever sample looks familiar. If adding a new action, trace the active mount, response helper and failure paths before writing it.

The [RPC walkthrough and test command](references/http-contracts.md#worked-rpc-lookup) explain the exact envelope and transport failures. This variant is mounted by Go tests only; the demo binary below continues to serve the REST routes. No frontend or production middleware is part of this exercise.

## 6. Compose the server and observe it

Open [main.go](examples/catalog/cmd/catalogd/main.go). It reads a single local port, validates before listening, binds only to `127.0.0.1` and wires the concrete feature. The server owns request/idle budgets; signal cancellation starts a bounded shutdown, with force-close as a fallback. A local log notes listener binding, not fictitious distributed readiness. Write failures after a response starts do not attempt a second envelope.

The [server test](examples/catalog/cmd/catalogd/main_test.go) uses an OS-assigned loopback port, sends a real HTTP request and stops via context. It does not test an OS release signal, production health check, asset packaging, or whether an external environment can route to it.

If the real service depends on a database schema or consumer registry, define readiness against those prerequisites. Add observability only for questions operators need answered: pending delay, classification of attempts, downstream health or recovery. See [runtime and configuration](references/runtime-and-config.md) and [operations](references/observability-and-operations.md).

## 7. Run and verify the small project

From `examples/catalog/` inside this skill, with an available Go 1.22+ toolchain:

~~~sh
gofmt -l cmd internal
go test ./... -count=1
go vet ./...
go test -race ./... -count=1
~~~

Run the race check only on a supported platform/toolchain. A successful run does not establish cross-process uniqueness. The example has no dependency download step; do not install tools or start a daemon automatically on skill activation.

For a deliberate local interaction, in an owned terminal run `CATALOG_PORT=18080 go run ./cmd/catalogd` on a port you confirmed is free. Send a create, read and duplicate. Stop the command when finished; restarting clears the data.

~~~sh
curl -i -X POST http://127.0.0.1:18080/items \
  -H 'Content-Type: application/json' \
  --data '{"sku":"pen","title":"Blue Pen"}'
curl -i http://127.0.0.1:18080/items/pen
~~~

The tests use a mounted recorder or owned loopback listener, so manual curl is optional. If adapted in an existing repo, use the equivalent repo-owned commands and prove the actual caller. Read [testing and evidence](references/testing.md) before using ambient settings or counting selected tests.

## 8. Add a durable store when required

**Adoption trigger:** records must survive restart or be shared across replicas. Keep the artifact, route, normalization and public conflict contract. Replace the local storage boundary with the target's actual driver/query implementation. Do not build a universal repository layer first.

[Baseline SQL](examples/catalog/db/001_schema.sql) illustrates where uniqueness belongs after moving to PostgreSQL: a primary key rejects duplicate SKU regardless of which process wrote it. The feature owns normalization and classification. The database guards stored length/SKU shape and uniqueness, not every business-level normalization rule. Map that expected constraint to the stable conflict category; other database errors are not duplicate success.

A single INSERT can be a complete atomic operation. If stock, audit and an item must now commit together, introduce a transaction at the workflow before introducing reusable layers. Use the same transaction-bound capability for all dependent SQL and verify commit failure. Add driver-specific code only in the target's established stack.

| Check after this change | Why the prior fixture is insufficient |
| --- | --- |
| Create then restart then read | The original RAM lifetime explicitly lost data |
| Competing inserts via distinct DB connections | Local mutex never guards another process |
| Unexpected DB error vs expected duplicate | Process-local sentinels don't exercise driver classification |
| Scope query against two authorized identities if tenancy exists | The demo had no principal or tenant state |
| Audit/outbox row rolled back with failed main write | In-memory tests don't prove SQL atomicity |

No Go PostgreSQL adapter is bundled; the steps above describe the work to implement and prove, not hidden support already present. See [persistence](references/persistence.md).

## 9. Evolve the schema with a real upgrade path

[Additive migration](examples/catalog/db/002_add_description.sql) adds a nullable field. Existing items remain and their description is absent; older writers with explicit projections can still write the original fields. It does not backfill, require a description or prove that every old binary using a wildcard projection remains compatible.

To inspect on a **disposable** PostgreSQL database only, apply 001, insert a representative item, apply 002, then read the old row and insert with an old-shaped statement. Separately, apply both SQL files to an empty database. Use the target's migration tool, version and configured disposable DB rather than adding a second runner. Do not point this exercise at an existing application database or use ambient connection settings to select a target.

If the feature later requires description, name its source, verify a bounded resumable backfill, drain old writers and introduce the constraint in a separate version. If there's no retained data by design, remove import work from scope, not schema verification. See [migrations and rollout](references/migrations.md).

## 10. Add a second caller and a worker

**Adoption trigger:** publication can be requested by an operator or a scheduler, and notification must survive the request. Do not call HTTP from a local worker just to reuse routing; share an owned publish transition and keep the two entrypoints' authorization and response contracts separate.

Consider this design progression:

| Boundary | Actions and decisions |
| --- | --- |
| Accept publication | Recheck allowed state and record the initiator where the actual feature requires it |
| State and intent | In one SQL unit, publish and append durable delivery intent; no committed publication from that action without its intent |
| Receipt | Tell callers “published, delivery pending” after commit; intent ID does not mean sent |
| Claim | Executor needs a real claim, deadline and retry identity; stale work must be rechecked |
| Provider | Use an explicit attempt budget and resolve unknown outcomes before replay where possible |
| Recover | Expose stale/pending/terminal outcomes and a defined reconcile owner |
| Mixed deployments | Preserve old payload support or coordinate rollout and drain; observe the actual worker's readiness |

[Outbox SQL example](examples/catalog/db/outbox-example.sql) demonstrates the state/intent step only. Run separately in a disposable PostgreSQL database. Seed a draft, call the function and check the returned intent joins a now-published record. A repeated publish from non-draft returns no intent and does not append another. In a rollback check, call from a transaction and roll back; no intent or published state should survive. A production implementation still defines how to return the previous receipt, classify concurrent writes, and dispatch/mark/reconcile. There is no bundled worker, concrete provider client, poll endpoint, or guarantee of exactly-once delivery.

### Walk one worker attempt in isolation

The [attempt example](examples/catalog/internal/delivery/attempt.go) starts *after* a worker owns a claim. It takes a stable operation key and a one-call provider seam. It does not save state, select attempts from a queue or own a retry loop. The actual worker would consume a disposition as follows:

| Disposition | What it means here | What the owning worker would do |
| --- | --- | --- |
| `no_attempt` | A local precondition or prior cancellation prevented the call | Release or re-evaluate the claim according to its contract |
| `retry` | The adapter proved no request with a possible effect reached the provider | Arrange a bounded retry under the same operation identity |
| `provider_pending` | Provider accepted work and supplied a reference | Persist the reference and observe it, rather than issuing a second write |
| `delivered` / `rejected` | The adapter had a classified terminal observation | Persist the documented terminal result and safe correlation |
| `unknown` | Timeout or unusable result leaves effect status unknown | Persist uncertainty and reconcile; do not blindly retry |

[Attempt tests](examples/catalog/internal/delivery/attempt_test.go) check that ambiguous results do not cause an immediate duplicate call, context and key reach the adapter, and a cancellation before execution makes no call. A fake can prove these mapping decisions. It cannot prove what an actual SDK's timeout means, that a crashed process retains the claim, or that state writes after the attempt succeeded. A production completion path must use the real queue/state compatibility and recovery contract.

A single real transaction can prove this local handoff. It cannot make an SMTP or remote API effect atomic. If a worker updates state after the provider responds and the DB commit fails, the system may need provider lookup, verified idempotency or reconciliation. Design this before assigning the word “completed.” See [jobs and scheduling](references/jobs-and-integrations.md) and [provider integrations](references/provider-integrations.md).

## 11. Review the final architecture

Close one of these statements, not “the backend is done”:

- **Fixture:** the local command compiles and the tests prove mounted create/read, duplicate protection and local lifecycle; nothing claims a network-exposed project or durable storage.
- **Target slice:** name the concrete route or caller, changed invariant, actual storage/job state and strongest runtime proof. Say whether provider, rolling deploy or production behavior was outside scope.
- **Proposal:** name what the target already owns, what option is preferred, which layer has not been introduced and the observable event that warrants it. Do not imply dependencies or architecture were adopted.

Before accepting a broader existing-repo refactor, recheck the original caller and do not treat renamed folders as improved behavior. Review compatibility at the boundary that could break: mounted response, persisted state, queue receipt or deploy artifact. See [review and verification](references/review-and-verification.md).

**Result:** a small runnable path with obvious ownership is a valid final shape. Extra abstraction earns its place only when another caller, invariant or lifecycle needs it.
