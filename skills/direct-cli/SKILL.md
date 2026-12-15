---
name: direct-cli
description: Runs watchable Cursor, Antigravity, and Codex lanes through HC, legacy Herdr, Orca, or tmux. Use for an interactive external CLI session, model and effort selection, current-worktree follow-up, or recovery. Not for host delegation or thread handoffs.
---

# /direct-cli - Direct CLI Playbook

**T3-first for orchestration.** In T3 Code, use the host's native delegation route for a requested worker and its thread tools for an explicit thread handoff. Check available providers and honor the selected route. If unavailable, report it; never silently open an external CLI instead. A thread is not a terminal backend.

Use this skill when the requested outcome is an interactive external Cursor, Antigravity or Codex CLI session. Only then select the terminal backend below. Browser inspection follows its own host rules.

## When to Use

- You want a fresh executor session without wrapper state
- You want direct pane visibility into prompts, thinking, approval blocking, and errors
- You want narrow follow-up work on the current worktree
- You need a recovery playbook for stuck or unhealthy direct CLI lanes

## Operating Model

- Mahiro Code / the main agent stays the conversation owner
- Cursor CLI, Antigravity CLI, or Codex CLI acts as the direct executor
- The selected backend's exact terminal or pane output is treated as the nearest source of execution truth
- Use one interactive executor per request. Keep scheduling and result ownership with the host.
- For asset work, use `asset-designer` as the front-door workflow. This skill only runs the external CLI.

## Backend Selection

- Accept `--backend auto|hc|herdr-core|orca|herdr|tmux`; omitting it is equivalent to `--backend auto`.
- Accept `--focus` or `--no-focus`; default to `--no-focus` so an Orca or Herdr lane does not steal the user's current tab. Treat `--focus` as an explicit opt-in for reveal, never as destination selection: a visible Herdr Tab belongs in an explicit Space, the target checkout's exact Space, or the caller's own Space—not whichever Space the app currently focuses.
- `auto` first selects HC only with `HC_TERMINAL_ID`, a current holder/core from the chosen executable's `server status --json`, and `get "$HC_TERMINAL_ID" --json` returning that exact address with `state=live`. `hc` is canonical; `herdr-core` is its compatibility executable, not legacy `herdr`. Resolve `hc` first and normalize either to `backend=hc`. Caller cwd is identity evidence, not the task target: set `TARGET_CWD="$(pwd -P)"` separately. If HC fails, select legacy Herdr only when the packaged selector validates `herdr` on `PATH`, `HERDR_ENV=1`, `HERDR_PANE_ID` resolving to a live pane, and a running compatible server. If Herdr fails, select Orca only with `orca` on `PATH`; non-empty `ORCA_TERMINAL_HANDLE`, `ORCA_WORKTREE_ID`, `ORCA_TAB_ID`, and `ORCA_PANE_KEY`; a ready connected runtime; an exact live writable non-orphaned caller terminal matching handle/worktree/tab/pane; and a non-archived Orca worktree whose real path matches the current `pwd -P`. Otherwise select tmux only if available; fail before mutation when all four fail.
- Announce the selected backend and the evidence used. Never silently change backends after creating a tab, pane, or tmux session.
- Explicit `--backend hc`, `--backend herdr-core`, `--backend orca` and `--backend herdr` must fail clearly if their identity preflight fails. Explicit `--backend tmux` keeps the historical behavior even inside Orca or Herdr.
- Do not select HC, Orca or Herdr merely because its binary is installed; this avoids surprising users who are working in an ordinary terminal.
- Herdr integrations improve lifecycle/session identity but are optional for the backend. Never run `herdr integration install` without explicit user approval because it modifies another CLI's configuration.
- Do not hard-code a Herdr protocol number. Use the installed CLI and its compatibility result.
- Run the sibling `scripts/select-backend.sh --backend <value>` from the loaded direct-cli skill directory. Treat its `backend=` and `reason=` lines as the selection result; do not reimplement a weaker marker-only check in each invocation.
- The selector validates `orca status --json`, the exact caller terminal through `orca terminal show`, and the target current directory through `orca worktree show`; otherwise it validates `herdr status --json` plus `herdr pane get`. HC validates current holder/core and exact live address with Python; malformed, stale, finished, mismatched and timed-out receipts fail closed. `DIRECT_CLI_HC_TIMEOUT_SECONDS` bounds each HC call (default five seconds). Backend calls are bounded to five seconds by default. These are live identity checks, not authentication guarantees.
- The Orca caller worktree and target worktree may intentionally differ after the main agent changes cwd. `ORCA_WORKTREE_ID` proves the caller terminal's live identity; the separate `orca worktree show "path:$(pwd -P)"` receipt proves the target. Never require their IDs to match or silently target the caller worktree instead of the explicit current path.

### HC terminal lifecycle

Load installed `$HC_BIN --skill` and relevant `run/get/send/wait/read/interrupt/kill/rm` help before launch; `HC_BIN` is `hc` on PATH, otherwise `herdr-core`. Use unique named child terminals with explicit target cwd:

```bash
"$HC_BIN" run --bg --name "$LANE_NAME" --cwd "$TARGET_CWD" --json <interactive-cli> <verified-args...>
```

Parse the returned exact terminal address; bind parent to the validated current caller, name, cwd and argv/foreground identity. If visible placement is requested, read `herdr-app ls`: use an explicit Space, else a unique exact `TARGET_CWD` checkout Space, else the Space containing the exact `HC_TERMINAL_ID`—never `herdr-app status.space`. Prove checkout matches from exact paths/occupants, not labels. With current capability, pass `herdr.space=<id>` and optional exact `herdr.tab=<id>` labels at launch or create topology with explicit `tab.new --space <id>`; verify placement with `herdr-app ls`. If neither checkout nor caller resolves one Space, stop instead of using app focus. Apply **First-prompt admission** in `playbook.md`: use bounded `hc wait`/`hc read` on that exact address and require actual initialization completion, not startup idle/banner alone, before sending the task once. If that evidence is unavailable, stop without sending; never substitute a fixed delay. Never sleep or poll HC work. If an inline first task is used, inspect `first_message.sent`; read and resolve readiness before any retry, never blindly resend. An ambiguous send requires inspection, not duplicate dispatch. Preserve the existing model/autonomy policy; **Codex in HC requires `--no-daemon`** so its commands stay inside HC.

Keep the parent/child receipt and report destination. `hc send` is non-forced; blocked/unknown means inspect and ask, not bypass approval. `hc wait` timeout is a check-in, a message is not completion; read exact results. Reports/status are lifecycle evidence, not proof of accepted work. Before interrupt/kill/rm revalidate exact address, state, parent/current caller, intended name/cwd/foreground and current holder/core. Clean only this job's created terminals after accepted work or explicit cleanup; `rm` requires the same owned terminal to be finished after kill. Never stop/restart the shared core.

HC is terminal-first/watchable, not guaranteed visible placement. `--focus`/layout is not a Core capability. Verify placement separately with the host. `$HC_TERMINAL_ID` is not a pane ID.

Backend mapping (legacy/layout backends only; HC uses named child terminal addresses above):

| Direct CLI concept | Orca backend                                                                                       | Herdr backend                                                                                                                              | tmux backend                                            |
| ------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| One job            | One `direct-<job-slug>` terminal tab in the target Orca worktree resolved from the current cwd     | One `direct-<job-slug>` tab in the caller or explicitly selected workspace                                                                 | One `direct-<job-slug>` session                         |
| One lane           | One runtime-issued Orca terminal handle                                                            | One named Herdr pane                                                                                                                       | One titled tmux pane                                    |
| Launch/read        | `orca terminal create --worktree "path:$TARGET_CWD" --command ...`, then `terminal wait/read`      | `herdr agent start`, then `agent read`/`pane read`                                                                                         | CLI launch with `tmux send-keys`, then `capture-pane`   |
| Prompt/wait        | `orca terminal send --wait-submit`, then `terminal wait/read`                                      | `herdr agent prompt` / `agent wait`                                                                                                        | `tmux send-keys` / `capture-pane`                       |
| Stop/cleanup       | Revalidate handle, worktree, incarnation, connected/writable state, then close that exact terminal | Revalidate the receipt-bound workspace/tab/pane/agent session, then send `ctrl+c` to that exact target and close only the verified job tab | `tmux send-keys C-c`, then kill pane/session explicitly |

For Orca, first load the version-matched guide with `orca skills get orca-cli`; never rely on remembered flags. Resolve `TARGET_CWD="$(pwd -P)"`, use `orca terminal create --worktree "path:$TARGET_CWD"` rather than `worktree create`, parse the returned handle/worktree/incarnation receipt, and require the created worktree to equal the separately resolved target worktree ID. Then wait for `tui-idle`, send the prompt with `--wait-submit`, require a `turn_started` stage before waiting for terminal idle, and read the exact terminal output. A direct Orca lane is not an Orca orchestration Run: when the task needs task DAGs, ask/reply, durable `worker_done`, federation, or supervised release, use Orca's `orchestration` skill instead.

For legacy Herdr (`backend=herdr`, never HC), use the caller's `HERDR_WORKSPACE_ID` by default or parse an explicit direct-cli `--workspace ID` into `DIRECT_HERDR_WORKSPACE_ID`; do not guess a workspace from a label. Fail clearly if neither value exists. Create the job tab with `--no-focus` by default and keep the user's current tab selected; use `--focus` only when Mahiro explicitly requests immediate visibility. Background tab placement does not relax pane-first lifecycle: control the parsed pane IDs, prove shell readiness, surface approval or blocker states, and never focus the job tab automatically merely because it needs attention. Parse returned IDs from JSON and never predict pane IDs. Prefer `herdr agent start <name> --kind cursor|agy|codex --pane <id> -- <args...>` when the canonical executable is on `PATH`, because it names the lane and waits for interactive readiness. Use `herdr pane run` plus `pane read` when a shell-shaped launch is required; any Agy multiline `--prompt-interactive` path must satisfy the playbook's pre-delivery admission condition, otherwise keep the inline task unsent.

Do not call `agent start` immediately after `tab create` or `pane split`. Herdr can return `agent_pane_busy` while the login shell is still running startup hooks. First submit a unique shell-ready marker with `pane run`, wait for its exact output, then poll `pane process-info` until the shell PID is the only foreground process. Close the new tab and report the blocker if readiness does not settle within the bounded wait.

Treat the selected workspace ID plus every parsed job tab ID, pane ID, and available agent-session identity as the lane's cleanup receipt. Before interrupting or closing anything, re-read the target with `herdr pane get` and `herdr pane process-info`; require its `workspace_id` to equal the selected workspace, its `tab_id` to equal the created job tab, and its cwd/agent identity to match the lane you launched. A lane reported as unrelated or resolving to another Herdr workspace/space is a hard stop: leave it untouched and report it.

Never use global `pgrep`, `pkill`, or executable-name PID searches as ownership evidence for Herdr cleanup. They can return Cursor, Agy, or Codex processes from another visible workspace. Stop an owned lane through its exact Herdr pane/agent target and close only its receipt-bound tab. Send a signal to a raw PID only as a last resort after `herdr pane process-info` on that exact owned pane proves the PID belongs to the receipt and normal Herdr interruption/close failed; revalidate identity immediately before the signal.

Herdr agent names must be unique across the live session and match `[a-z][a-z0-9_-]{0,31}`. Derive a short job-specific name instead of reusing a global `codex-review` label across simultaneous jobs.

## Default Lane Contract

- Use the compact **Scope → Outcome → Proof → Report** packet in `playbook.md` before dispatch; distinguish submitted, observed working, report available, and Main audited when collecting results. This is a decision aid, not a new runtime or mandatory review lane.
- Use a fresh interactive lane in the selected backend by default
- Default to uninterrupted execution for the intended current worktree unless Mahiro explicitly asks for a safer/read-only lane: Cursor uses `--yolo --approve-mcps --trust`, Antigravity uses `--dangerously-skip-permissions`, and Codex uses `--dangerously-bypass-approvals-and-sandbox`
- Treat those autonomy flags as approval policy, not expanded scope: destructive operations, secret handling, commits, pushes, releases, installs, and work outside the assigned worktree still require their normal explicit authorization
- If Mahiro explicitly asks for `--safe`, read-only, sandboxed, or approval-prompted execution, opt down for that lane instead of silently restoring the autonomous default
- After target-CLI preflight, use the matching launch example without probing unrelated executors.
- Keep Agy Gemini-first for implementation, research, and review using `playbook.md`'s preferred roles. Keep Anthropic models as explicit alternatives, never an automatic cross-family fallback. Use the benchmark-informed task roles and deliberate escalation rules in that owner, not a universal model quality ranking.
- Model catalogs change independently of CLI binaries. `playbook.md` is the single owner of the curated role-to-model list; do not duplicate that list in this entrypoint, README, or command wrappers. Before launch, check `agent models`, `agy models`, or `codex debug models` plus the CLI's help/doctor surface. A curated role is preference, not availability proof.
- For every human-requested direct-cli skill update, include updating all three installed executor CLIs before refreshing skill guidance; follow `playbook.md`'s maintenance procedure and its authorization/blocker boundaries. Ordinary lane launches and read-only catalog/list requests do not authorize or require explicit updaters. Version/help/catalog inspection is routine discovery, not executor dispatch. For authorized maintenance, prove install ownership, run supported updaters serially, then verify paths/versions/help/catalogs. Discovery may trigger self-updates; do not promise strictly read-only execution of a self-updating CLI. Never turn availability into default adoption, change auth/settings, update another fork, or interrupt user sessions.
- Do not infer direct CLI model availability, effort semantics, or defaults from Letta, OpenAI API, Cursor, or another executor's catalog. The target CLI's live catalog, launch argv, and visible pane banner are the authority for that lane.
- If the user invokes `/direct-cli cursor ...`, `/direct-cli agy ...`, or `/direct-cli codex ...` without an explicit model, read the current curated choices from `playbook.md`, run the matching catalog preflight, then ask which available role/model pair to use. Do not show the full CLI catalog unless requested or troubleshooting.
- Treat `/direct-cli ... --effort <level>` as a skill-level routing argument. For Antigravity, pass native `agy --effort <level>` only after the selected model is known to support it; otherwise stop instead of accepting Agy's silent default-model fallback. Translate it to Codex `-c model_reasoning_effort=<level>` because Codex itself does not expose a `--effort` flag; for Cursor, use an exact effort-bearing model ID or supported parameterized model expression rather than passing `--effort`. For fixed-effort Agy Orchestrator choices, omit the effort flag; if an explicit effort was requested, stop and offer a standalone planner at that effort. If a model is explicit, honor effort already encoded in its catalog-verified ID. When effort is neither encoded nor otherwise specified, read the current role default from `playbook.md` after catalog verification. If no role default is defined, ask for a supported effort rather than inheriting the catalog default. Never infer `ultra` unless the user asks for it or explicitly delegates model/effort choice for a genuinely large parallelizable job.
- Launch Cursor, Antigravity, and Codex interactively in the selected backend, not with the task prompt inline
- Complete **First-prompt admission** in `playbook.md` after backend wait/read and before the real task prompt. Startup idle/banner alone is insufficient; keep waits bounded and stop without sending when initialization completion cannot be established. A startup sign-in/permission warning alone does not establish broken credentials; preserve already-received work and never replay an ambiguous send or change auth to bypass it
- Cursor's default `--trust` should suppress its workspace trust prompt for the intended repo. If another CLI still shows a separate trust prompt, accept it only for that intended worktree before sending the task prompt
- That trust prompt usually appears the first time a specific workspace path is opened in that CLI context and usually should not repeat once trust is recorded
- If the prompt appears unsent in the pane, send `Enter` once and re-check the pane before changing course
- Do not use Cursor headless mode such as `agent -p`; stay pane-first and interactive
- Do not use Antigravity headless/print mode (`agy -p`, `agy --print`, `agy --prompt`) by default; stay pane-first and interactive unless the user explicitly asks for script-style output
- Antigravity newline caveat: literal multiline tmux paste can submit each line as a separate queued message, and exact multiline follow-up delivery through Orca or Herdr is not yet foreground-proven. For Agy, send ordinary follow-up prompts as one line (`orca terminal send`, `herdr agent prompt`, or `tmux send-keys -l`). Fresh multiline `--prompt-interactive` requires a documented and proven pre-delivery admission mechanism; otherwise stop without sending that inline task and use the playbook's post-admission prompt-file reference. Interactive mode alone does not prove startup readiness.
- Do not use Codex headless/non-interactive mode (`codex exec`) by default; stay pane-first and interactive unless the user explicitly asks for script-style output
- Use Codex `--dangerously-bypass-approvals-and-sandbox` by default for the trusted current-worktree lane. Use `--sandbox workspace-write --ask-for-approval never` only when Mahiro explicitly asks for the safer sandboxed variant

## Quick Commands

```text
/direct-cli
/direct-cli cursor
/direct-cli agy
/direct-cli codex
/direct-cli cursor --model <model>
/direct-cli agy --model <model>
/direct-cli codex --model <model> --effort <level>
/direct-cli cursor --backend orca --model <model>
/direct-cli codex --backend herdr --model <model> --effort <level>
/direct-cli cursor --backend tmux --model <model>
/direct-cli recovery
```

## Document Map

- `README.md` - human overview and entry guidance
- `playbook.md` - the full direct CLI operator playbook and current routing-policy owner
- `scripts/select-backend.sh` - deterministic backend preflight

## Working Rule

Start from `playbook.md`. Select and announce the backend before creating anything, use the matching known-good launch commands, wait for exact terminal or pane readiness, then send the task prompt. Keep prompts narrow, continue from the current worktree only, do not restart from scratch, and trust exact terminal or pane output over assumptions.

ARGUMENTS: $ARGUMENTS
