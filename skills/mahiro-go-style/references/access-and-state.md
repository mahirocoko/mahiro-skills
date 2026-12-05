# Access and State Ownership

Use this lens when identities, roles, tenant data, persisted workflow state or multiple writers meet. Start by naming the authoritative state, who may change it and where that authority is enforced. This is defensive implementation and review guidance, not a penetration-test workflow.

## Contents

- [Trace identity to the data boundary](#trace-identity-to-the-data-boundary)
- [Separate state by lifetime](#separate-state-by-lifetime)
- [State transitions and time](#state-transitions-and-time)
- [Ownership across processes](#ownership-across-processes)
- [Representative checks](#representative-checks)

## Trace identity to the data boundary

A session, service identity, queue worker and admin action have different authorities. Recover the actual source of the principal, the association to account or tenant, the policy applied to the record, and the owner of the query or write. Do not assume a path parameter, body field or forwarded header is a principal. Treat existing middleware and identity providers as authorities only within their configured boundary.

| Question | Normal place to answer |
| --- | --- |
| Which credential or session establishes the current actor? | Trusted transport or service identity machinery |
| May this actor execute this operation on this object? | The existing policy and actual feature entrypoint |
| Which rows are visible or writable? | Query or transactional write scope; enforce the storage contract used by all callers |
| What does an accepted delegated action authorize later? | Explicit job/authority contract, not an implicit reuse of the original request context |
| What may the caller learn on failure? | Established visible error contract and non-disclosing response policy |

Apply the same scope to list, count, detail and mutation where they describe the same collection. Admin access is not an excuse to omit ownership reasoning; a cross-tenant operation should be an explicit capability, not an unscoped query quietly shared by a regular caller. Preserve the project's existing not-found/denied distinction, including deliberate non-disclosure.

### Two callers, one transition

Admin HTTP may verify a role and parse an actor; a worker consumes a durable request under its service identity. Both should reach the same relevant business invariant, but do not give the worker every administrator capability merely because they share a Go function. Decide whether authorization is recorded at acceptance, rechecked at execution, or both. Pay attention to revoked membership, stale queued entities and deleted records when relevant. Keep the audit actor and executor distinct when they differ.

## Separate state by lifetime

| State | Normal owner | Do not substitute |
| --- | --- | --- |
| Request data and identity | Request invocation | Mutable process-wide “current user” |
| Process config and clients | Executable composition | Repeated environment lookup in feature methods |
| Business record | Durable store with an explicit transition writer | Handler-local status or cross-instance in-memory map |
| Job execution | Queue and attempt/claim policy | Presence of a business object or log line |
| External effect | Provider observation plus local correlation/reconciliation state | Enqueue receipt or guessed remote state |
| Cache/read model | Derived projection with freshness and invalidation policy | Undocumented source of truth |
| Audit | Durable audit owner, retention and failure policy | Plain text logs or metrics |

Not every backend has a cache, shared session store, service registry or state-machine package. Add the representation when a real requirement needs its guarantee: several instances, retries across restarts, distinct readers, or independently verifiable receipt states. No process cache stays authoritative after restart by accidental convention.

## State transitions and time

Define allowed predecessor/successor states, who may invoke the transition, and whether duplicates are no-ops, conflicts, or retries returning an existing receipt. Prefer a guarded store write for competing writers, not a separate read followed by an unconditional update. If a transition needs several checks against the prior row or dependent rows, put them under the chosen transaction/lock/constraint. Use the same rule for worker and request paths when they claim the same transition.

For scheduling and expiry, name the clock used by discovery and by the guarded update. A fast server's local clock and database time can disagree; if the system requires one authoritative decision timestamp, use one policy and verify it. Pass a clock or a value when time is part of business logic and determinism matters, not as a required dependency for every package.

Do not conflate an instant with a local calendar rule. A timed job scheduled every day at local business opening needs time zone and daylight-saving behavior; a timeout duration is different. Test equal boundaries, DST ambiguity when relevant, and a stale candidate that changes between discovery and claim.

## Ownership across processes

If one process schedules a row and a different one acts, identify who owns insertion, lease/claim, attempt, state release, reconciliation and visibility. Check whether a second worker can observe a canceled request, stale claim or state written by an older deployment. Design so one actor can tell what really happened after a restart. Choose cache invalidation, a durable token or explicit versioning only for a demonstrated cross-boundary requirement.

**Applies:** the same document can be published manually and automatically. Consolidate the transition, but preserve who initiated it and each caller's authorization and response contract.

**Does not apply:** one instance stores a bounded, reconstructible lookup cache purely to reduce repeated reads. It does not need a shared durable state store unless another contract relies on its contents.

### Worked choice: publishing on behalf of an operator

1. The route obtains an authorized operator from the trusted session. Its request names a record; it does not supply the operator identity.
2. The operation uses scope at the record selection and transition boundary. Decide whether finding a record outside scope returns absence or explicit denial. The target's existing disclosure policy wins.
3. The publication record, audit actor and asynchronous intent use the same durable linkage when the contract requires atomicity. A queue payload can carry an identifier for an accepted decision without carrying a reusable credential.
4. If policy requires the role to remain active until execution, the worker rechecks through its authorized input. If policy instead authorizes at acceptance and the worker only finishes a committed effect, record that fact; adding an unreviewed live-role recheck can strand accepted work.
5. Verify expected actor and executor separately. A denial must leave neither publication state nor a pending delivery. For a later revoked actor, assert the target's **chosen** execution behavior rather than declaring either disposition the default.

### State-owner review table

| Tempting shortcut | Ask instead |
| --- | --- |
| Frontend filter hides another tenant's row | Does the backend query and mutation path enforce scope independently? |
| One status shown everywhere | Is the detail state authoritative, is the list a projection, and which may lag? |
| Same action name in admin and worker code | Are they applying the same policy or only the same state transition? |
| Last updated timestamp as exclusive ownership | Does it truly guard competing writes at the database or is it just metadata? |
| Response success taken as proof of audit | Does the sanctioned audit live with the durable operation, or can it be lost? |

## Representative checks

- Mount the authorized and denied routes through the actual groups; assert denial prevents the write and any associated queue entry.
- Use two tenant fixtures to confirm the list/count and detail agree. Avoid proof using an all-privileged test identity only.
- Confirm the intended behavior for two competing writers, repeated attempts, a stale queued record or a revoked role at the decision point affected by the edit.
- Verify time boundaries with fixed input or a controlled clock. Keep what the fixture proves separate from claims about deployed clock skew, key rotation or identity provider behavior.
