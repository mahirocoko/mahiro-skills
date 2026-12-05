# Precedence and Adoption

Use this lens when a local pattern differs from Mahiro fallback, when the target has no established practice, or when a reference repo is offered as evidence. The goal is a decision the next maintainer can reproduce.

## Contents

- [Order of evidence](#order-of-evidence)
- [Four useful labels](#four-useful-labels)
- [Resolve a disputed decision](#resolve-a-disputed-decision)
- [Cases and counterexamples](#cases-and-counterexamples)

## Order of evidence

1. Apply the actual request and applicable target repo instructions. Within the repository, read `AGENTS.md` and any more specific applicable owner guidance first; do not read unrelated projects as policy.
2. Locate the supported toolchain, schema/wire contracts, and active practice. A repeated path in the current checkout has more weight than a legacy snippet or a tutorial. A public consumer can make a seemingly awkward local choice load-bearing.
3. Compare with the nearest comparable feature at the **same boundary**. Two endpoints in a retired router do not establish current request behavior. One library-specific exception does not establish a whole-repo convention.
4. Use Mahiro fallback only for the remaining decision. Prefer the smallest outcome-compatible choice; propose broad adoption separately.

Authority and evidence answer different questions. The written policy says what should happen. A mounted fixture, current call site, or deployed configuration can show how the system behaves. If those disagree, name both, explain the consequence, and identify the owner. Do not silently rewrite either to make the story tidy. A live sample proves only the surface and configuration observed.

### Evidence that answers each question

| Question | Strong anchor | Weak substitute |
| --- | --- | --- |
| Which compiler or flags produce the artifact? | Declared module/workspace plus invoked build/image commands | A tool version installed on the reviewer's machine |
| Does this route use the common encoder? | Mount, groups/middleware, handler and response test | Generated OpenAPI or a similarly named handler |
| Which process changes schema? | Executable startup and rollout command invoking the runner | A SQL directory or comment saying who runs it |
| Is the package boundary real? | Active imports and callers, dependency lifetime, visibility and tests | Directory name or a single cleanup commit |
| Is a release blocked by this test? | Triggered workflow and required check configuration, if available | Test file count or existence of a CI YAML |

## Four useful labels

| Label | Meaning | Example |
| --- | --- | --- |
| **Current Reality** | Proven in this target, at the stated revision or runtime | The admin action uses HTTP 200 plus a stable failure envelope and the web client reads it. |
| **Preferred Direction** | A compatible default for a new or undecided path | Return transport errors through one central response mapper for new endpoints. |
| **Not Established Yet** | A layer, guarantee, tool, or workflow the target does not currently own | The separate worker is proposed, not shipped; no approved queue or recovery procedure exists. |
| **Adoption Triggers** | Observable pressure that justifies changing the shape | A worker now needs the same transition and two writers would otherwise enforce different rules. |

A preference does not become a requirement because it was repeated in a proposal. Conversely, a current defect does not become a desirable pattern because it shipped. Put a known exception next to the invariant it affects, not in a global list of forbidden technologies.

### Rank a close call

| Evidence combination | Decision |
| --- | --- |
| Specific local instruction + repeated active usage | Follow it. Treat different Mahiro fallback as irrelevant unless the user asks to revisit local policy. |
| Specific instruction + current code differs | Preserve diagnosis and scope; report the discrepancy and whether a known consumer depends on it. Do not assume an edit to either side is authorized. |
| General local instruction + several valid implementations | Prefer the nearest active implementation that protects the same outcome. Describe an exception using the actual trigger. |
| No instruction + one observed instance | Use it as directional evidence; prove it serves comparable lifetime, consumer and ownership. Avoid a “repo standard” claim. |
| No matching local practice + external reference | Show one portable decision and one nonportable assumption. Pick fallback that meets the target toolchain and contract. |

**Worked report:** “Current Reality: both user and admin write with one module and a shared SQL schema, but only one entrypoint applies migrations. Preferred Direction: keep that owner and make the dependent rollout wait for the applied version. Not Established Yet: an independent release migration job. Adoption Trigger: migration duration or privilege isolation now makes application startup an inappropriate owner.” The report explains the boundary without implying the preferred release wiring is already implemented.

## Resolve a disputed decision

1. Write the choice as an outcome: “preserve what the caller receives on a missing invoice” is sharper than “use REST.”
2. Name the owner and evidence: mounted handler, actual consumer, module version or persisted record.
3. Describe the smallest counterexample: who sees a different result, under what input or lifecycle?
4. Keep the compatible choice or explicitly surface the product or contract decision. If a breaking change was requested, identify the consumer update and migration sequence rather than treating breaking behavior as style work.
5. Pick the check that fails for the rejected choice.

For a reference repo, repeat this sequence in the **target**. Borrow a decision rule only if its assumptions hold. If no active consumer or current contract is available, label the uncertainty and avoid a compatibility claim.

## Cases and counterexamples

### Existing RPC, proposed HTTP status cleanup

A client branches on a failure body inside HTTP 200 and uses a different path for framework errors. Preserve the envelope during a behavior-preserving refactor; move internal error mapping if that is the change requested. Check both the mounted response and the consumer's expected shape. A new service with no such consumer is not bound to use the same envelope.

### Fresh database versus retention cutover

A confirmed fresh start means do not invent an import requirement. Verify initial schema, seed assumptions and the first user flow. If an existing installation must retain records or objects, a fresh-schema test cannot replace import and upgrade checks. See [migrations and rollout](migrations.md).

### No common repository layer

Three simple endpoints do not automatically justify a base repository. If a new worker needs the same approval transition, put the transition in the owning feature and share that operation. Do not relocate unrelated reads. See [project and package structure](project-structure.md).

### Conventional naming versus an external field

Local naming can improve a Go identifier without changing the serialized field. The consumer's field name and compatibility tests win over a stylistic casing preference. Check tags, generated bindings, database projections, and job arguments before renaming anything public.

### No proof of a local practice

If one source file uses a timestamp convention and two comparable database paths disagree, document the actual reads and writes. Choose the rule compatible with the touched boundary and flag the discrepancy. Do not write “all timestamps are UTC” without tracing parsing, persistence and responses.
