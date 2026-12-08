# Generation Rules

These rules control how the skill writes each page.

## Global Rules

- Use reference repos for grammar, not facts.
- Prefer source-faithful boilerplates over improvised document shapes.
- Keep current state separate from preferred direction.
- If a pattern is weak or incomplete, soften the wording.
- If a page would mostly be speculation, skip it.
- Commands and tooling claims must come from locally verified scripts/config, not from habit. A command being available is not evidence that the check was executed.
- Existing package-manager, formatter, task-runner, framework, generated-code, and source owners win. Do not automatically migrate to pnpm, Oxc, or Turbo or invent folders/packages, validators, or services through docs.
- Docs generation authority is not product mutation or install authority. Stay local-inspection-only: no browsers, servers, network lookups, or nested subagents at initializer runtime.
- Prefer repo-local doctrine over imported taste.
- Never transplant mechanics from another Mahiro repo into `Current Reality`; verify the same rule in the target repo or label it as `Preferred Direction` / `Adoption Triggers`.
- Never promote Mahiro-style preference into `Current Reality` unless the target repo proves it.
- Put Mahiro-style fallback in `Preferred Direction`, `Not Established Yet`, `If Introduced Later`, or `Adoption Triggers`.
- Keep docs-init repo-reality-first even when the target repo is young. For data ownership, prefer service-forward wording in REST/API repos and hook-owned wording in Supabase-direct repos.
- Do not force a shared service layer into repos whose real pattern is route-local or hook-owned direct SDK access.
- Do not default to folder paths the target repo does not prove.
- Include a short code-search rule grounded in the target repo's working commands: filename discovery, exact string/symbol search, and bounded source reads. Do not invent an index or external search service. Inspect filenames and ignore rules before exploring broadly without opening suspected secret contents.

## Frontend Ownership and Evidence

When the target repo has frontend signals, use the ownership inputs from `input-manifest.md` and the existing styling/component templates. A small static page without a design system should not acquire token, variant, primitive, or registry layers through documentation.

- Establish owners from current source and real consumers, not folder names alone. Resolve competing owners or mark the topic partial before stating a current rule.
- Separate canonical source from generated/registry output and record the locally proven edit/regeneration path.
- Do not invent semantic classes, variant APIs, primitive contracts, or QA commands. Map named classes to existing rules before describing them as current behavior.
- Adapt fallback examples to the local naming, exports, framework, and API surface. Local conventions win; label repo-silent Mahiro syntax as preferred direction.
- Keep the detailed styling owner map in the styling page and component shape in the component page. AGENTS links to those owners instead of duplicating their full rules.
- A command's existence is not an executed verification result. Record available checks separately from checks run and limitations observed during init.
- Do not run dev servers or browsers for this initializer. Source inspection cannot establish hydration, resolved paint, or human visual acceptance; say when those layers were not checked.

## Template Posture Rules

Not every page in this skill has the same job.

### Reality-First Pages

These pages must stay tightly anchored to the repo as it exists today:

- `AGENTS.md`
- `docs/project-overview.md`
- `docs/development-commands.md`
- `docs/file-organization.md`

Rules:

- lead with current repo reality
- use verified commands, folders, tools, and boundaries only
- if a layer is missing, say so directly
- keep future direction short and clearly labeled
- when the repo is Next App Router plus REST/API, let services and route orchestration read as the likely owner shape
- when the repo is React Router Framework plus Supabase-direct access, let hooks and route modules own the calls without forcing services

### Blueprint-Allowed Pages

These pages may carry more shaping doctrine and starter guidance, as long as they do not lie about current repo facts:

- `docs/code-style/formatting.md`
- `docs/code-style/typescript.md`
- `docs/code-style/imports.md`
- `docs/patterns/component-conventions.md`
- `docs/patterns/hooks-pattern.md`
- `docs/patterns/services-pattern.md`
- `docs/best-practices.md`

Rules:

- keep the page's blueprint shape when it helps bootstrap repo doctrine
- allow stronger preferred patterns and starter examples even if the repo is still early
- do not present blueprint guidance as if it is already enforced or fully established
- label observed behavior separately from suggested or preferred shape when both appear
- if the target repo is clearly aligned to a house style, preserve that guiding posture instead of flattening the page into pure observation
- if the target repo is silent or partial, use current Mahiro-style as clearly labeled `Preferred Direction`, not as present-tense `Current Reality`
- use `mahiro-style/foundations/code-style.md` as the canonical fallback owner for function shape, public-only exports and evidence-based placement by file kind, and schema-before-form ordering; use its `patterns/components.md`, `patterns/route-boundaries.md`, and `patterns/services.md` for ownership boundaries. Adapt relevant template examples without creating another full doctrine catalog or overriding local/generated/framework conventions
- keep `AGENTS.md` reality-first, but allow clearly labeled practical guidance such as shortcuts, section comments, section dividers, boundary maps, and adoption triggers when those help the repo
- if the repo uses Lingui or a similar message-descriptor flow, encode the ownership doctrine explicitly: render-bound copy stays local, extracted user-facing config uses translation-safe messages such as `msg`, and translation happens at the render boundary
- do not recommend shared UI, variant helpers, or extracted styling layers from repetition alone; require repeated cross-owner need plus a clearly domain-neutral boundary

## Boilerplate Rule

- Start from the closest template under `templates/`.
- Preserve canonical section order unless the target repo has a strong local reason to differ.
- Replace repo facts, commands, paths, and stack-specific examples.
- Remove sections that do not fit the target repo instead of collapsing the page into a generic summary.
- Keep the final page reading like a sibling of the reference docs family, not like a newly invented outline.

## React-First Rule

- For React repos, prefer the React-shaped boilerplates in this skill over neutral framework language.
- Keep examples grounded in real React patterns: component props, hooks, route files, query hooks, direct SDK hooks, service modules, Zustand selectors, and client-side i18n where applicable.
- If the repo is React but the current codebase is still small, keep the React grammar and trim sections rather than replacing the page with a generic summary.

## High-Risk Pages

- `docs/commit-guide.md` must not invent enforced conventions from thin air. If there is no `.git` history, no commitlint, and no hook config, keep the guide explicitly conservative and say it reflects a suggested local baseline rather than observed enforced policy.
- `docs/development-commands.md` should mirror the reference grammar closely: prefer `Quick Start`, `Building`, `Linting & Formatting`, `Type Checking`, `Internationalization`, `Dependency Management`, and `Verification Cadence` when they fit the repo.
- `docs/i18n-guidelines.md` must not encourage extracting user-facing copy into plain-string constants. For Lingui-style repos, it should distinguish message descriptors such as `msg` from translation at render via `t(...)`, `i18n._(...)`, or `<Trans>`.
- `docs/patterns/services-pattern.md` should keep the service-doc shape when a service layer exists or the repo is REST/API service-forward; for Supabase-direct or hook-owned data repos, keep the page small or skip it instead of inventing services. Reuse existing clients and generated contracts; default to plain documented request/response types, not response schema registries for typing alone. Preserve runtime validation requirements and authorization/server-only/private transport boundaries.
- `docs/patterns/hooks-pattern.md` should make hook-owned data access explicit when the repo is React Router Framework or Supabase-direct, and should not imply services are mandatory there.
- `docs/best-practices.md` must stay conservative about shared abstractions. Repetition by itself is not enough; prefer owner-local composition until a cross-owner, domain-neutral boundary is visible.
- `docs/code-style/formatting.md` may intentionally establish a stronger formatting blueprint for the repo or house style, but any actual commands or enforced config still need to be verified locally.

## Reality Labels

Use these labels as needed inside pages:

- `Current Reality`
- `Preferred Direction`
- `Not Established Yet`
- `If Introduced Later` or `Adoption Triggers`

Use `Current Reality` only for claims proven by the target repo. Use the other labels for reference grammar, Mahiro-style fallback, and future-facing guidance.

## Hard Do-Not Rules

- do not guess commands
- do not invent current architecture
- do not copy reference repo facts into the target repo
- do not over-document future plans as if they are current behavior
- do not use `grep_app_searchGitHub`, `context7_*`, `webfetch`, `websearch_*`, or subagents for this skill
- do not run `pnpm dev`, `npm run dev`, `vite`, or other long-running local servers
- do not use `sg`
- do not replace template grammar with a new improvised summary format
- do not state that a repo uses Mahiro-style service, store, i18n, or route boundaries unless local evidence proves it
- do not state that a repo uses another Mahiro repo's package manager, primitive style, translation source language, service pattern, or test command unless local evidence proves it
- do not add a search command or external service as current reality unless the target repo proves it
- do not describe a local tool as permission to read suspected secrets
- do not treat section comments or section dividers as mandatory everywhere; they are a pattern, not a law
