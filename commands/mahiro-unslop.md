---
description: Audit or repair UX friction and generic AI output in content (interface copy and prose). Use for unslop, anti-slop, or removing AI tells in these areas. Not for visual design or dashboard/product-screen restyling (hand off to art-direction), code review, or ordinary implementation.
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - Task
---

# /mahiro-unslop

Execute the `mahiro-unslop` skill with args: `$ARGUMENTS`

Identify the user task or text first. Audit-only does not authorize changes.

**If you have a Skill tool available**: Use it directly with `skill: "mahiro-unslop"` instead of reading the file manually.

**Otherwise**: Resolve the installed `mahiro-unslop/SKILL.md` under the current agent's configured skills root, then follow ALL instructions in it. Do not assume a source-checkout-relative `skills/...` path.
