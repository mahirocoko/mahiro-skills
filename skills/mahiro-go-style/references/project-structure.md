# Project and Package Structure

Organize Go around ownership, not a directory diagram. An executable owns composition and lifetime. A feature owns a result and its invariants. Transport, persistence and provider code communicate with boundaries the feature actually uses.

## Contents

- [Inspect before choosing a tree](#inspect-before-choosing-a-tree)
- [Start at a vertical slice](#start-at-a-vertical-slice)
- [Extraction thresholds](#extraction-thresholds)
- [Dependency direction and cyclic pressure](#dependency-direction-and-cyclic-pressure)
- [Several binaries or modules](#several-binaries-or-modules)
- [Move work without resetting behavior](#move-work-without-resetting-behavior)

## Inspect before choosing a tree

Trace the executable that runs and the registration the consumer reaches. Identify the Go module/workspace, enabled build tags, generated code owners and command/image inputs. A folder named `service` might contain client code, a domain workflow, or only transport forwarding; name the observed responsibility rather than inferring it from the name.

| Owner | Usually owns | Should not silently own |
| --- | --- | --- |
| Composition | Config, concrete dependencies, bindings, resource lifetimes | Domain policy or an ad hoc migration during HTTP handling |
| Transport / command adapter | Parse, embed caller identity, map outcome | An independent implementation of the same transition as a worker |
| Feature / workflow | Business transition, transaction boundary and durable outcome | Environment lookup, HTTP response shape, hidden process lifecycle |
| SQL adapter / query | Stored representation, query, affected rows, scope | Caller success meaning after commit plus unrelated external work |
| External adapter | Provider's request, response, transport errors | Feature's user-facing error or retry business policy |
| Shared package | Stable cross-owner capability with more than one real caller | Local DTOs, speculative convenience or all product dependencies |

These are responsibilities, not minimum required package names.

## Start at a vertical slice

~~~text
go.mod
cmd/catalogd/main.go
internal/catalog/
  item.go
  http.go
  item_test.go
  http_test.go
~~~

This is one reasonable baseline if the module has a binary and a private feature. A single-package tool with no reusable domain can stay smaller; an existing single root executable does not need a move into `cmd/` just for styling. `internal/` limits imports relative to its enclosing tree; use it to express actual private usage, not as a domain label. A folder called `pkg/` does not establish a public compatibility promise by itself.

For a straightforward read, the handler can call a concrete feature-local query or a function. For a write with several invariants, the workflow should visibly own the transaction. Extract a store only if query complexity, multiple consumers or a different lifecycle makes it easier to reason about. A package can own both local HTTP and a state transition while the feature is small.

## Extraction thresholds

| Pressure observed | Smallest useful move | Do not move yet |
| --- | --- | --- |
| Both HTTP and a worker must approve a record | Give the feature one `Approve` operation; keep adapter-specific types local | Unrelated list routes and client response DTOs |
| The same provider HTTP details spread to several use cases | One focused adapter with typed input/output and bounded lifecycle | Broad SDK wrappers and other providers |
| Read logic is long but used once | Name the local predicate/query step or split within the package | A package solely to reduce file length |
| Cross-feature invariant requires a transaction | Put the orchestrating operation at the actual owner; pass transaction-bound capabilities | Duplicate per-feature commits with eventual backfills hidden from the caller |
| Shared package imports both feature and adapters and creates a cycle | Move the interface to the consumer or keep conversion at composition | A catch-all common package holding every model |
| A release needs a separate process to scale or isolate work | A distinct entrypoint and explicit health, queue and deployment ownership | Unrelated processes and a new Go module per binary |

Evidence precedes extraction. One caller with an existing coherent local path is not “technical debt” by definition. Multiple callers with the same SQL text but different policy may still warrant separate queries.

## Dependency direction and cyclic pressure

A typical direction is composition → feature/adapter, with the feature depending only on the capability it needs. Where dependency inversion earns its use, put a small interface near the consumer. Composition connects the implementation; avoid a hidden default service locator.

If an import cycle appears, inspect who owns the type or operation. An HTTP handler exporting its response type to the workflow is usually backward: convert at the edge. A worker should not call a handler to reuse policy. A shared contract may need both producers and consumers, but first check whether the common part is actually a business type, a wire artifact, or only two equal-looking structs.

Passing a repository test double does not justify an interface unless the seam makes a real decision or test clearer. Recover the dependencies actually accessed by one function and keep them small.

## Several binaries or modules

| Shape | Appropriate signal | Evidence required |
| --- | --- | --- |
| One executable | One lifecycle, known resource budget, simple deploy | One runnable slice and cleanup path |
| API plus worker in one module | Sustained independent queue flow, scale/security/lifecycle differs | Enqueue/consume contract, ownership of restarts, backpressure and durable status |
| More role-specific binaries in one module | Inputs, process identities or deploy cadence truly differ | Each boot path, health signals, compatible shared data |
| Separate modules | Independent dependency/versioning lifecycle is needed | Build/CI/workspace resolution and upgrade ownership for each module |

Do not use a workspace to conceal circular release compatibility. Verify the artifact in the same module and flags downstream consumers use. Distinguish package boundaries, process boundaries, and deployment failure domains; one does not prove the others.

### Worked move: local SQL to an owned workflow

1. **Existing read-only lookup:** mounted route parses the ID, runs one scoped query, maps not found. Leave it feature-local. No second subsystem consumes that projection.
2. **A second caller appears:** a periodic worker now publishes the same pending record as the operator route. First identify the exact common invariant (state, scope, selection and atomic intent), not the similarity of their signatures.
3. **Place the shared operation:** move just the publish transition into the domain owner. It can accept a transaction/store capability local to that package; both adapters supply typed data. Keep the operator's role check and the worker's authority/claim outside adapter-neutral code unless the feature itself owns that invariant.
4. **Preserve the reads/writes:** the read projection can stay HTTP-specific. The shared mutation must still use one transaction and stable conflict classification. Add a test that both calls reach the same invariant and stale/denied paths stay unchanged.
5. **Only then split process if needed:** a worker can initially share the module while running under a separate entrypoint if isolation or independent scaling is required. This does not require a new module, API protocol or duplicating schema ownership.

### How to recognize a false abstraction

| Smell in the proposed move | Why it matters |
| --- | --- |
| Every handler gets the same three files wrapping the same call | The invariant is further away but no ownership or testing advantage exists |
| Moving a request struct avoids an import cycle by making the domain import transport | The feature now depends on one caller's representation |
| One shared service accepts entire database and HTTP context for every operation | A reader cannot tell which dependency or transaction the operation actually uses |
| Separate modules require lockstep releases and share generator internals | Moves versioning problems to every contributor without independent lifecycles |

## Move work without resetting behavior

Trace the original caller and record status, error meaning, transaction scope, external ordering and configuration. Move one boundary at a time. A shape refactor should not change the handling of empty results, missing rows, retries, or public names by accident. Add a mounted or persisted regression where changing package boundaries could break behavior.

**Counterexample:** replacing two similar handlers with generic CRUD removes one feature's explicit denial before its write. The shared code compiles, but the result is not a refactor. Keep that policy in the actual owner and compare denial without side effects.

See the [project guide](../PROJECT-GUIDE.md) for a runnable first slice and criteria for growing it.
