# direct-cli skill

`/direct-cli` is the packaged playbook for running Cursor CLI, Antigravity CLI, and Codex CLI directly through verified HC, legacy Herdr, or Orca managed terminals with a portable tmux fallback.

**T3-first for orchestration.** In T3 Code use native delegation for workers and thread tools for requested handoffs. Neither is an interactive terminal. Only select a terminal backend for a direct CLI request; do not silently substitute a CLI for a missing host route.

The default posture is explicit: `--backend auto` first selects a validated HC caller, then legacy Herdr from a healthy compatible managed pane, then Orca only when the invocation runs inside an exact live writable Orca terminal bound to the tracked current target, then tmux. Browser inspection is separately owned and does not determine the executor backend. `--backend hc` (or `--backend herdr-core`, normalized to hc), `--backend orca`, `--backend herdr`, and `--backend tmux` are explicit fail-closed overrides. Launch interactively, verify readiness from the selected pane backend, then send the real prompt. Intended current-worktree lanes default to uninterrupted execution: Cursor `--yolo --approve-mcps --trust`, Antigravity `--dangerously-skip-permissions`, and Codex `--dangerously-bypass-approvals-and-sandbox`. These flags remove routine approval blocking; they do not authorize destructive or out-of-scope work. Opt down only when Mahiro explicitly requests a safe/read-only/sandboxed lane. Avoid Cursor, Antigravity, and Codex headless modes by default. Antigravity's multiline `--prompt-interactive` keeps the pane interactive, but use it only with a documented and proven pre-delivery admission mechanism; otherwise stop without sending that inline task and follow the playbook's post-admission prompt-file reference. Herdr exact multiline delivery is still treated as unproven. Model catalogs can change independently of binary versions; use `agent models`, `agy models`, and `codex debug models` for current catalog truth, and use each CLI's help/doctor commands for flags and health.

For asset work, use `/asset-designer` as the front door; this skill runs one external CLI session.

Backend selection is deterministic and observable through the packaged `scripts/select-backend.sh`. Auto first validates HC current holder/core with `server status --json` plus exact `HC_TERMINAL_ID` address and live state from `get`. Resolve `hc` first, otherwise `herdr-core`; both normalize to backend=hc. Next legacy Herdr requires `HERDR_ENV=1`, a live `HERDR_PANE_ID` and compatible server. Next Orca requires terminal/worktree/tab/pane markers, a ready connected `orca status --json`, exact writable non-orphaned caller from `orca terminal show`, and non-archived `orca worktree show` matching current `pwd -P`. Live checks are bounded to five seconds by default and binary presence alone is not enough. Tmux is the final portable fallback. Once a backend creates state, direct-cli does not silently retry elsewhere.

HC loads installed `$HC_BIN --skill` and command help. Set `TARGET_CWD="$(pwd -P)"` separately from caller cwd, launch unique named interactive child terminals with `run --bg --name ... --cwd ...`, then bind exact returned address and parent. Apply **First-prompt admission** in `playbook.md` before sending once: require initialization completion, not startup idle/banner alone, and stop without sending when the evidence is missing. A fixed delay is not readiness proof; do not infer broken credentials from a startup warning or replay an ambiguous send. Inspect `first_message.sent` if an inline first task is used; that path must also satisfy startup admission. Use `hc wait`, never sleep/poll. Codex requires `--no-daemon` in HC while retaining the existing model/autonomy policy. Revalidate exact address/state/parent/current caller/name/cwd/foreground before interrupt/kill/rm; clean only job-created terminals after accepted work or explicit cleanup. Status/reports are lifecycle evidence, not accepted results. When a visible Tab is requested, pass an explicit Space, else a unique exact target-checkout Space, else the Space containing the exact caller `HC_TERMINAL_ID`; never inherit `herdr-app status.space` merely because the person focused it. HC terminal addresses are not pane IDs. HC preflights use `DIRECT_CLI_HC_TIMEOUT_SECONDS` (default five seconds).

Caller and target Orca worktrees are intentionally separate identities. If the main agent changes cwd from its host Orca worktree into another tracked Orca checkout, the caller receipt can remain in worktree A while the direct lane targets worktree B through exact `path:$TARGET_CWD`. The implementation must preserve both receipts rather than forcing their IDs to match or silently launching in A.

The Orca backend loads the installed version's `orca-cli` guide, creates a direct terminal against the explicit current `path:$TARGET_CWD`, records handle/worktree/incarnation identity, waits for TUI readiness, requires `turn_started` after prompt send, and reads the exact terminal before closeout. This is intentionally distinct from Orca's supervised orchestration runtime. Use the separate `orchestration` skill when the job needs task DAGs, ask/reply, durable `worker_done`, federation, or supervised cleanup.

Herdr topology creation is not shell readiness. After creating a tab or split, direct-cli submits and waits for an exact shell-ready marker, then checks that the shell is the only foreground process before `agent start`; this avoids the foreground-proven `agent_pane_busy` startup race.

Agy follows a Gemini-first routing preference for implementation, research, and review; Anthropic models remain explicit alternatives, not automatic cross-family fallbacks. Use the playbook's benchmark-informed task roles and deliberate escalation rules, not a universal ranking. Published benchmark estimates are not measured local Agy performance.

The curated role-to-model mapping has one owner: `playbook.md`. This README and the command wrappers intentionally do not copy the model catalog. Before launch, intersect the current playbook choices with the live CLI catalog; if the requested/default route is unavailable, report that fact rather than reviving an older catalog entry. The same owner keeps current catalog evidence separate from preferred roles, so a newly available model does not silently become a default.

For every human-requested direct-cli skill update, include updating all three installed executor CLIs before refreshing skill guidance; follow the playbook's maintenance procedure and its authorization/blocker boundaries. Ordinary lane launches and read-only catalog/list requests do not authorize or require explicit updaters, although CLI discovery may self-update and is not guaranteed strictly read-only. Routine version/help/catalog inspection needs no executor lane; upgrades prove install ownership, run supported updaters serially, and verify paths, versions, help, and catalogs afterward without changing model defaults, auth, settings, other forks, or running user sessions.

`--effort` in `/direct-cli` is lane-aware. Pass it through natively to `agy --effort` only when that selected model supports the requested effort; otherwise stop rather than accepting Agy's silent fallback to its default model. Translate it to Codex `-c model_reasoning_effort=<level>`; for Cursor, choose an exact effort-bearing model ID or supported parameterized model expression. For fixed-effort Agy Orchestrator choices, omit the effort flag; if an explicit effort was requested, stop and offer a standalone planner at that effort. Honor effort already encoded in the catalog-verified model ID. When effort is neither encoded nor otherwise specified, use the current role default from `playbook.md` after catalog verification. If no role default is defined, ask for a supported effort rather than inheriting the catalog default. Never turn on ultra implicitly.

## What this skill is for

Use it when you want AI to:

- open a fresh direct executor session
- keep work limited to the current worktree
- inspect exact HC terminal, Orca terminal, legacy Herdr pane, or tmux pane output as execution truth
- recover cleanly from approval blocking, session corruption, or unsent prompts
- launch Cursor with `--yolo --approve-mcps --trust`, Antigravity with `--dangerously-skip-permissions`, and Codex with `--dangerously-bypass-approvals-and-sandbox`, then send the task prompt after readiness

## What this skill is not

- not a replacement for normal orchestration flows
- not an invitation to restart work from scratch
- not a generic Orca, Herdr, or tmux tutorial

## How to read the docs

- `SKILL.md` is the agent entrypoint and short operating summary
- `playbook.md` is the long-form operator manual and the single owner of curated model roles
- `playbook.md` also contains backend selection, Orca and Herdr lane lifecycles, and launch examples

## Recommended usage

```text
/direct-cli cursor "fresh session for current-worktree-only cleanup"
/direct-cli agy "pre-release verification pass"
/direct-cli codex "OpenAI-native implementation pass"
/direct-cli cursor --model <model> "reasoning pass"
/direct-cli agy --model <model> "inspect this repo"
/direct-cli codex --model <model> --effort <level> "image-aware coding pass"
/direct-cli cursor --backend orca --model <model> "Orca-native direct lane"
/direct-cli codex --backend herdr --model <model> --effort <level> "Herdr-native implementation lane"
/direct-cli cursor --backend tmux --model <model> "portable tmux lane"
/direct-cli recovery "the direct lane looks stuck"
```

## Working rule

Keep the executor lane narrow, current-worktree-only, pane-verified, and interactive. Select and announce the backend before creating anything, use its known-good launch commands in `playbook.md`, wait for pane readiness, then send the task prompt. If a lane becomes unhealthy, prefer a fresh container in the already-selected backend over heroic recovery.
