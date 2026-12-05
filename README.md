# mahiro-skills

Mahiro's packaged agent skills for OpenCode, Claude Code, Cursor, Antigravity CLI (Agy), Codex, Letta Code, and Pi, plus target-native command entrypoints where supported.

`mahiro-skills` is a repo-managed skill bundle plus a private Bun CLI/TUI for previewing, installing, uninstalling, listing, and checking agent integrations. It installs from this repository's contents; it is not an npm-published binary package.

The bundle makes the same workflows available across supported agents: project tracking, repo learning, session recap, retrospectives, direct CLI lanes, docs bootstrapping, research, video learning, character/IP creation and adaptation, motion design, and web asset workflows.

## Contents

- [Install](#install)
- [Use](#use)
- [Skills](#skills)
- [Bundles](#bundles)
- [Runtime prerequisites](#runtime-prerequisites)
- [Repo map](#repo-map)
- [Maintainer notes](#maintainer-notes)
- [Source of truth](#source-of-truth)

## Install

### Quick local install

From a local checkout:

```bash
bun ./src/cli.ts install --agent opencode --scope local
```

Install selected skills instead of the default bundle:

```bash
bun ./src/cli.ts install project recap --agent opencode --scope local
```

Preview before writing:

```bash
bun ./src/cli.ts plan --agent opencode --scope local
```

The canonical catalog is default-or-absent: every packaged skill and paired command belongs to the default bundle. Removed workflows can be recovered from Git history instead of remaining as dormant opt-in inventory.

### Tagged install without keeping a clone

```bash
curl -fsSL https://raw.githubusercontent.com/mahirocoko/mahiro-skills/main/install.sh | bash -s -- --version v0.1.156 -- --agent opencode --scope global
```

Selected skill through the same path:

```bash
curl -fsSL https://raw.githubusercontent.com/mahirocoko/mahiro-skills/main/install.sh | bash -s -- --version v0.1.156 -- project --agent opencode --scope local
```

### Standard Agent Skills compatibility

Install through the open `skills` CLI when you only need portable Agent Skills:

```bash
npx skills add mahirocoko/mahiro-skills
npx skills add mahirocoko/mahiro-skills --skill recap
```

This compatibility path installs each selected `SKILL.md` and its supporting files. It does not install this repo's adapter-specific slash-command wrappers, receipts, status-aware updates, doctor checks, or managed uninstall flow. Use the Bun CLI or tagged installer above when you need those full integrations.

For a project-local Letta Code-compatible copy under `.agents/skills/` without interactive prompts:

```bash
npx skills add mahirocoko/mahiro-skills --skill recap --agent universal --copy --yes
```

### Interactive TUI

```bash
bun ./src/cli.ts
```

In an interactive terminal at least `72x18`, the default command opens the persistent full-screen Skill Manager. Its flow is `Target → Action → Skills → Review → Result`. Choose All agents or a custom multi-agent set, one scope, and Install/Update/Uninstall/Inspect, then review the exact per-agent plan before any write. Scope defaults to `global`; an explicit `--scope local` remains authoritative. Inspect stays read-only from Skills detail.

Primary keys are visible on every screen: `↑/↓` focus, `Space` select or acknowledge, `Enter` continue, `Esc` back (or clear a query first), and `Ctrl+C` exit. Skills starts with a visible **Select all eligible** row that toggles every actionable item in the current filter. No mnemonic action key is required. Review defaults to a compact per-agent summary with confirmations at the top; one `Space` explicitly confirms every required acknowledgement in the selected batch, while `D` reveals exact paths, skips, and adapter warnings. Review remains non-destructive until Enter and explains sequential execution without whole-batch rollback. Result keeps per-agent receipt evidence and marks later agents Not attempted after the first thrown failure.

Status is evidence-based rather than guessed: `current`, `outdated`, `modified`, `missing`, and `legacy` distinguish source updates, local target drift, missing targets, and older receipts that predate fingerprints. Unreadable receipts are shown as unknown; any unreadable selected agent blocks the batch until the target selection is corrected.

Use `bun ./src/cli.ts guided` for the prompt-by-prompt compatibility wizard. Explicit `tui --mode ...`, non-interactive execution, small terminals, and `TERM=dumb` retain the guided direct/guided contracts; a small interactive launch prints one concise size message before falling back.

### Installer truth

- Installer prerequisites: `bun`, `git`, `bash`, and `curl` for remote install.
- If `MAHIRO_SKILLS_REPO_ROOT` is set, `install.sh` installs from that checkout directly.
- Otherwise `install.sh` clones the requested repo ref into a temp directory, runs `bun ./src/cli.ts install ...`, then removes the temp clone.
- Local installs preserve the caller working directory as the install target unless `MAHIRO_SKILLS_CWD` is explicitly set.
- Pi global installs honor `PI_CODING_AGENT_DIR` as the exact agent config root before falling back to `${MAHIRO_SKILLS_HOME:-$HOME}/.pi/agent`; local Pi installs always target the selected project's `.pi` root.
- The Pi adapter installs Agent Skills only, invoked through native `/skill:<name>`; it generates no commands, extensions, or prompt aliases. Command-only items are skipped explicitly. Install/update retires old receipt-managed aliases only when their v2 installed hashes match; modified, unverified, symlinked, and unrelated files remain untouched with warnings. The next receipt retains all selected skills but no commands, so this cleanup is one-time. Installed Pi skill frontmatter omits unsupported `trigger`. It does not install the `pi` executable, create a PATH launcher, or configure a provider. Running Pi requires a separately working `pi` command or explicit wrapper.
- The `agy` adapter is the only Google CLI-family install target. It installs self-contained namespaced skills as `/mh-*` under `~/.gemini/config/skills/` globally or `.agents/skills/` locally and never installs an unprefixed skill copy.
- When an Agy install finds a v2 receipt from the retired Gemini CLI adapter, it removes only unchanged receipt-managed canonical skills and TOML commands. Modified or invalid targets are preserved with a warning; unrelated `~/.gemini/skills` content is never touched.
- Installed markdown descriptions are prefixed at install time with `Mahiro Skill | ` while source markdown in the repo stays unchanged.
- Packaged skill copies omit `__pycache__` directory trees and `.pyc`/`.pyo` files at every depth. Source fingerprints use that same payload policy; installed fingerprints still cover the actual complete installed tree so local drift is not hidden. Other assets, executable bits, command wrappers and adapter transforms are preserved.

## Use

Supported v0 commands: `plan`, `install`, `uninstall`, `list`, `doctor`, `audit`, `manifest`, `search`, `gaps`, `new`, `tui`, and `guided`.

Supported v0 adapters: `opencode`, `claude-code`, `cursor`, `agy`, `codex`, `letta-code`, and `pi`.

Current workflow highlights:

- **Step-first full-screen Skill Manager plus guided compatibility flow** — `bun ./src/cli.ts` runs `Target → Action → Skills → Review → Result` with compact batch review, optional exact safety details, per-agent mixed-state detail, and sequential result evidence. `guided` and explicit `--mode` calls preserve the prompt-based and non-interactive automation contracts.
- **Context-contract audits** — `/auditing-context-contracts` maps current, generated, historical, and transient text owners; checks material claims against source/runtime evidence; locates explicitly retired claims with a read-only deterministic scanner; and keeps keyword coverage distinct from semantic, browser, rendered, and human proof.
- **Fable orchestration** — `/fable` escalates hard, ambiguous, cross-system, or repeatedly failing work into an evidence-driven mission with falsifiable hypotheses, adaptive specialist lanes, bounded retries, checkpoints, and fresh verification. It is a workflow mode, not Cursor Fable model selection.
- **Direct CLI lanes** — `/direct-cli` keeps Cursor, Antigravity, and Codex watchable and terminal-first. It tries a validated HC caller, a healthy compatible legacy Herdr pane, an exact live Orca caller plus tracked current path, then tmux.
  - A visible HC Tab uses an explicit Space; otherwise, a unique exact target-checkout Space; otherwise, the caller-terminal Space—never the app's current focus.
  - Single-lane work remains the default for narrow implementation or recovery. Long named-agent legacy Herdr jobs require exact parent-pane receipt proof and callback-primary routing; supervised Orca DAG/ask/reply work stays with Orca's orchestration skill.
- **Herdr workspace ownership** — `/herdr-cli` organizes Spaces/Tabs/Panes, runs authorized apps and dev servers in visible foreground terminals rather than hidden background shells, associates explicitly authorized Git worktrees, transfers full project ownership, and coordinates visible prerequisites. It does not duplicate direct-cli callbacks or treat native attention as accepted output.
  - Reuse matching running services; group related services in Panes only within the requested topology. New app Spaces or Tabs may show immediately, so do not promise no-focus creation.
  - A new Tab targets an explicit Space; otherwise, a unique exact project/checkout Space; otherwise, the caller-terminal Space from `herdr-app ls`; `herdr-app status.space` is only focus state unless the human explicitly requests that Space.
  - Names, folders, and HC labels do not prove placement. Verify occupants, foreground cwd, and `herdr-app ls`.
  - `herdr-app` owns visible topology; `hc` owns terminal execution and lifecycle. The Git/executor owner supplies the exact path of an explicitly authorized existing checkout for folder association. No native app Git-worktree create/open API is proven; never create a duplicate checkout to repair missing Space association. Opening a Space does not move the current agent process.
  - Load the installed `herdr-app` and `hc` guides. Legacy `herdr` remains a separate fallback; never mix its IDs with current-generation IDs.
- **Multi-lane direct jobs** — one job can use named HC child terminals, one receipt-bound Orca tab, one legacy Herdr tab, or one tmux session with a lane registry, explicit write policy, role fanout, or backend-specific same-prompt fanout.
- **Character/IP creation and adaptation** — `/creating-character-ip` creates simple independent character directions when no identity exists, or preserves one human-selected character through direct reference edits of composition, crop, scale, posture, or target-surface fit. Explore and Adapt remain separated by a human visual lock.
- **Repo-local doctrine tooling** — docs/rules skills preserve repo-local evidence first, then layer Mahiro-style guidance only as fallback or preferred direction.

Common commands:

```bash
# Open the TUI
bun ./src/cli.ts

# Plan or install the default bundle locally
bun ./src/cli.ts plan --agent opencode --scope local
bun ./src/cli.ts install --agent opencode --scope local

# Install selected skills for multiple agents
bun ./src/cli.ts install project --agent cursor,agy,letta-code,pi --scope local

# Uninstall selected skills from one agent, or from all agents in a scope
bun ./src/cli.ts uninstall project --agent cursor --scope local
bun ./src/cli.ts uninstall --agent all --scope local

# Check installed files
bun ./src/cli.ts doctor --agent opencode --scope local

# Audit actual Letta Skill tool calls from local transcripts (read-only)
bun ./src/cli.ts audit --allow-transcript-read --transcript-file "/absolute/selected-conversation/messages.jsonl" --agent-id "$AGENT_ID" --start-date 2026-06-01

# Inspect the source skill catalog for agents/tooling
bun ./src/cli.ts manifest --json
bun ./src/cli.ts search project --json
bun ./src/cli.ts gaps --json

# Scaffold a new skill from the authoring template
bun ./src/cli.ts new my-skill --copy-template --json

# Install Agent Skills for Letta Code
bun ./src/cli.ts install project --agent letta-code --scope local

# Install Agent Skills for Pi; Pi exposes them as /skill:<name>
bun ./src/cli.ts install project --agent pi --scope local

# Install namespaced Agy skills; Agy exposes them as /mh-<name>
bun ./src/cli.ts install project --agent agy --scope local

# Target an isolated/global Pi configuration explicitly
PI_CODING_AGENT_DIR="$HOME/.9router-free/pi-pilot/home/.pi/agent" \
  bun ./src/cli.ts install --agent pi --scope global
```

More detail lives in:

- CLI spec v0: [`docs/cli/spec-v0.md`](./docs/cli/spec-v0.md)
- CLI test matrix v0: [`docs/cli/test-matrix-v0.md`](./docs/cli/test-matrix-v0.md)
- Adapter compatibility matrix: [`docs/cli/adapter-compatibility-matrix-v0.md`](./docs/cli/adapter-compatibility-matrix-v0.md)
- Adapter implementation plan: [`docs/cli/adapter-implementation-plan-v0.md`](./docs/cli/adapter-implementation-plan-v0.md)

## Skills

Runtime inventory is defined by [`.claude-plugin/marketplace.json`](./.claude-plugin/marketplace.json). Agent-facing discovery notes live in [`skills/llms.txt`](./skills/llms.txt).

| Skill | Command | Use when |
| --- | --- | --- |
| `asset-designer` | `/asset-designer` | You need a website asset plan, Agy/Gemini-first dicut workflow with explicit Codex fallback, layer split, or production-ready asset pack. |
| `auditing-context-contracts` | `/auditing-context-contracts` | APIs, routes, packages, capabilities, ownership, generated prose, comments, agent-state, or historical records may disagree with current source/runtime truth and need an evidence-backed audit or authorized repair. |
| `codex-asset-production` | `/codex-asset-production` | You need Codex imagegen/source-art, Codex-specific provenance, or an explicit Codex dicut fallback/A-B after the asset-designer route. |
| `control-room-goals` | `/control-room-goals` | You explicitly request structured Goal Mode, its DoD/evidence gates or handoff/reset. Task-backed work keeps its brief in the task; execution alone does not create a Goal. |
| `creating-character-ip` | `/creating-character-ip` | You need to create a simple mascot/character IP, preserve the same human-selected generated character, move it to another corner, or recompose it for an app icon, avatar, sticker, or layout without silently redesigning it. |
| `direct-cli` | `/direct-cli` | You need watchable interactive Cursor, Antigravity, or Codex terminal lanes through auto-selected HC/legacy Herdr/Orca/tmux backends, including multi-lane fanout or detached legacy Herdr result collection where the lane has named-agent lifecycle. |
| `fable` | `/fable` | You explicitly want Fable-style work, static checks disagree with required runtime behavior, the same hypothesis failed twice, or at least two hard-task signals justify bounded hypotheses, adaptive lanes, and fresh verification—not Cursor Fable model selection. |
| `forward` | `/forward` | You are wrapping work forward for the next session. |
| `gemini` | `/gemini` | You need to control Gemini via MQTT WebSocket. |
| `herdr-cli` | `/herdr-cli` | You want authorized app/dev-server startup in visible Herdr terminals, explicit Space/Tab/Pane organization, explicitly authorized existing-checkout association (Git/executor owner creates worktrees), full project ownership handoff, visible cross-Space coordination or truthful native workspace presentation—not temporary executor/callback work. |
| `learn` | `/learn` | You want to study a repository with parallel agents. |
| `mac-calendar-booking` | `/mac-calendar-booking` | You need to add a confirmed event to macOS Calendar safely. |
| `mahiro-docs-rules-init` | `/mahiro-docs-rules-init` | A repo needs AGENTS.md and Mahiro-style docs bootstrapping. |
| `mahiro-go-style` | `/mahiro-go-style` | You need repo-first Go guidance for APIs, persistence, workers, runtime, or review, or a [worked Go project guide](skills/mahiro-go-style/PROJECT-GUIDE.md). |
| `mahiro-guidance-refine` | `/mahiro-guidance-refine` | You need to turn session feedback into approved docs, rules, or style guidance updates. |
| `mahiro-style` | `/mahiro-style` | You need Mahiro's cross-repo code style doctrine. |
| `mahiro-unslop` | `/mahiro-unslop` | Draft personal-use unslop/anti-slop audit and cleanup for generic AI UI/design, prose, interface copy, or code; preserves product character, meaning and behavior. Not for ordinary implementation. |
| `motion-design` | `/motion-design` | You explicitly need a UI/product motion brief, motion personality or tokens, timing/easing/spring/stagger decisions, choreography, interaction-state motion, reduced-motion planning, or rendered motion audit—not ordinary frontend work or game VFX. |
| `project` | `/project` | You need to learn, incubate, find, or list tracked repos. |
| `recap` | `/recap` | You need session orientation, current focus, or status. |
| `working-tasks` | `/working-tasks` | You work or resume agreed Herdr Tasks issues on a verified local store, maintain the board for the human, and verify completion without automatically creating a Goal. |
| `review-comment` | `/review-comment` | You need concise Mahiro-voice PR review comments; simulation stays read-only, pending review creation needs an explicit request, and submission needs separate approval. |
| `rrr` | `/rrr` | You need a retrospective, with an optional gated non-canonical reference learning when a transferable decision exists. |
| `skill-doctor` | `/skill-doctor` | You want independent evidence-backed diagnosis of an explicitly selected conversation using four preserved Warp rubrics; Letta-first scoped collection, no automatic edits or all-history scan. |
| `studying-codrops` | `/studying-codrops` | You explicitly want to map or learn from Codrops/Tympanus articles, demos, source repos, showcases, case studies, spotlights, or archives without treating Codrops as a universal frontend style. |
| `web-asset-prompts` | `/web-asset-prompts` | You need production-ready image-generation prompts for real website assets. |
| `watch` | `/watch` | You want Gemini transcription plus local captions and learning-note capture for a YouTube video. |

## Bundles

| Bundle | Install | Use |
| --- | --- | --- |
| Orientation | `bun ./src/cli.ts install recap rrr forward --agent opencode --scope local` | `/recap --now`, `/rrr`, `/forward` |
| Project tracking | `bun ./src/cli.ts install project learn --agent opencode --scope local` | `/project learn`, `/project incubate`, `/learn` |
| Repo doctrine | `bun ./src/cli.ts install auditing-context-contracts mahiro-docs-rules-init mahiro-guidance-refine mahiro-style --agent opencode --scope local` | Audit active context contracts, bootstrap docs, refine guidance from feedback, and apply the Mahiro style lens |
| PR review writing | `bun ./src/cli.ts install review-comment --agent cursor --scope global` | Draft line-anchored comments; post a pending review only on explicit request |
| Direct execution | `bun ./src/cli.ts install direct-cli watch --agent opencode --scope local` | Cursor, Antigravity, Codex, supported multi-pane fanout, transcript lanes |
| Herdr workspaces | `bun ./src/cli.ts install herdr-cli direct-cli --agent opencode --scope local` | Space organization and full ownership handoff; temporary executor work remains direct-cli-owned |
| Hard-task orchestration | `bun ./src/cli.ts install fable control-room-goals direct-cli recap rrr --agent opencode --scope local` | Mission/DoD framing, causal hypotheses, adaptive lanes, bounded retries, fresh verification, and durable closeout |
| Creative web study | `bun ./src/cli.ts install studying-codrops learn --agent opencode --scope local` | Codrops evidence study and linked source-repo exploration |
| Motion design | `bun ./src/cli.ts install motion-design studying-codrops --agent opencode --scope local` | Explicit product-motion systems and audits with optional Codrops evidence |
| Character IP | `bun ./src/cli.ts install creating-character-ip --agent opencode --scope local` | Create a simple character identity or preserve one selected character through controlled reference edits and a human visual gate |
| Web assets | `bun ./src/cli.ts install web-asset-prompts asset-designer codex-asset-production --agent opencode --scope local` | Asset packs, image prompts, Agy/Gemini-first dicut, explicit Codex source/fallback lanes, and bounded QA |
| Multi-agent install | `bun ./src/cli.ts install project --agent cursor,agy,letta-code,pi --scope local` | Install one skill across adapters |

## Runtime prerequisites

| Workflow | Extra runtime tools |
| --- | --- |
| `project`, `learn` | `ghq`, `git`, GitHub network access |
| `herdr-cli` | A validated HC caller and current herdr-app/hc guides. `herdr-app ls`/`status`/`commands` provide read-only discovery; never bare app. HC terminal addresses are not app pane IDs. Legacy fallback alone requires `HERDR_ENV=1` and installed `herdr --skill` with its own compatible runtime. Metadata/schema support does not prove rendered presentation; no browser/DAG/inbox service is supplied. |
| `direct-cli` | Cursor CLI, Antigravity CLI (`agy`), and/or Codex CLI plus HC, legacy Herdr, Orca, or tmux. Auto validates HC current holder/core and exact live caller first (hc canonical; herdr-core compatibility alias normalized to hc), then legacy Herdr only from a healthy compatible managed pane, then Orca only from an exact live caller-terminal receipt plus a tracked current path; otherwise tmux is required. Direct Orca lanes use terminal receipts and defer supervised DAG/ask/reply work to Orca orchestration. HC uses unique named interactive child terminals with exact target cwd, returned address/parent receipts, hc wait/read readiness and Codex --no-daemon. Core does not arrange windows or guarantee visible placement; herdr-app owns that. HC detach is rejected; cleanup revalidates exact job-created identity after accepted work or explicit cleanup. Multi-pane jobs use HC child terminals, one receipt-bound Orca tab, named legacy Herdr tab, or tmux session. Detached named-agent jobs remain legacy-Herdr-only and callback-primary after exact parent-pane receipt capture, with mode-0600 bounded messages/results, explicit receive/retry/audit, a lifecycle guard that requires observed work plus stable termination, one-shot silence deadlines, and exact-parent synchronous recovery after completed dispatch that defers terminalization while work or callback evidence remains active. Named peers wake through `agent.prompt`; the exact parent Letta pane wakes through one atomic metadata-only `pane.run` because it is not a named Herdr agent. Accepted transport is not receipt/proof and there is no tmux fallback. For Agy, prefer foreground-verified stable `--model` slugs, reject fallback warnings/model mismatches, and use `--prompt-interactive` for fresh multiline prompts. |
| `gemini`, `watch` | Gemini web/runtime setup; some flows use browser/MQTT extension support |
| `watch` | YouTube access; transcript availability varies by video |
| `creating-character-ip` | An image-generation provider; Adapt additionally requires direct reference-image input and a transferable local source file |
| `rrr`, `recap`, `forward` | Repo-local `.agent-state` conventions |
| `studying-codrops` | Public Codrops/Tympanus pages and APIs; optional browser automation and GitHub access for live demo/source evidence. Generated metadata stays session-only unless project retention is explicitly approved. |

## Separate global skill manager (local pilot)

`bun run skills:global` opens a separate interactive TUI (TTY at least 72×18) from the `mahiro-skills` bundle CLI. It manages **external, official-CLI-installed global skills** under `~/.agents/skills/` and can link selected skills into Letta Code's `~/.letta/skills/` and Agy's `~/.gemini/antigravity-cli/skills/`. It does not install this repository's default bundle or change its receipts. The list immediately shows local ownership, Letta link, Agy link, and whether a source is missing; update status stays **Not checked** until requested. Use **s check all** once to inspect every installed skill (not just search results), with per-row progress, available/current/blocked outcomes, and cached results. This performs read-only file and upstream checks, never a skill install or receipt write; Esc stops after the current check, and s again refreshes results. After checking, use **u update all** to review every currently checked skill marked **Update available** and update the whole set after one y/N confirmation. Current, blocked, unchecked, and failed-inspection skills are skipped; one failed update does not prevent the remaining reviewed skills from being attempted. Use ↑/↓ or j/k to select, Enter for a selected skill's details, / to search, i to install from GitHub, l to link, x to unlink, d to remove a verified official-lock skill, and q to quit. Merely opening or moving in the list never hashes files or checks the network. Details show the source, file health, upstream status, Letta link, Agy link, and one next action; only valid secondary actions appear there (`l` link, `x` unlink a manager-owned link, or `d` uninstall an unchanged skill with verified GitHub lock provenance). Esc returns to the list.

Selecting **Update** for one skill, or **u update all** for the checked available set, shows one Review of every planned change before a single y/N confirmation. Long reviews keep the confirmation visible and support ↑/↓ scrolling; long batch-failure results keep their navigation visible and can be scrolled the same way. An existing skill with an exact, unpinned official GitHub lock match is recorded for **updates only** and then updated in that one flow; its original install and any pre-existing Letta link stay external, while a link this manager already owns remains manager-owned. When there is **no official lock**, Enter requests a GitHub default-branch skill-folder URL (or conventional `owner/repo`), checks at most 20 recent folder commits for an exact whole-tree match **without writing**, then offers the same Review. A version already current can remember its source without reinstalling. Missing provenance, local edits, pinned refs, another occupant at the Letta or Agy path, or unverifiable upstream blocks Update rather than offering a risky confirmation.

Even after Review, the manager rechecks files, source and links before each write. If recording the source succeeds but the official update fails, the result says the skill is now tracked but not updated; it does not pretend to roll back. The TUI buffers split arrow keys; a standalone Esc does not quit the list, and `NO_COLOR` disables status colors. The lower-level `check`, `adopt`, and `recover` CLI commands remain available for explicit automation.

```bash
bun run skills:global                             # interactive TUI
bun run skills:global list
bun run skills:global check [name]                  # read-only upstream folder-hash check
bun run skills:global install owner/repo skill-name # official skills add + Letta and Agy links
bun run skills:global adopt skill-name              # verify existing install, allow update only
bun run skills:global recover skill-name 'https://github.com/owner/repo/tree/main/skills/skill-name'
bun run skills:global link skill-name               # existing canonical skill, link only
bun run skills:global update skill-name             # explicit, manager-installed or update-only tracked skill
bun run skills:global uninstall skill-name          # verified official-lock skill; manager-owned links only
bun run skills:global uninstall skill-name --include-existing-links # also remove exact existing Letta/Agy symlinks
bun run skills:global recover-uninstall skill-name  # restore an interrupted uninstall from its journal
bun run skills:global unlink skill-name             # remove its owned Letta and Agy links
```

The official `skills` CLI owns GitHub acquisition and writes global `.skill-lock.json` provenance during installation and update; this manager's separate receipt at `~/.agents/mahiro-global-skill-manager.json` records which installs, Letta links, and Agy links **it** owns. `install` targets the official CLI's `cline` adapter so its canonical global copy lands in `~/.agents/skills/`; it then links that exact directory into Letta and into `~/.gemini/antigravity-cli/skills/`. A pre-existing canonical skill, Letta path, or unowned Letta link is never overwritten. An Agy path that is not already an exact symlink to that canonical skill is refused. `link` records an exact existing Agy symlink without replacing it, and creates one when the slot is empty. An existing Letta link that this manager does not own stays unowned; `link` still adds the Agy link. `unlink` only removes links recorded as manager-owned; verified external or adopted skills can instead be uninstalled after a separate explicit confirmation naming each exact existing link.

`check` compares each GitHub-locked skill's recorded 40-character **skill-folder tree hash** with the same folder in the upstream GitHub tree, not the whole repository commit. Missing/unsupported provenance, unavailable API, truncated tree and moved skill paths report `unknown`, not “up to date.” `update` only runs after an explicit request and a verified `available` result. It refuses if the canonical installed directory differs from its manager-recorded snapshot, preserving local edits. It uses a scoped official `skills add` rather than the official bulk `skills update -g` path, which may install to unrelated agent roots. Non-GitHub and pinned-ref updates are not automatic. For `uninstall`, the manager checks the official GitHub lock and unchanged canonical skill, then removes **only that canonical folder, its lock entry, and confirmed exact Letta/Agy links** in a guarded transaction. This applies to manager-installed and external official-lock skills; lockless and modified skills remain blocked. External links are named in the TUI confirmation or require `--include-existing-links` on the CLI. An independent same-name copy in another agent root is preserved; any link to the canonical folder in checked other roots blocks removal. The transaction retains a private recovery journal until cleanup; if interrupted, use `recover-uninstall` after inspecting the reported paths. If the staged payload was partly deleted, recovery stops for manual inspection rather than reconstructing it. Do not run another manager or official CLI against the same global root during uninstall; there is no shared cross-process lock, and a custom `XDG_STATE_HOME` is rejected for removal. This path intentionally does not call official `skills remove`: scoped official removal can report success while keeping the shared canonical folder and lock, while broad removal risks deleting independent copies. Arbitrary custom roots outside the checked locations cannot be discovered reliably; inspect such links before an explicit uninstall.

Install and update require the official CLI: set `SKILLS_CLI_BIN` to an installed `skills` binary or allow `npx --yes skills` to resolve it. `check` may use `GITHUB_TOKEN` or `GH_TOKEN` for API rate limits; tokens are not stored. Neither listing nor checking runs an installer. Tests exercise a disposable HOME and an official-CLI compatibility smoke; these do not establish that uninstall has been exercised on a live installation. Inspect the exact canonical/link paths and lock provenance before managing important skills. This command does not add external skills to the default bundle.

## Repo map

- `skills/<name>/...` — packaged skills and helper resources
- `skills/llms.txt` — compact skill discovery index for agents and humans
- `commands/<name>.md` — slash-command wrappers for command-capable adapters
- Agy local installs copy transformed, self-contained skills to `.agents/skills/mh-<name>/`; global installs use `~/.gemini/config/skills/mh-<name>/`. The installed frontmatter name is `mh-<name>`, model invocation is disabled on the alias, and any source `disable-slash-command` flag is removed so Agy registers `/mh-<name>`.
- Letta Code local installs use `.agents/skills/<name>/`; global installs use `~/.letta/skills/<name>/`
- Pi local installs use `.pi/skills/<name>/`; global installs use `${PI_CODING_AGENT_DIR:-~/.pi/agent}/skills/<name>/`. Pi exposes skills through native `/skill:<name>` only; no command aliases are generated.
- `examples/` — runnable or copyable workflow examples for the CLI/TUI surface
- `template/SKILL.md.template` — authoring-only starter that `new --copy-template` materializes as `SKILL.md`; the non-canonical filename prevents external Agent Skills discovery from treating the scaffold as installable
- `.claude-plugin/marketplace.json` — default bundle metadata
- `bun ./src/cli.ts manifest --json` — machine-readable source catalog for skills, command coverage, bundle membership, and inventory gaps
- `bun ./src/cli.ts audit --allow-transcript-read --transcript-file <absolute messages.jsonl|transcript.jsonl> [--transcript-file <another-file>] [--agent-id <id>] [--start-date <ISO>] [--end-date <ISO>]` — consented usage analysis of exact selected transcript files, never installer status. Hard limits are 100 files / 10 MiB total; directories, leaf symlinks, unrelated filenames and duplicate paths are rejected. It reads selected JSONL content but returns only counts, metadata and warnings—not transcript prose. Agent/date filters affect results, not which files are read. No recursive HOME fallback; the old directory flag is rejected. Use `audit --help` for scope details, `list --agent <adapter> --scope <scope>` for exact receipt status, and `plan <skill...> --agent <adapter> --scope <scope>` for install preview.
- `bun ./src/cli.ts gaps --json` — read-only authoring check for missing skill files, stale bundle references, and command/skill mismatches
- `bun ./src/cli.ts new my-skill --copy-template --json` — copy the starter `template/` into `skills/my-skill/` and report manual bundle/command/index follow-up work
- `docs/authoring/` — maintainer notes for release, path, inventory, and skill-writing conventions
- `docs/cli/` — CLI spec and acceptance matrix
- `src/` and `test/` — Bun + TypeScript CLI implementation and tests

For the Gemini extension subtree, see [`skills/gemini/extension/README.md`](./skills/gemini/extension/README.md).

## Maintainer notes

Start here when changing the repo rather than installing from it:

- Release and path conventions: [`docs/authoring/release-and-path-conventions.md`](./docs/authoring/release-and-path-conventions.md)
- Skill pattern adaptation: [`docs/authoring/skill-pattern-adaptation-phase-a.md`](./docs/authoring/skill-pattern-adaptation-phase-a.md)
- Human-readable skill writing: [`docs/authoring/human-readable-skill-writing.md`](./docs/authoring/human-readable-skill-writing.md)
- Docs bootstrap and review workflow: [`docs/authoring/mahiro-docs-rules-init-and-style-workflow.md`](./docs/authoring/mahiro-docs-rules-init-and-style-workflow.md)
- Verification and knowledge freshness: [`docs/authoring/verification-and-knowledge-freshness.md`](./docs/authoring/verification-and-knowledge-freshness.md)

Packaging facts to preserve:

- Source content is copied from the repo layout and treated as the canonical package source.
- The installer rewrites staged installed markdown descriptions without mutating repo source. The Agy adapter additionally rewrites only the staged alias frontmatter needed for the `mh-<name>` slash identity and user-only invocation contract.
- Skills that read or write local `.agent-state` data should resolve `REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"` first, then default `AGENT_STATE_DIR` to `$REPO_ROOT/.agent-state` unless the human overrides it.
- The `gemini` skill remains the heaviest subtree and is still treated as an opaque copied tree.

## Source of truth

- `skills/` is the source of truth for packaged agent behavior.
- `commands/` are compatibility wrappers for non-Gemini slash-command entrypoints.
- CLI v0 targets `opencode`, `claude-code`, `cursor`, `agy`, `codex`, `letta-code`, and `pi` for packaged skill installs. Agy, Letta Code, and Pi do not copy command-wrapper artifacts: Agy registers only namespaced skill aliases as `/mh-<name>`; Pi exposes discovered Agent Skills through native `/skill:<name>` only. Old Pi receipt-managed aliases are removed once only when their installed fingerprint still matches; modified or unverified files are preserved with warnings.
- Gemini extension assets are still copied as packaged subtree content, not modeled as a full extension setup flow.
- Prefer the source files in this repository and tagged releases over installed copies. Installed copies are useful evidence when debugging drift, but they are not the canonical authoring surface.
