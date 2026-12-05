# Jobs and Scheduling

Use this lens when work survives the request, retries, crosses process boundaries, or runs on a schedule. Define what the caller's receipt proves and which process owns every material transition. See [provider integrations](provider-integrations.md) for outbound effect decisions.

## Contents

- [Decide whether background work is needed](#decide-whether-background-work-is-needed)
- [Name receipts and state transitions](#name-receipts-and-state-transitions)
- [Make handoff durable](#make-handoff-durable)
- [Version payloads and control attempts](#version-payloads-and-control-attempts)
- [Schedulers, claims and stale candidates](#schedulers-claims-and-stale-candidates)
- [Test transitions, not queue presence](#test-transitions-not-queue-presence)

## Decide whether background work is needed

| Need | Start with | Adopt durable work when |
| --- | --- | --- |
| Fast calculation/lookup needed for the response | Bounded request work | There is a different caller contract and evidence |
| Non-critical in-process housekeeping | Process-owned bounded task, if loss is acceptable | A restart must not lose work |
| Slow or retried operation | Define receipt and eventual result first | Caller should not hold connection and effect must continue |
| Periodic job | One process/timer if ownership and repeated effects are clear | Restart catches up, claimed rows need coordination, or several instances act |

No queue choice fixes undefined business state. Start by naming the operation that owns durable intent and the effect the user expects later.

## Name receipts and state transitions

| State/evidence | What it proves | What it does not prove |
| --- | --- | --- |
| ID allocated | A name for the intended operation | Record or work exists |
| Accepted / intent committed | The system persisted a request to handle, under its contract | Queue has a runnable job unless atomic or confirmed |
| Enqueue accepted | Queue insertion acknowledged, with the stated reliability | Work has started or provider confirmed anything |
| Claimed / attempting | The current attempt owns execution within its lease/transaction contract | Terminal success |
| Provider acknowledged | Provider returned its accepted/succeeded response as defined | A distinct later effect that needs observation |
| Verified / completed | Named evidence supports the feature's terminal success | An unmodeled effect or unrelated downstream availability |

The actual public state vocabulary may be smaller. Do not show internal attempt details if a stable pending/terminal contract suffices. Distinguish retrieval failure from operation failure. Identify whether duplicates return the original receipt, reject conflicting payloads, or perform meaningful new work.

## Make handoff durable

- **Same transactional store and queue API:** insert the job with the same transaction as the business intent when both must exist together. Check the actual queue method, transaction and failed enqueue behavior. Sending a separate request to an external queue cannot share that SQL transaction just because it occurs in a callback.
- **Different stores or protocols:** persist an outbox/event or an honest pending state with a named reconciler. The caller must not see queued success before the supported handoff. Dispatch may send twice if acknowledgement is lost; downstream dedupe/idempotency has its own contract.
- **Work after commit by choice:** document the partial result explicitly. Do not return a generic failure that prompts a duplicate business write after the first write already committed.
- **Work before commit:** rollback cannot retract a remote acknowledgement. Treat that shape as a deliberate tradeoff with recovery, not the default fix for a missing enqueue.

Example: a notice publication and its delivery intent should either both persist or neither should. If a different queue is down, a committed outbox row is sufficient to say “publication accepted, delivery pending,” not “delivery queued/finished.” A reconciliation/reporting owner must observe stuck pending rows.

## Version payloads and control attempts

Keep payload small and stable across mixed deployments. A durable ID often beats a snapshot of sensitive/mutable data; record immutable details only when later effects must match what was accepted then. Choose deliberately between reloading current state and using an accepted snapshot. Never put transient request credentials directly in a durable queue.

- Identify kind/version and which versions deployed consumers accept. Deploy compatible readers before new producers or drain incompatible work using the owned operating procedure.
- Set explicit attempt budget, backoff, jitter, per-attempt deadline and terminal disposition under the target queue's semantics. Document who can re-drive and how duplicate intent is distinguished.
- Classify transient, permanent, canceled/stale and unknown outcomes. Distinguish request retries, queue redelivery and provider retries so multiplication stays bounded. A loop that retries errors from all layers independently can exceed every stated budget.
- Assume repeated attempts unless the concrete system proves otherwise. Make the business effect idempotent where required; a “unique enqueue” feature does not dedupe provider effects or replays after unknown acknowledgement.
- Design where worker cancellation leaves durable state: leave a lease to expire, release explicitly or finish under a bounded drain. Test whichever contract the existing queue actually provides.

## Schedulers, claims and stale candidates

Discovery is advisory. Before acting, recheck eligibility against current state/time at the actual claim boundary. Multiple replicas, a restart and a slow attempt can overlap. Use the target's transaction/constraint or claim/lease mechanism; do not rely on cron frequency for exclusivity.

Name the owner of overdue work and what happens on downtime, window rollover, time-zone changes or delayed start. Distinguish schedule time, claim time, effect time and acknowledgement time. A canceled record already being sent may have unclear provider outcome; model that rather than silently claiming cancellation retracts it.

Separate scheduler and worker only when their real lifecycle, scaling, authority or deployment warrants it. An API that enqueues and a worker that consumes need a shared *contract*, not shared environment assumptions or one unified Go process.

### Worked transition: scheduled dispatch

| Event | Guard | Durable state or result |
| --- | --- | --- |
| Discovery finds due item | Discovery time is advisory | Candidate ID, no proof of eligibility |
| Claimed for attempt | Reload state/time at claim and check still eligible | Owning attempt and lease/transaction state where applicable |
| Provider result confirmed | Match attempt and remote reference | Terminal observation or explicit provider-pending state |
| Timeout while effect possible | Do not overwrite terminal state or claim safe reexecution | Unknown attempt recorded for reconciliation |
| Item canceled | Check claim/transition and provider effect contract | No new unaccepted attempt; an already executing effect may require follow-up |
| Worker crashes | Claim expiry/recovery is defined | Retry or leave unknown for inspection, not “failed means definitely no effect” |

The exact names need not be a state-machine library. Make an allowed-transition table when logic genuinely spans schedulers, executors and retries. Define which process and guard can advance each state. A stale job should not transition an item back from a newer or terminal state.

### Different meanings of duplicate

Distinguish duplicate submission (identity of a business intent), duplicate queue delivery (same or repeated execution), and duplicate provider effect (external outcome). A scoped unique key may prevent creating two intents and still permit multiple deliveries. Choose what the caller receives if the payload conflicts with the same key and what happens beyond its retention window. Test the smallest sequence that disproves the required guarantee, not only the queue's happy path.

## Test transitions, not queue presence

Pick the changed window: business commit with enqueue failure, accepted then crashed, duplicate delivery, older payload, stale candidate, cancellation or unknown provider response. The [project guide](../PROJECT-GUIDE.md#10-add-a-second-caller-and-a-worker) separates a PostgreSQL intent check from a Go one-attempt check; neither implements or certifies a deployed queue. Assert durable states and the controlled provider call count, and test what callers see. A queue test proves the local protocol, not a provider's guarantees. If the feature promises reconciliation, drive a pending case to its documented terminal result in a controlled environment.

**Counterexample:** a handler allocates a job ID, commits data, ignores enqueue error and returns success. A client sees a stable ID but no runnable work. Either include insertion in the atomic unit that already owns it, or expose the pending state and exercise its actual recovery path.
