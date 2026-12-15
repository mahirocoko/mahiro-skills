---
name: rrr
description: Create a session retrospective and optionally capture a gated non-canonical reference learning. Use at the end of a work session or when the user asks for a retrospective.
---

# /rrr

> "Reflect to grow, document to remember."

```
/rrr              # Quick retro, main agent
/rrr --detail     # Full template, main agent
/rrr --dig        # Reconstruct past timeline from session history if available
/rrr --deep       # Five perspectives, parallel when permitted (read DEEP.md)
```

**NEVER use parallel/deep agents outside `--deep`.**
**`/rrr`, `/rrr --detail`, and `/rrr --dig` = main agent only. Zero subagents.**

---

## Mode Gates

- `/rrr` and `/rrr --detail` write a current-session retrospective from available conversation, git, and local `.agent-state` context.
- `/rrr --dig` may reconstruct from available session-history export, but still uses the main agent only.
- `/rrr --deep` is the only mode allowed to dispatch subagents; read `DEEP.md` before doing so.
- If session history, git history, or pulse metrics are missing, continue with available evidence and label the missing source. Do not invent timeline details.
- Commit is optional and only allowed when the human explicitly asks for a commit.

## Output Contract

Every non-`--deep` run follows this output contract:

1. A retrospective under `$AGENT_STATE_DIR/memory/retrospectives/YYYY-MM/DD/HH.MM_slug.md`.
2. An optional non-canonical reference learning under `$AGENT_STATE_DIR/memory/learnings/YYYY-MM-DD_slug.md` only when the learning promotion gate passes.
3. Updated pulse metrics when `python3` and local retrospective data are available.
4. A brief final response with written file paths, missing evidence if any, whether a reference learning was captured, and whether a commit was intentionally skipped.

A valid run may end as `retrospective-only; no durable lesson promoted`. Do not create an empty, forced, or incident-only learning file to satisfy the command shape.

## Artifact Authority and Learning Promotion

RRR records history first. Its retrospective is non-authoritative evidence of what happened, not a behavioral rule. A learning note is durable local reference material, but remains non-canonical until `mahiro-guidance-refine` promotes an approved contract into the owning docs, rules, skill, or project memory.

Before creating a reference learning, require all of these:

1. **Future trigger** — the learning names an observable situation likely to recur beyond the completed incident.
2. **Transferable decision** — it can state what to decide or do without preserving the incident chronology or mistake inventory.
3. **Scope reality** — named mechanisms are present in the relevant scope or are themselves the stable trigger; absent concepts are not retained merely as negative reminders.
4. **Operational shape** — the candidate can be expressed as `Intent`, `Trigger`, `Action`, `Boundary`, and `Rationale`.
5. **Novelty** — nearby learning and canonical guidance do not already communicate the same decision. If they do, prefer no new file and route a merge or replacement proposal through `mahiro-guidance-refine` when needed.

If any condition fails, write only the retrospective and report `retrospective-only; no durable lesson promoted`. RRR never turns its own learning note into approved guidance.

## Validation / Self-check

Before finishing:

- Confirm the retrospective path and any learning-note path are under `$AGENT_STATE_DIR`, not the source tree unless the human configured that state root.
- Confirm a learning note exists only when every promotion condition passed; otherwise confirm that no learning file was created.
- Confirm every new learning note labels itself as non-canonical reference material and links to its source retrospective.
- Confirm `--deep` was the only path that used subagents.
- Confirm pulse metrics are described as derived snapshots, not canonical telemetry.
- Rerun pulse generation after writing the retrospective when the runtime supports it.

---

## /rrr (Default)

### 1. Gather

```bash
date "+%H:%M %Z (%A %d %B %Y)"
git log --oneline -10 && git diff --stat HEAD~5
```

### 1.5. Refresh derived metrics

When Python and local retrospective data are available and writes are in scope, use the [pulse procedure](references/pulse.md). Read the two generated JSON files only after a successful refresh. Repeat the same procedure after writing the retrospective; distinguish pre-write counts from the final snapshot.

If pulse generation fails because a dependency like `python3` is unavailable, skip pulse generation, continue the retrospective, and mention the missing pulse source in the final response.

If found, extract:
- From `project.json`: `totalSessions`, `todaySessions`, `activeDays`, `sizes.today`, `branches.current`
- From `heartbeat.json`: `streak.days`, `weekChangePct`, `today`

### 2. Write Retrospective

**Path**: `$AGENT_STATE_DIR/memory/retrospectives/YYYY-MM/DD/HH.MM_slug.md`

```bash
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
AGENT_STATE_DIR="${AGENT_STATE_DIR:-$REPO_ROOT/.agent-state}"
mkdir -p "$AGENT_STATE_DIR/memory/retrospectives/$(date +%Y-%m/%d)"
```

Write immediately, no prompts. If pulse data was found, weave it into the narrative (don't add a separate dashboard). Include:
- Session Summary — if pulse data exists, add one line with session/streak context, but avoid false precision if the current retrospective is not yet reflected in the generated counts
- Timeline
- Files Modified
- AI Diary — briefly describe a decision, the evidence behind it and what changed.
- Honest Feedback — report observed friction and one useful correction if supported. For a thin or interrupted session, state the evidence gap instead of inventing a lesson.
- Lessons Learned
- Next Steps

After writing the retrospective, rerun the pulse generation step once so `project.json` and `heartbeat.json` include the newly written session.

### 3. Evaluate Learning Promotion

Run the artifact-authority and learning-promotion checks above after the retrospective exists.

When every condition passes, write `$AGENT_STATE_DIR/memory/learnings/YYYY-MM-DD_slug.md` with this authority header:

```markdown
---
artifact: reference-learning
authority: non-canonical
status: candidate
source: <retrospective path>
---
```

Then capture the candidate as `Intent`, `Trigger`, `Action`, `Boundary`, and `Rationale`, with clear tags and a specific slug. Do not copy the retrospective narrative into the note.

When any condition fails, create no learning file and report `retrospective-only; no durable lesson promoted`.

### 4. Report Promotion Truthfully

Distinguish these outcomes in the final response:

- `reference learning captured; guidance promotion not performed`
- `retrospective-only; no durable lesson promoted`

### 5. Commit (optional)

Only commit these notes when the human explicitly asks for a commit.

---

## /rrr --detail

Same flow as default but use full template:

```markdown
# Session Retrospective

**Session Date**: YYYY-MM-DD
**Start/End**: HH:MM - HH:MM GMT+7
**Duration**: ~X min
**Focus**: [description]
**Type**: [Feature | Bug Fix | Research | Refactoring]

## Session Summary
(If pulse data exists, add a short line with total sessions, today's session count, and streak length. Avoid false precision if the metrics were generated before the new retrospective hit disk.)
## Timeline
## Files Modified
## Key Code Changes
## Architecture Decisions
## AI Diary
(If pulse data exists, reference momentum: weekly session change, streak length)
## What Went Well
## What Could Improve
## Blockers & Resolutions
## Honest Feedback
## Lessons Learned
## Next Steps
## Metrics (commits, files, lines)
### Pulse Context (if pulse data exists)
Project: X sessions | Today: Y sessions | Active days: Z | Session size: small|medium|large
Streak: N days | Week trend: ±X% sessions | Branch: main | Recent commits (30d): N
```

Then run default steps 3-5, including the optional learning promotion gate.

---

## /rrr --dig

**Retrospective powered by available session history. No subagents.**

### 1. Gather Session History

If the current runtime exposes a session-history export, use that supported surface to obtain a timeline for this session. Do not route through retired slash commands.

If the current agent does not expose session-history files or export tooling, reconstruct the timeline from:
- current conversation memory
- git log / diff context
- latest handoff
- pulse data if present

Also gather git context:

```bash
date "+%H:%M %Z (%A %d %B %Y)"
git log --oneline -10 && git diff --stat HEAD~5
```

### 2. Write Retrospective with Timeline

Use the session timeline data to write a full retrospective using the `--detail` template. Add the Past Session Timeline table after Session Summary, before Timeline.

Also run pulse context (step 1.5 from default mode) and weave into narrative.

### 3-5. Same as default steps 3-5

Evaluate learning promotion, keep any qualifying reference learning local and non-canonical, and only commit if the human explicitly asks.

Suggested paths remain under `$AGENT_STATE_DIR/memory/`.

---

## /rrr --deep

Read `DEEP.md` in this skill directory. Only mode that uses subagents.

---

## Rules

- **NO SUBAGENTS**: Never spawn subagents outside `--deep`
- Match the depth of reflection to the evidence. Do not pad short sessions or invent metrics, emotions or user feedback.
- Reference learning: OPTIONAL and permitted only after the learning promotion gate passes
- Approved guidance: NEVER created by RRR itself; route promotion through `mahiro-guidance-refine`
- Time Zone: GMT+7 (Bangkok)
