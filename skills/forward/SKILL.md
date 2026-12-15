---
name: forward
description: Create a handoff and planning bridge for the next session. Use when the user asks to wrap up or hand work forward.
---

# /forward - Handoff to Next Session

Create context for next session, then enter the current agent's planning flow to define next steps.

## Task-backed handoff

When a task is selected, use the host's authorized board interface. Only update it if a board write is in scope; otherwise include proposed progress in the handoff. For Herdr Tasks, see [board updates](references/board.md). Keep
the task authoritative and reference it rather than copying the whole brief. Do not silently rewrite human decisions.
Do not mark done without human acceptance or an explicit instruction to close.
If the board is unavailable, report that it was not updated. A task ID alone
does not transfer data to another machine: include approved context needed there.
The normal artifact and commit/push gates below still apply; handoff does not
grant execution, installation, publication or automatic Goal creation.

## Usage

```
/forward              # Create handoff + enter planning flow (default)
/forward asap         # Fast handoff without planning; no implied Git approval
/forward --only       # Create handoff only, skip planning flow
```

## Steps

1. **Git status**: Check uncommitted work
2. **Session summary**: What we did (from memory)
3. **Pending items**: What's left
4. **Next steps**: Specific actions

## Approval Gates

- `/forward` creates the handoff and planning bridge, then asks before any commit or push unless the current agent has already received an explicit commit/push instruction in this turn.
- `/forward asap` changes timing only. Commit and push each require explicit permission. Do not force-add ignored `.agent-state` files.
- `/forward --only` creates the handoff only. Do not commit, push, or enter planning flow.
- Never delete branches, merge PRs, close issues, or remove files from cleanup context without a separate explicit human approval.
- If git status shows unrelated user work or possible secrets, stop before staging and ask.

## Output

Resolve local state path first:
```bash
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
AGENT_STATE_DIR="${AGENT_STATE_DIR:-$REPO_ROOT/.agent-state}"
```

Write to: `$AGENT_STATE_DIR/inbox/handoff/YYYY-MM-DD_HH-MM_slug.md`

Use `AGENT_STATE_DIR` for local-only state. It should point at a hidden, gitignored directory inside the repo unless the human overrides it.

```markdown
# Handoff: [Session Focus]

**Date**: YYYY-MM-DD HH:MM
**Context**: [%]

## What We Did
- [Accomplishment 1]
- [Accomplishment 2]

## Pending
- [ ] Item 1
- [ ] Item 2

## Next Session
- [ ] Specific action 1
- [ ] Specific action 2

## Key Files
- [Important file 1]
- [Important file 2]
```

## Then

After creating handoff:
1. For default `/forward`, present the handoff path and ask before committing or pushing.
2. With explicit commit approval, restrict the commit to the tracked handoff path and preserve unrelated staged changes. Push only with separate authorization covering the outgoing commits and destination.
3. Skip cleanup discovery for `asap` and `--only`. Otherwise inspect local status and branches when relevant. For GitHub repos use authorized host tools to list open PRs and issues, or `gh` if permitted and available. Distinguish an unavailable query from an empty result.

4. **Enter planning flow** for next session planning

## Planning Flow (REQUIRED)

After the handoff is written, and after any approved commit/push decision is handled, enter the planning flow available in the current agent unless `asap` or `--only` was used.

If the current agent has a `plan` mode or `/plan` command, use it.
If the current agent has no dedicated planning mode, write the plan directly.

### Plan Template

For task-backed work, replace the copied Pending and Next Session lists below with
the task ID and its next action. Keep remaining conditions in the task; include
only immediate session planning context here, not a parallel task checklist.

```markdown
# Plan: [Next Session Focus]

## Background
[Summary from handoff: What We Did]

## Pending from Last Session
[Copy Pending items from handoff]

## Next Session Goals
[Copy Next Session items from handoff]

## Next Session: Pick Your Path

| Option | Command | What It Does |
|--------|---------|--------------|
| **Continue** | `/recap` | Pick up where we left off |
| **Clean up first** | See cleanup list below, then `/recap` | Merge PRs, delete branches, close issues, then continue |
| **Fresh start** | `/recap --quick` | Minimal context, start something new |

### Cleanup Checklist (if any)
- [ ] [Open PR to merge]
- [ ] [Stale branch to delete]
- [ ] [Issue to close]
- [ ] [Uncommitted work to commit or stash]

## Reference
- Handoff: $AGENT_STATE_DIR/inbox/handoff/YYYY-MM-DD_HH-MM_slug.md
```

---

## ASAP Mode

If user says `/forward asap`:
- Write handoff file
- Skip Git operations unless explicitly authorized; if the handoff lives under ignored `.agent-state`, do not force-add it.
- Skip planning flow
- User wants to close fast

## Skip Planning Flow

If user says `/forward --only`:
- Skip commit, push, and planning flow
- Tell user: "Run /plan or /recap to plan next session"

## Verification / Self-check

Before final output:

- Confirm the handoff file exists at `$AGENT_STATE_DIR/inbox/handoff/YYYY-MM-DD_HH-MM_slug.md`.
- Confirm whether commit/push happened, was skipped, or is awaiting approval.
- Confirm any cleanup list is context only, not executed cleanup.
- Report the next recommended entrypoint: `/recap`, `/recap --quick`, or the generated plan.

ARGUMENTS: $ARGUMENTS
