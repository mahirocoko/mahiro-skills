---
name: mahiro-unslop
description: Audit or repair UX friction and generic AI output in content (interface copy and prose). Use for unslop, anti-slop, or removing AI tells in these areas. Not for visual design or dashboard/product-screen restyling (hand off to art-direction), code review, or ordinary implementation.
---

# Mahiro Unslop

Help people finish a task or understand a message. Do not infer AI authorship
from a pattern. Current user instructions and repository contracts override
this guidance. Audit-only means no edits.

## Choose the scope

- **UX** — follow the [task and recovery path](references/ux.md) when someone
  cannot tell what to do, what happened, or how to continue.
- **Content** — use [interface copy](references/interface-copy.md) for labels,
  errors, confirmations and other product messages, or [prose](references/prose.md)
  for articles, documentation and longer writing.

For mixed requests, inspect the task before rewriting the message. If the
request is about visual design, layout hierarchy, or polishing/unslopping a
dashboard or product screen, hand it off to `art-direction` (when installed)
rather than restyling here or switching to an unrelated frontend skill; leave
code quality to the appropriate code-review owner. Do not prescribe art
direction, restyle a screen, or refactor code.
If “unslop this” has no clear target, ask which task or text needs attention.

## Work from evidence

1. Identify the audience, goal, actual behavior and source of the content.
   Explain the specific misunderstanding or obstacle. A preference is not a defect.
2. Preserve intent, author voice, facts, locale and product behavior. Repair only
   the requested scope. A copy edit does not authorize a workflow change.
3. Check the affected path or reread the revised passage in context. Rendered/runtime evidence is required
   for claims about observed behavior. Distinguish untested paths from confirmed findings.

For an audit, report the location, consequence, evidence and smallest useful
correction. For a rewrite, follow the requested output format and the relevant
content preservation rules. No-change remains a complete result.

See [provenance](references/provenance.md) for source credits.
