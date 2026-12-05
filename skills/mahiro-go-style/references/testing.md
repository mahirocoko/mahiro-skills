# Testing and Evidence

Start from the contract that could break, not from the easiest mock or the biggest suite. Keep test shape idiomatic, focused and reproducible in the target toolchain. A test proves only the layer it exercises.

## Contents

- [Select the seam](#select-the-seam)
- [Write small useful Go tests](#write-small-useful-go-tests)
- [Fixture ownership and isolation](#fixture-ownership-and-isolation)
- [Concurrency, time and cross-process checks](#concurrency-time-and-cross-process-checks)
- [Commands and coverage boundaries](#commands-and-coverage-boundaries)

## Select the seam

| Claim | Smallest useful check | Doesn't establish |
| --- | --- | --- |
| Parsing and pure business rule | Table-driven test over boundary inputs, stable classification | Route registration or stored invariants |
| Handler behavior | Mounted `httptest` through real local router and applicable middleware | Production proxy, cookies, identity-provider behavior |
| Database increment or constraint | Disposable real engine, representative schema and competing operations | All production data or release order |
| Adapter output or retry classification | Controlled local provider/HTTP double | Provider's actual contract unless separately verified |
| Worker re-delivery or recovery | Real local queue/store where materially changed; controlled provider and attempt/state checks | All mixed rollout or provider delivery semantics |
| Shutdown or readiness | Actual process/entrypoint, isolated listener/dependencies, bounded start and stop | Host/proxy/production behavior unless included |
| Release gate | Triggered workflow and configured required checks, test evidence | “Every test ran” if skips/platform gates exist |

Start tests at the acted-on boundary. For a pure operation it is wasteful to boot a database. For a SQL invariant, a mock asserting that a string was passed is not a check of that invariant. A passing syntax/lint check is useful evidence but not a behavior test.

## Write small useful Go tests

- Name tests for behavior and the visible contract, not the function's mechanics only. Subtests are useful when cases share setup and failure assertions; separate tests when fixtures or stories differ materially.
- Assert outcomes a caller or owner can observe. For denied writes, check durable absence or the fake store call count at the appropriate layer. For valid empty lists, assert array shape if the client relies on it. For errors, prefer stable category checks; literal message strings are appropriate when they are actual API contract.
- Use `t.Helper()` for fixtures/assertions, `t.Cleanup()` for acquired resources and targeted diagnostics. Avoid hiding a real side effect in a helper name. Be cautious with subtests sharing an env var, mutable global, session, schema or port.
- Prefer small fakes shaped by the consumer. Use mocks for interaction meaning (e.g., exactly one attempt under an agreed contract), not to freeze every incidental private call after a refactor.
- Mark malformed or unknown paths worth testing when the change affects them. Do not inflate every refactor into a whole matrix if one boundary test catches the regression.

The [catalog fixture tests](../examples/catalog/internal/catalog/http_test.go) show mounted method, JSON handling, stable responses and duplicate behavior. A separate [feature test](../examples/catalog/internal/catalog/item_test.go) covers competing writers in the process-local fixture. Neither is a PostgreSQL concurrency test.

## Fixture ownership and isolation

Read `TestMain`, package initialization, build tags, skipping and fixture scripts before running tests. A package can contact a database or provider even if the test name looks unit-only. Verify resolved inputs without exposing values. Force disposable fixture configuration where possible; never allow ambient application connection settings to choose a database for destructive tests.

Use a unique database/schema/transaction as compatible with the actual driver and feature, local provider doubles, dummy identities and writable temp roots. Start expensive DB resources only when tests need them; cleanup on failure. Transaction rollback doesn't isolate call sites that use a different DB handle. Assign one owner to teardown and verify no child process/cache pollutes future runs.

For test seams that reuse existing seeded data, name the known prerequisites and ensure the setup can fail loudly instead of auto-skipping an essential check. An assertion using roles that bypass denial rules is not proof of caller authorization.

## Concurrency, time and cross-process checks

Coordinate competing operations with a barrier or explicit event rather than arbitrary sleeps. Give every wait a bounded exit path; ensure workers report errors rather than deadlocking the test. Prefer a parent timeout or context for goroutine/subprocess lifetime and cancel correctly.

Pass time as a value/clock where the rule needs it; choose fixed time just before, at and after a meaningful boundary. Don’t make the entire codebase depend on a test clock when only one scheduling rule needs control.

Use `go test -race` for relevant memory concurrency when supported by the pinned toolchain/platform. It detects races only along executed paths; does not prove isolation level, cross-process dedupe, distributed leases or semantics. Verify those within their real fixture or report what remains untested. A repeated full suite with no failed assertions is not stronger than a focused test that provokes the relevant contention.

### Worked tests: same request, three proofs

| Test | Set up and assert | Remaining gap |
| --- | --- | --- |
| Domain | Preload an item, submit same SKU twice and inspect result category and original title | Mount, transport and shared database absent |
| Mounted HTTP | Use the real mount behind its middleware; POST twice, GET and compare stable response plus stored prior title | Concurrent SQL writers and real proxy absent |
| Real database | Seed schema, perform independent competing writes, verify exactly one insert and record uniqueness; run rollback case when atomic scope changed | Production workload, release ordering and client handling not proved |

Only use all three when all three boundaries matter. For a pure refactor, one existing boundary check and a readable diff may already catch the change. When adding material tests that require services, keep a local run command plus an honest CI activation check; defaulting a fixture to skip in CI is not equivalent to a reliable gate.

### Read flakes and timeouts as evidence

Use a deterministic condition (bound port, queue receipt, row visible) instead of waiting a fixed delay. Inspect whether a timeout comes from test orchestration, OS scheduling, resource conflict or real behavior before widening it. Repeating with `-count=1` avoids cached test evidence but does not remove interference from a shared fixture. Report when you had to constrain the environment or when an optional platform/toolchain path remains untested.

## Commands and coverage boundaries

Inspect the repo's command and module owners first. For an undecided setup, these are examples, not mandatory defaults:

~~~sh
gofmt -d internal/catalog/item.go
go test ./internal/catalog -run '^TestCreateRejectsDuplicate$' -count=1
go test ./internal/catalog -race
go vet ./internal/catalog
~~~

Confirm the named test exists and ran; `go test -run` can succeed without a selected case. Check skips, platform tags, env gates, race/tooling availability, current workspace and dependency requirements. Style/compile check, focused test, full suite, build, staging flow and production evidence are separate statuses.

In CI, inspect commands and triggers, not just declarations. A project may contain many tests while a release workflow only builds/deploys. If the user asked for a new test, add the relevant repo-owned suite/single-check docs only as applicable. If dependencies, access or safety prevent the intended check, report the exact missing fixture rather than silently converting source confidence into runtime success.
