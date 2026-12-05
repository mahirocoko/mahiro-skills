# Go Code Shape

Use this lens when writing or refactoring Go. Optimize for a reader who opens a file from a call site: they should see the operation, dependency, error and lifetime without following a chain of forwarding abstractions.

## Contents

- [Formatting, imports and generated code](#formatting-imports-and-generated-code)
- [File shape and visibility](#file-shape-and-visibility)
- [Types, receivers and constructors](#types-receivers-and-constructors)
- [Dependency seams](#dependency-seams)
- [Collections, options and state](#collections-options-and-state)
- [Contrast and proof](#contrast-and-proof)

## Formatting, imports and generated code

**Current Reality:** recover the module's Go version, workspace, entrypoint and formatting or generation scripts. Respect pinned lint rules, build tags, architecture-specific compilation and import grouping. A formatter on the workstation does not authorize language syntax newer than the target.

**Preferred Direction:** use `gofmt` when the target has no project-specific wrapper. Keep imports used and reflect familiar groups already supported by the tooling. Alias a package for an actual collision or domain ambiguity, not to disguise its owner. Avoid dot imports in application code. Trace blank imports to the initialization behavior they exist to register. Do not introduce an import organizer or linter to format one edit.

**Not Established Yet:** code generation is not automatically supported by a `//go:generate` comment or a generated header. Find the input source, invoked tool and expectation about checking in output. Edit the schema/query/spec owner first and regenerate with the established tool. If unavailable, report stale output rather than hand-editing generated consumers to make a patch pass.

## File shape and visibility

Start with the exported behavior the caller needs, and keep its types and small local helpers easy to find in the same package. Put non-obvious invariants near the code that enforces them. Do not force a global section order, empty separator comments or one type per file.

| Placement | Preferred shape | Reconsider when |
| --- | --- | --- |
| Single use case | Function, request/result and small policy helpers close together | Reviewers repeatedly miss a separate lifecycle or transaction owner |
| Package API | Only names cross-package callers actually consume | An integration surface needs a documented extension point |
| Implementation-only helper | Unexported function or method | Another real consumer needs the same responsibility and compatibility promise |
| Test helper | Near tests; share only setup with a consistent lifecycle | Two packages genuinely use the same disposable fixture contract |
| Generated artifacts | Follow existing generation and build ownership | Tool source, target layout or generated coverage intentionally changes |

Keep functions direct: guard clauses where early failure is clear, happy path readable, errors and cleanup visible. Extract a condition that names a business rule or scopes resource lifetime; do not merely turn ten obvious lines into another jump. Prefer a single meaningful condition over an unreadable chain of boolean flags. Explain ownership, ordering and units, not what a self-explanatory statement does.

### Visibility is a compatibility decision

An exported identifier is useful when another package needs it; exported mutable fields also expose state changes. Use an unexported field plus a narrow operation when the transition must preserve invariants. Document exported behavior that callers can rely on: zero value, mutability, concurrency, retained input or who closes a resource. Avoid boilerplate comments that restate names.

## Types, receivers and constructors

- Use a concrete type when the fields and behavior are known. Add a named domain type when it prevents mixing units or expresses a constrained value, not for every identifier. A named string alone does not validate input.
- Use value receivers for small immutable value semantics if compatible with the type; use pointer receivers for mutation, identity, or state that must not be copied. Do not copy mutex-bearing structs or shared clients. Keep the method set coherent; changing a receiver can change which interface an existing caller satisfies.
- Give a useful honest zero value where natural. If configuration or a dependency is required, make construction explicit and validate at composition. Avoid a hidden package global for a dependency supplied by the process.
- Return a concrete type by default. Return an interface when the boundary intentionally promises interchangeable implementations and callers should not depend on the concrete representation. Do not return an interface containing a typed nil pointer as a successful absence.
- Prefer a few required constructor arguments or a named config struct. Functional options earn their cost when optional choices are many, stable and testable. Document defaults and avoid knobs callers cannot use safely together.

~~~go
package notice

import "time"

type Window struct {
	BeginsAt time.Time
	EndsAt   time.Time
}

func (w Window) Contains(at time.Time) bool {
	return !at.Before(w.BeginsAt) && at.Before(w.EndsAt)
}
~~~

The method makes the right edge exclusive and leaves the value easy to pass around. Construction or input validation decides whether equal/reversed bounds are valid. The value type does not pretend to own scheduling or storage.

## Dependency seams

| Need | Start with | Add a boundary when |
| --- | --- | --- |
| One pure calculation | Function taking typed input | Several callers need a shared domain invariant |
| One external operation at a caller | Concrete client or a function parameter | A substitute or cancellation contract actually needs a seam |
| Consumer needs two related operations | Small consumer-shaped interface | Both operations belong to the same responsibility |
| Distinct job types with real dispatch | Explicit registration and one domain contract | Lifecycle and type selection are repeatably shared |
| Routine CRUD with one surface | Feature-local handler/query and small helpers | Policy or transaction is obscured, or another surface calls it |

An interface is not a directory boundary. A consumer can define an interface beside its use and accept an existing concrete type without producer-side adapters. Do not export an interface just to mirror all methods a concrete type happens to have. Do not introduce embedding as a substitute for naming composition and method ownership.

In the same `notice` package as `Window` above, a consumer that needs only a lookup could use this signature:

~~~go
package notice

import "context"

type FindByID func(ctx context.Context, id string) (Window, error)
~~~

A function seam is enough when the consumer only needs a lookup. Do not mechanically promote this to a service that returns a repository that only calls the function. If the target already owns a conventional data layer, fit this code there.

## Collections, options and state

- Nil and empty slices may mean the same thing inside a loop and different things at the wire. Let the public contract determine when to normalize. Do not export a mutable slice or map that grants untracked writes to the owner's state; copy at a real ownership transfer if needed.
- A map is good for lookup, not client-visible order. Produce an explicit order for responses, signatures and deterministic fixtures. Do not sort data whose existing order is meaningful.
- Choose pointers, a nullable container, or a dedicated patch representation based on whether absent, null and zero actually differ. Do not use pointers everywhere only because an ORM can populate them.
- Prefer typed options or explicit operations to bool flags whose call site reads like `update(id, true, false)`. Avoid a named option if the distinction is visible already and the target has a concise established pattern.
- Preallocate when size and use are known and it improves the path. Do not add pooling, custom collections or generics without repeated type-safe behavior or measured cost. Preserve clear ownership of any reused backing space.
- Put `defer` where resource acquisition succeeds. For repeated resources in a loop, keep lifetimes bounded by a helper or explicit close; deferring all releases until the outer function returns can hold the entire batch open.

### Change signatures without spreading options

If a helper gains a second behavior, ask whether its new boolean really selects between two valid variants of one operation. A request to “update item and optionally publish” can be two distinct commands if publish needs its own authorization, audit or state change. Keep the calls honest instead of burying that transition in an option. Conversely, an optional list filter can belong in one input struct if it does not change ownership.

When a default is needed, choose where it becomes true. An HTTP decoder may default a missing limit; a generic query helper should not silently replace a valid caller-specified zero if zero has meaning. Use named values at the owning boundary, and document when a zero-value configuration is not supported.

### Export and allocate intentionally

| Proposed change | Question that disconfirms it | Useful decision |
| --- | --- | --- |
| All fields become exported for testing | Can a test in the same package observe a result without adding new mutation paths? | Test the owning behavior; export only consumer contract. |
| Entire store becomes generic | Do two use cases have the same type-safe behavior, policy and error semantics? | Keep generics for genuinely identical behavior; a table name parameter does not make policy identical. |
| Reuse a pooled buffer across returns | Does a caller retain bytes after the pool reuse point? | Copy or transfer ownership if needed; measure before adding the pool. |
| Constructor now returns an interface | What freedom must callers lack or what interchangeability is explicitly promised? | Keep the concrete contract when one implementation is intentional. |
| Add a process singleton for request values | Can concurrent invocations or tests observe one another? | Make invocation state explicit, preserve actual request/resource lifetime. |

### Local shape pass

Open the caller after editing. Read aloud what is constructed, what can fail, and who closes it. Check that helper names do not encode hidden side effects (for example, a “format” helper that persists). Look for a dropped error, shadowed `err`, lost original value during a rename, or a deferred close whose scope grew from one item to a full batch. These are reviewable outcomes, not rules requiring a helper for every branch.

## Contrast and proof

**Applies:** an endpoint and a worker must apply the same approval invariant. Move that invariant into a feature operation and let both own their separate inputs/outputs.

**Does not apply:** a page reads a summary with one query and the only test seam is a lookup. A new service interface plus repository interface buys no behavior here.

Before handoff, check the touched files with repo formatting, ensure exports/field tags and generated output did not drift, and run a test at the boundary that actually moved. If changing only code shape, prove the existing result instead of introducing a second feature. For context ownership and errors, use [errors and context](errors-and-context.md).
