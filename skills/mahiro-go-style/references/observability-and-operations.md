# Observability and Operations

Use this lens when a maintainer must tell what happened, whether work is stuck, or whether a release artifact behaves as intended. Do not add logs and dashboards just to make an opaque design look instrumented; make the operation's state and owners observable first.

## Contents

- [Use the signal that answers the question](#use-the-signal-that-answers-the-question)
- [Correlation without leakage](#correlation-without-leakage)
- [Prove artifact, route and workflow separately](#prove-artifact-route-and-workflow-separately)
- [Detect the important failure windows](#detect-the-important-failure-windows)
- [Release evidence and handoff](#release-evidence-and-handoff)

## Use the signal that answers the question

| Signal | Useful question | Not a replacement for |
| --- | --- | --- |
| Structured log | What operation failed, where and with which bounded correlation? | Durable audit, business state or population-wide metrics |
| Metric | How often/how long, in which bounded class, over which interval? | Per-record investigation or exact tenant history |
| Trace | Which interval, process and dependency took time? | Complete request inventory or a guarantee all errors were sampled |
| Durable state / audit | What record or operation changed, by whose authority, under which policy? | Live service health and instantaneous rates |
| Health/canary | Can this artifact perform the named behavior now? | Every route, compatibility case, provider guarantee or rollback path |

Use the repo's existing logging and instrumentation APIs. Align emitted outcomes to the domain state: accepted, queued, attempted, retried, completed, failed, unknown. If there is no durable way to observe whether a job happened, add clear state/reconciliation ownership before assuming another log event resolves that gap.

## Correlation without leakage

- Put enough safe fields on the boundary event: operation, result category, request/job ID if allowed, process owner, duration with units, and optional attempt count/provider reference. Use established trace propagation across process and worker edges; document when an old job has no trace.
- Keep private diagnostics separate from response messages. Redact secrets, tokens, user content, full DSNs and arbitrary provider bodies. Do not correlate by dumping complete requests. Review actual output not just the logging method signature.
- Use bounded metric labels: route template and known outcome class rather than raw paths, user IDs, unbounded error strings or payload content. Use the project's units and histogram semantics rather than comparing incompatible latency signals.
- Decide logging ownership on expected versus unexpected results. A successful retry may still need an attempt metric; every failed internal attempt does not become an incident-level log.
- A privileged audit trail needs actor, intent and durable result under its own persistence, permission and retention rules. Telemetry can be sampled, rotated or unavailable. Do not silently swap the two.

## Prove artifact, route and workflow separately

| Layer | Useful proof | Common false equivalence |
| --- | --- | --- |
| Source | Exact mount/entrypoint, flags, schema owner and dependencies | Same code definitely shipped |
| Build | The invoked build/image artifact includes generated docs, assets and command version needed | Passing compile proves deployment or config |
| Release flow | Actual triggers, path filters, checked jobs/dependencies, image/revision and rollout order | CI test files gate releases |
| Process | Listen, ready, drain actual artifact with intended config | Healthy PID means ready for all work |
| Consumer | Representative flow reaches route/worker, durable outcome and safe fallback | Correct status code establishes end-to-end persistence |
| Recovery | Revert or forward-compatible fix supported by schema/queue/provider state | Old tag being available means rollback safe |

For a release review, trace each affected binary or image independently. A root context can include a file the staging workflow path filters omit. A generated spec built in the image may differ from dev-watch outputs. Different services may be released independently, yet share migration and queue compatibility assumptions.

## Detect the important failure windows

- **Queue:** monitor age of eligible pending work, abandoned claims, attempt/terminal classifications and worker readiness, not only insert count. Select thresholds based on the stated product and scheduling contract.
- **Provider:** separate request acknowledgement from effect reconciliation. Track unknowns/outliers and verify old retry keys can still be resolved. If an external check is authorized, state what real provider semantics it exercises.
- **Database:** observe connections, long/failed migrations and blocked writes where they affect the change. Correlate causes without logging literal sensitive SQL arguments.
- **Model/UI:** if a Go API writes status consumed by a frontend, verify the caller interprets pending versus terminal correctly. A source-only reviewer should report the intended mapping, not present rendered behavior as observed.

### Choose one signal from a broken workflow

An asynchronous publish receipt is visible, but users stop getting notifications. Compare these interpretations before changing metrics:

| Observation | What to inspect next |
| --- | --- |
| Intent rows exist; no jobs visible | Enqueue/outbox handoff and oldest pending age |
| Jobs accepted; no attempt state | Consumer identity, readiness, registered kind, queue filter and claims |
| Attempts spike without terminal receipts | Retry categories, budget, timeout and provider response interpretation |
| Provider acknowledgement present; local state stuck | Result persistence, commit uncertainty, idempotency or reconciliation |
| Completion state correct; caller shows pending | Actual consumer status mapping and refresh/render behavior |

Record revision and correlation at real ownership boundaries; avoid adding an unbounded identifier label to a metric just to join one incident. A realistic local or staging probe should be scoped to an authorized known fixture. If it cannot see the provider layer, say so.

### Scoped rollout checklist

1. Identify which packages, resources or migrations changed and the workflows affected by those paths.
2. Verify the actual built artifact and revision, including generated or embedded inputs relevant to the change.
3. Confirm compatibility and migration order across old/new processes.
4. Exercise one intended consumer flow and durable outcome when authorized. Monitor the signal that would invalidate that decision.
5. Identify rollback/forward repair limits and the operator who owns the next action.

## Release evidence and handoff

Name the exact artifact/revision, slice executed, configuration class (not values), resulting observable outcome and limits. If investigating a staging failure, distinguish cause from symptom and what was inferred by source inspection. Add instrumentation or a local probe only within the authorized scope; the skill does not grant deployment or production access.

**Counterexample:** a worker image builds, and CI lists success. The queue's application schema is not yet compatible and a path filter did not run the necessary migration-owner workflow. Verify ordering, artifact input and the actual consumer readiness before claiming the rollout is ready. If only source paths were checked, say so.
