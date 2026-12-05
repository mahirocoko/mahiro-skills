# Migrations and Rollout

Use this lens when altering schema, adding a backfill, baselining a database, or introducing a process that can apply schema changes. The migration files are only one part of the contract: the runner, locks, deployment order and existing data matter.

## Contents

- [Find actual migration ownership](#find-actual-migration-ownership)
- [Change history, not the past](#change-history-not-the-past)
- [Choose the release sequence](#choose-the-release-sequence)
- [Fresh, upgrade, baseline and import are different](#fresh-upgrade-baseline-and-import-are-different)
- [Choose recovery and prove it](#choose-recovery-and-prove-it)

## Find actual migration ownership

Start with the command, startup call site and release workflow. Identify who applies the application schema and who applies any queue, extension or third-party schema. Name the database and role each runner uses without collecting private connection values. Inspect expected privileges, locking/ledger machinery and failure behavior before assuming multiple processes can migrate safely.

| Approach | Viable when | Risk to check |
| --- | --- | --- |
| Dedicated release migration step | Release owner can coordinate deployment and observe failure | Step omitted or dependent service released before success |
| One designated process applies at startup | Single owner or serialization, deploy ordering/horizon controlled | Restart loops, concurrent replicas, permissions and consumer starts |
| Manual operator migration | Rollout needs supervised timing or nontransactional sequence | Drift between documented command and actual release, repeatability and auditing |

Choose the smallest workable option the repo already supports. A custom runner is not necessary just to follow this guide. Never point a verification command at a live environment by implication. Running migrations or switching environments needs the relevant explicit scope.

## Change history, not the past

- Follow the actual numbering/version policy, executable transaction rules and generated-artifact owner. Keep applied migrations immutable. Address a shipped mistake in a new change rather than editing history and trusting one local DB.
- Find where ordering, duplicate versions, checksum identity and ledger commits are guaranteed. Where migrations can run in a transaction, application plus its ledger event should succeed or fail together. For a nontransactional step, state how operators detect partial application and safely resume.
- Separate nullable/additive DDL, data backfill, verification and destructive contract changes when lock time or mixed versions warrant it. An expand/contract release is a fit for overlap, not required ceremony when the installation is genuinely fresh and only one version ever sees it.
- Understand lock scope, row count, write amplification, timeout and retry on the target version and a realistic shape. Database operations such as online index creation or constraint validation have engine-specific restrictions; verify the pinned engine rather than treating arbitrary SQL as portable.
- Keep test seed, dev demo data and production backfill distinct. Startup must not accidentally overwrite authoritative production state merely to achieve a seeded first page.

## Choose the release sequence

**Example: a new display name that must become required for existing rows.** One possible phased path where old and new binaries overlap:

1. Add a nullable field readers can ignore. Verify old binary behavior on the expanded schema.
2. Release a compatible writer/reader with an explicit fallback for existing absent values. Decide whether old writers may continue writing rows without the new value until they drain.
3. Backfill existing values in bounded, observable, resumable batches. Use a deterministic source, and recheck for newly missing rows while old writers can exist.
4. Verify backlog and conflicting/invalid rows, stop incompatible writers, then set the required invariant using the target's supported lock/validation plan.
5. After downstream consumers adopt the new contract, remove transitional reads/fields only under the agreed release scope.

| During overlap | Must be understood |
| --- | --- |
| Old app + expanded schema | Previous code still reads, writes and can roll back to the supported artifact |
| New app + old schema | Prevent this combination by deployment order or support it explicitly |
| Workers holding old payloads | New reader handles permitted old jobs, or deploy/drain prevents unsupported payloads |
| Backfill before/after release | New writes cannot recreate missing data after the final check |

For a rename, read on both names and define one authoritative write policy if needed. Do not double-write independently and call it consistent; a failed side can leave divergent data. For a type change, inspect conversion precision, version compatibility and indexes before deciding whether copy/backfill or an in-place change is safe.

## Fresh, upgrade, baseline and import are different

- **Fresh install:** verify create-from-empty, required extensions and roles under the intended process, and the first real consumer flow. No historical data import if the explicit product decision excludes it.
- **Upgrade:** apply new versions to representative prior schema/data, verify constraints and persisted results and run overlapping versions when supported.
- **Baseline:** mark known physical schema at a versions ledger boundary. A baseline entry does not add missing tables or copy data. Check physical schema and parity before marking.
- **Import/cutover:** map identities, records and objects separately, check totals/links and final write ownership, and name downtime/dual-write/rollback policy. Fresh initialization and baseline are not proof of transfer.

### Create an adoption or cutover worksheet

| Record before changes | Why it matters |
| --- | --- |
| Current applied IDs and physical schema evidence | The ledger and schema can disagree; do not mark a baseline solely from a version number |
| Which applications and queued messages remain active at each step | Old readers/writers may still exist while the schema is expanded |
| Lock/transaction support for the actual runner and engine | A script can be safe alone but unsafe inside a runner's enclosing transaction |
| Backfill source, batches, progress and validation owner | A partial run needs an observable resume point |
| Allowed downtime and irreversible actions | A compatibility pause or data cleanup is a product/operational choice |
| Concrete revert, forward-repair or restore predicate | “Roll back” is meaningless if the old artifact cannot read the schema or retained queue |

### Worked rollout review

A patch adds a required column and modifies a worker to read it. Find the effective artifact that embeds SQL, the workflow that picks up schema changes and the deployment stage that applies the migration. If schema runs only in the API, the worker deploy succeeding first can start a consumer against old schema. The smallest fix may be release ordering or compatibility, not moving schema management into every binary. Verify old API writes remain acceptable during overlap, and exercise the worker only against the supported schema combinations.

For a migration that crosses both a database and object storage, report the source of record, separate file/object retention, and the point where new writes move. Do not label a successful SQL backfill a full import unless those other outcomes were verified.

## Choose recovery and prove it

Record the exact recovery boundary: can the old artifact still read the expanded schema? Is a down step actually reversible without losing records, or is a forward repair safer? Which restore point and owners exist if a non-reversible change fails? A clean run on an empty DB does not prove recovery for a partially applied upgrade.

Check the actual runner on a disposable instance and use the relevant initial, upgrade, bad-data, retry or lock fixture. Inspect the ordering/ledger state and actual tables, not merely the final return code. In a staged rollout, check the artifact with the intended schema before releasing dependent workers. Keep source-only review separate from measured runtime evidence.

**Counterexample:** a schema-only change isn't in a service workflow's trigger. A migration test passing locally does not prove any production process picked up the new SQL. Prove the packaged artifact and release invocation separately. See [observability and operations](observability-and-operations.md).
