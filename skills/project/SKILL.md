---
name: project
description: Clone and track external repos for study or development. Use for /project learn, incubate, offload, finding a checkout or listing tracked projects. For codebase analysis use learn. A URL alone is not a request to clone.
---

# /project - Project Tracking

Track and manage external repos: Learn (study) | Incubate (develop)

## Golden Rule

**ghq owns the clone → .agent-state owns the symlink**

Never copy a tracked repo into `.agent-state`. Keep one canonical clone and expose it via symlink.

## Resolve Paths First

Always resolve the local state root before handling any subcommand:

```bash
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
AGENT_STATE_DIR="${AGENT_STATE_DIR:-$REPO_ROOT/.agent-state}"
LEARN_DIR="$AGENT_STATE_DIR/learn"
INCUBATE_DIR="$AGENT_STATE_DIR/incubate"
```

Tracked paths should use this shape:

- `learn` → `$LEARN_DIR/<owner>/<repo>/origin`
- `incubate` → `$INCUBATE_DIR/<owner>/<repo>`

## When to Use

Use `find` or `list` for read-only discovery. Use `learn` here to **link** a study checkout, not to analyze it. Use the separate `learn` skill for codebase study. Use `incubate` for development. If a short name matches multiple owners, present the candidates and resolve the target before writing.

For linking, confirm the exact GitHub owner/repo. Reuse the unique checkout reported by `ghq list -p -e github.com/owner/repo` across configured roots. If absent, clone only when in scope with `ghq get github.com/owner/repo`, then resolve it again. Do not update an existing clone unless requested. Reuse a matching link; stop on any conflicting file, directory or link. Report success only after checking the target.

## Actions

### learn [url|slug]

Clone repo for **study** (read-only reference).

Run `bun <installed-skill-root>/scripts/learn.ts owner/repo` to link the source and record its origin.

**Output**: `✓ Linked [repo] to $LEARN_DIR/owner/repo/origin`

### incubate [url|slug] [--offload|--contribute|--flash]

Clone repo for **active development** with optional workflow flags.

Run `bun <installed-skill-root>/scripts/incubate.ts owner/repo` to link an existing repository. A lookup or clone failure is not permission to create or publish a repository.

**Output**: `✓ Linked [repo] to $INCUBATE_DIR/owner/repo`

#### Workflow Flags

| Flag | Scope | Duration | Cleanup |
|------|-------|----------|---------|
| (none) | Long-term dev | Weeks/months | Manual |
| `--offload` | Manual trigger | — | Remove symlink (keep ghq) |
| `--contribute` | Multi-feature | Days/weeks | Retain checkout for follow-up |
| `--flash` | Single fix | One task | Report changes and leave checkout intact |

`--flash` narrows the work; it does not grant permission to create an issue, commit, push, open a PR or remove a clone. Check the approved scope for each action. Do not run creation, publishing or cleanup helpers merely to track a project.

For an explicit `--offload`, verify the exact tracked incubate symlink and its target, unlink only that link, and verify the checkout remains. Do not follow the link to delete files.

When both modes track the same slug, pass the mode explicitly: `bun <installed-skill-root>/scripts/offload.ts owner/repo incubate`. A study offload uses `learn` instead. Listing or collecting a manifest never requests offload.

### find [query]

Search for a project across tracked learn repos, tracked incubate repos, and canonical ghq clones.

Do not dump raw shell output directly. Read the results and render them as a compact markdown table.

**Output format:**

```markdown
| Scope | Project | Target |
|-------|---------|--------|
| learn | owner/repo | /absolute/path |
| incubate | owner/repo | /absolute/path |
| ghq | github.com/owner/repo | /absolute/path |
```

If there are no matches, print: `No matching projects found.`

### list

Show tracked learn and incubate projects only.

Do not paste raw shell output directly. Always render the final answer in two sections with stable formatting.

### Required Output Shape

1. `## 📚 Learn`
2. `## 🌱 Incubate`

For `Learn` and `Incubate`, render markdown tables with this schema:

```markdown
| Project | Target | Status |
|---------|--------|--------|
| owner/repo | /absolute/path | ✅ ok |
| owner/repo | /absolute/path | ⚠️ broken |
```

- `Project` = tracked repo slug
- `Target` = resolved symlink target
- `Status` = `✅ ok` if the target exists, `⚠️ broken` if the symlink is broken

If a section has no entries, print `(none)` under that section instead of a table.

### Discovery Rules

When listing learned projects, discover repo entries by walking exactly this shape:

```text
$LEARN_DIR/<owner>/<repo>/origin
```

- Treat every `origin` symlink or directory at depth three under `$LEARN_DIR` as one learned project.
- Derive `Project` from the two path segments immediately before `origin`: `<owner>/<repo>`.
- Do not compare `origin.parent.parent` directly to `$LEARN_DIR`; that misses valid entries because `origin.parent.parent` is `$LEARN_DIR/<owner>`.
- If `$LEARN_DIR/.origins` exists, use it only as a secondary cross-check, not as the sole source of truth.

When listing incubated projects, discover entries by walking exactly this shape:

```text
$INCUBATE_DIR/<owner>/<repo>
```

- Treat every repo path at depth two under `$INCUBATE_DIR` as one incubated project.
- Derive `Project` from the two path segments under `$INCUBATE_DIR`: `<owner>/<repo>`.

After the sections, if any broken symlinks exist, print:

```markdown
## ⚠️ Broken Links

- owner/repo -> /missing/target
```

## Directory Structure

```
.agent-state/
├── learn/
│   ├── .origins
│   └── owner/
│       └── repo/
│           └── origin -> ~/ghq/.../github.com/owner/repo
└── incubate/
    └── owner/
        └── repo -> ~/ghq/.../github.com/owner/repo
```

## Health Check

When listing, verify links are valid.

- Learn repo is healthy when `.agent-state/learn/<owner>/<repo>/origin` resolves.
- Incubate repo is healthy when `.agent-state/incubate/<owner>/<repo>` resolves.

Report broken links without changing them. On an explicit restore request verify the intended target before repairing a link; never replace an unrelated path.

## Examples

- “Where is the checkout?” → find it without fetching or changing links.
- “Track owner/repo for study” → link it under `learn` and report the resolved source.
- “Prepare owner/repo for a quick README fix” → incubate, confirm the existing checkout state, and limit work to the requested change.

## Notes

- `list` is not `learn`-only. It must include `incubate` unless scoped.
- If a repo is tracked in both modes, preserve both entries.
- If you cannot rely on an executable helper script, perform the lookup directly from the tracked directories above.
