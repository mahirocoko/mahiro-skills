# Runtime and Configuration

The process is where configuration becomes real resources. A concise `main` can still make it obvious what starts, when the process is ready, and how work stops. Use this lens for entrypoints, environment, HTTP budgets, connection pools, shutdown and goroutine lifetime.

## Contents

- [Configuration sources and defaults](#configuration-sources-and-defaults)
- [Composition and startup](#composition-and-startup)
- [Ready, live and degraded](#ready-live-and-degraded)
- [Concurrency and bounded work](#concurrency-and-bounded-work)
- [Shutdown and rollout overlap](#shutdown-and-rollout-overlap)
- [Test startup and cleanup](#test-startup-and-cleanup)

## Configuration sources and defaults

1. Inventory the real inputs: environment, flags, config files, injected secret references and default values. Read the actual precedence and units from the pinned loader/call sites. A sample file is not precedence proof.
2. Decode at process composition into one typed config or existing config sections. Validate required settings, ranges, source conflicts and mutually dependent values before starting the process.
3. Pass dependencies and selected inputs to the functions that need them, not the entire config or a global environment map. Do not make every feature read its own second version of the same value.
4. Document safe defaults, required names and failure behavior without real values. Do not emit the complete environment, DSN or config object on boot failure. Use the target's existing secret authority and explicit test configuration.

| Situation | Judgment |
| --- | --- |
| Service never uses mail at startup | Do not require mail settings globally merely because another binary does |
| Numeric app limit has several representations | Parse once into a typed value with units and deny ambiguous range |
| Port/address change in a deploy | Trace health probe, listener bind, service routing and exposed ports together |
| Optional dependency | Name the allowed degraded behavior; a missing required capability isn't optional because startup returned nil |
| Tool or loader introduced | Confirm supported version and repo ownership; no install or replatform implied |

## Composition and startup

Construct concrete dependencies in dependency order. Identify connection pool, transport clients, clocks and the route/worker registry. If creating a pool/client does not prove connectivity, check readiness according to the actual driver and service contract. Start consumers only after required prerequisites are ready. Unwind resources if a later initialization step fails.

Start only the named runtime. An API with an insert-only producer is not a worker, a scheduler is not automatically a queue consumer, and a dev-watch config launching one binary does not launch the fleet. Check image entrypoint/build tags, working directory and required static assets in the actual artifact when they matter.

The [catalog command](../examples/catalog/cmd/catalogd/main.go) is deliberately small: validated loopback-only port, route wiring, server timeouts and bounded shutdown. It does not use a DI container, signal the rest of a fleet, or claim to manage a database.

## Ready, live and degraded

- **Liveness:** is the process alive enough for its declared health operation? Include expensive dependencies only if an intended restart is the correct response to their failure.
- **Readiness:** can this instance accept the work routed to it? A required database/schema, initialized worker registry or disabled drain state can change this answer.
- **Dependency health:** useful diagnosis but not automatically an HTTP readiness gate. Select critical dependencies and bound the check. Avoid turning a provider outage into restart churn for unrelated features.
- **Degraded mode:** route or advertise only supported operations; do not return broad “healthy” when a required feature cannot function and consumers rely on the signal.

For a deferred consumer, verify ready means it can consume, not merely that the enqueue API answers. Health paths are not release proof by themselves.

## Concurrency and bounded work

- Name goroutine owner, stop signal, resource bounds and error propagation. Work should not outlive its owner accidentally. Prefer synchronous code until overlap provides a real benefit or boundary.
- Bound worker concurrency and queues where resources compete. A semaphore, pool or queue limit should correspond to measured or expected capacity, not an arbitrary CPU ratio. Account for several service processes sharing a DB pool budget.
- Assign ownership for channel close and cancellation. Do not conflate waiting for a goroutine with guaranteeing all external operations finished. Guard shared mutable maps/slices and returns that expose their backing storage.
- Avoid spawning unbounded goroutines per item or using a timeout that merely stops waiting while permanent background work accumulates. Inspect queue/buffer saturation and behavior during cancellation.
- Use server deadlines matched to actual routes and upstream proxy limits. Streaming/uploads have different budgets from small JSON requests. A fixed whole-response timeout can break legitimate streams; choose deliberately.

Enough synchronization for an in-process cache is not a cross-process lock. Database and provider concurrency require their own proof.

## Shutdown and rollout overlap

1. Stop admitting new work or mark the appropriate readiness state.
2. Cancel loops and hand off outstanding claims according to contract; drain active operations only within an explicit budget. In HTTP, distinguish stopping new requests from aborting in-flight requests.
3. Escalate to forced close if the process cannot satisfy its shutdown budget, when supported; report partial or unknown results rather than erasing them.
4. Release process-owned dependencies after dependent work is ended or relinquished. Avoid which-ever-process-owned cleanup racing an active attempt.

The request context is usually canceled while a process still needs a bounded final cleanup, and shutdown signal context is already canceled. Give such cleanup a separate deadline at composition. Do not detach ordinary feature work from its caller by default.

During a rollout, old and new versions may overlap while handling requests, jobs or migrations. Align termination grace with actual drain tests and recovery. See [migration ordering](migrations.md) and [job claims](jobs-and-integrations.md).

### Worked failure ordering

| Startup failure | What must happen |
| --- | --- |
| Config parse fails | Stop before listening, opening a pool or registering a consumer; name only safe input metadata |
| Pool is created but a required check fails | Tear the owned pool down and do not start accepting work |
| HTTP binds while an optional subsystem is degraded | Advertise only truthful readiness; record which routes are supported |
| Worker registration or queue startup fails after another resource opens | Cancel the started owner and wait or unwind within budget; do not leave a half-started process pretending ready |
| Shutdown grace expires with a provider result unknown | Close according to process contract and retain/observe durable recovery state |

### Handle concurrency at the actual owner

For a small synchronous path, prefer a normal function call over a goroutine plus channel just to avoid waiting. For a worker pool, the process owns a context, limits and wait/drain behavior. Protect state where it is mutated, not only at the API entry that happens to call it. If deployment multiplies four replicas, multiply pool and attempt budgets accordingly; an isolated process test will not prove those aggregate limits. Record expected resource saturation behavior before tuning capacity.

## Test startup and cleanup

Separate config parsing into a function that accepts input without changing shared OS state when that makes an isolated test clear. Test missing/invalid settings and a minimal valid config. For runtime, check the actual entrypoint using local disposable dependencies, an owned listener and a bounded shutdown signal. Include a bind/start/failure path if it changed, and inspect for leftover workers/resources. A clean build or live PID is not a readiness result.

**Counterexample:** a worker uses the right queue config but fails to register a job kind after a rollout. A server port and empty readiness probe still look good. Verify the shipped consumer registers and processes a representative versioned payload.
