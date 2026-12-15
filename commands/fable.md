---
description: Orchestrates hard, long-running, ambiguous, or high-risk work through bounded hypotheses, checkpoints, and fresh verification. Use for /fable, explicit Fable-style execution, two or more hard-task signals, the same hypothesis failing twice, or static checks passing while required runtime behavior still fails. Do not trigger for Cursor Fable model selection alone.
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - Task
  - WebFetch
---

# /fable

Execute the `fable` skill with args: `$ARGUMENTS`

**If you have a Skill tool available**: Use it directly with `skill: "fable"` instead of reading the file manually.

**Otherwise**: Resolve the installed `fable/SKILL.md` under the current agent's configured skills root, then follow ALL instructions in it. Do not assume a source-checkout-relative `skills/...` path.
