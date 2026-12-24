# Code Style

## Intent

This page owns formatting posture, imports, TypeScript surface choices, internal section order, and export conventions.

Use it before editing code when the question is about how the file should be shaped, not what the domain should be named.

## Imports and Type Shape

Read the formatter and local repo rules first, then keep imports and type surfaces consistent with the winning local convention.

- Prefer `import type` for type-only imports when the repo uses it.
- Keep TypeScript surfaces explicit enough that props, payloads, and store shapes are easy to scan.
- Treat `interface` versus `type` as a local convention plus repeated repo pattern question, not a universal rule.
- If the local repo uses `I` prefixes, keep that prefix for interfaces only. Do not carry `I` into type aliases.
- Keep reusable value lists and domain constants in constants owners, then derive types from them in type owners when the repo follows a constants-versus-types split.

## Formatting Posture

Formatting is repo-owned first. `mahiro-style` supplies fallback posture, not an enforced formatter spec.

### Current Reality

- If the repo has Biome, Prettier, ESLint formatting rules, dprint, rustfmt, gofmt, or another formatter config, that config wins.
- If the repo has package scripts for formatting or linting, use those scripts instead of hand-formatting files into a personal style.
- If local docs say a formatter command writes files, treat that as part of the repo workflow and do not describe it as a read-only check.

After implementation, run the repo's formatter on touched files before final verification, then rerun the relevant checks. Prefer an existing format script or installed formatter; do not format the entire repo or change formatter configuration for an unrelated task. If no formatter is available, report that limitation rather than claiming a formatting pass.

### Preferred Direction

When the repo is silent, Mahiro-style prefers:

- 2-space indentation for TypeScript, JavaScript, JSON, Markdown, and config files where practical.
- Single quotes in TypeScript and JavaScript unless the repo formatter says otherwise.
- No semicolons unless the repo/tooling requires them.
- Trailing commas where the formatter supports them.
- A readable line width around 100-120 characters, matching repo formatter output when present.
- `import type` for type-only imports when the toolchain supports it.
- Formatter-organized imports over manual bikeshedding.

### Not Established Yet

- Do not add or change formatter config just to match Mahiro-style unless the human explicitly asks.
- Do not claim Biome, Prettier, or any formatter is current reality unless the repo proves it through config, scripts, or docs.

### Adoption Triggers

Introduce or adjust formatting configuration only when the repo lacks one, formatting drift is creating review noise, a team wants a standard baseline, or the human explicitly asks to standardize it.

### Oxc in a monorepo

When the target monorepo uses Oxc and leaves tooling ownership open, prefer one
shared source of configuration at the workspace root. In a pnpm workspace, pin
exact `oxlint` and `oxfmt` dev dependency versions there and have package and CI
scripts use the same binaries and rules as the editor. Start with one Oxlint
config and one Oxfmt config at the root. Express app differences as file-scoped
overrides in those configs when supported. If an existing workspace uses nested
Oxlint configs, retain its discovery and inheritance when comparing CLI and
editor behavior. Follow established target tooling and keep adoption scoped to
the work the repo has authorized.

Keep team settings, extension recommendations, and workspace snippets under the
root `.vscode/` in `settings.json`, `extensions.json`, and `*.code-snippets`.
Open the workspace root in VS Code so those files and the root binaries apply
to all apps. In the root settings, select `oxc.oxc-vscode` as
`editor.defaultFormatter` in the JavaScript, JavaScript React, TypeScript, and
TypeScript React language blocks, since a user-level language-specific setting
can take precedence over a workspace-wide default. Align format-on-save with
the package formatter. Recommend Oxc and, where used, Tailwind CSS IntelliSense
in the root extension recommendations.

For Tailwind CSS v4 apps, keep each real CSS entrypoint and its semantic tokens
with their owner. In root Oxfmt `overrides`, match each app's source files and
set `options.sortTailwindcss.stylesheet` to that app's entrypoint, relative to
the root config. In root VS Code settings, if IntelliSense needs explicit
routing, use `tailwindCSS.experimental.configFile` to map each entrypoint to
its app's source globs. Confirm both tools reach the same entrypoint and the
tokens it imports. For Tailwind v3, use the app's Tailwind config where the
tools expect it. Check the target's installed versions for supported options.
See the [Oxfmt configuration reference](https://oxc.rs/docs/guide/usage/formatter/config-file-reference)
and [Tailwind CSS IntelliSense settings](https://github.com/tailwindlabs/tailwindcss-intellisense#tailwindcssexperimentalconfigfile).

Verify representative files from the workspace root:

1. Run the package CLI and format the same starting text in the editor. Compare
   quotes, semicolons, import groups, Tailwind class order where configured,
   and applicable lint fixes. Confirm the actual Save result when save hooks
   are in scope. An Oxfmt LSP formatting request exercises formatter parity
   only, so record Save coverage separately. Where the repo has `lint`,
   `format`, and `format:check` scripts, verify they cover the same intended
   class locations where class handling is configured, including in-scope
   tests outside app source.
   Use a supported nested class map as a positive control and unrelated text
   as a negative control. Confirm check-only commands leave files unchanged
   on pass and failure, and rerunning a write command makes no further changes.
2. Keep the Tailwind language server running and save a CSS-only token change
   in its owning stylesheet or imported token file. Leave the open consumer
   untouched and confirm that completion or hover reflects the change and
   diagnostics or quick fixes refresh. If you manually inject a watcher
   notification, record that separately from a notification delivered by the
   editor. When apps have different themes, check another app for unintended
   cross-app resolution. If diagnostics go stale, inspect the active project,
   entrypoint, import chain, and file watchers. Preserve semantic token usage
   while fixing discovery or reporting the refresh gap.
3. Exercise a known safe canonical rewrite through Format Document or Save
   when the configured tools provide it. Verify the resulting text and
   diagnostics. If startup or diagnostic timing could affect Save, compare a
   cold session with an initialized one, and compare saving immediately with
   saving after diagnostics arrive using the same starting text. Tailwind
   class sorting and canonical rewrites are separate operations. Use the
   supported quick fix when automation is unavailable and
   record that coverage. For Oxlint's own fixable findings, use its supported
   Save action (`source.fixAll.oxc` in VS Code) and compare it with the repo's
   CLI fixes. See
   [Oxlint editor setup](https://oxc.rs/docs/guide/usage/linter/editors).

### CI workflow posture

Keep automated CI triggers conservative to avoid unnecessary runs and GitHub rate-limit pressure. Preserve the target repo's existing trigger scope (such as release tags or manual `workflow_dispatch`), and do not add `pull_request`, branch `push`, or `schedule` workflow triggers unless explicitly requested. Rely on local pre-commit hooks and on-demand workspace checks for routine verification.

## Import Posture

Imports should make ownership and runtime cost obvious without turning ordering into manual ceremony.

### Current Reality

- If the repo has formatter/import-order tooling, let that tool decide final grouping and ordering.
- If the repo has established alias rules, package-boundary rules, or local import conventions, those rules win.
- If route files, framework entrypoints, or generated files require a special import/export shape, keep the framework shape.

### Preferred Direction

When the repo is silent, Mahiro-style prefers:

- External package imports first, then app/package alias imports, then owner-local relative imports.
- `import type` for type-only imports when supported.
- App-root aliases for cross-owner imports, and relative imports for files inside the same owner folder.
- Direct imports from canonical owners over barrel imports when barrels hide ownership or make search worse.
- Imports that reveal domain ownership, not generic buckets such as `utils`, `helpers`, or `lib` unless those folders are already established and specific.

### Not Established Yet

- Do not introduce barrel exports, path aliases, or import-order plugins just to match Mahiro-style.
- Do not rewrite a whole file's import surface during a focused bug fix unless import drift is part of the bug.

### Adoption Triggers

Introduce or change import structure when imports repeatedly obscure ownership, cross-owner paths become noisy, type-only imports are causing runtime import leakage, or the repo explicitly standardizes alias/barrel posture.

## Type Surface Posture

Type surfaces should make contracts easy to scan without turning TypeScript into decorative ceremony.

### Current Reality

- If the repo has an established `interface` versus `type` convention, follow it.
- If the repo uses `I` prefixes for interfaces, keep the prefix for interfaces only and do not carry it into aliases.
- If the repo colocates props, payloads, or store interfaces beside implementations, preserve that owner-local shape.
- If the repo keeps shared domain contracts in `types/`, promote only contracts that are truly reused across owners.

### Preferred Direction

When the repo is silent, Mahiro-style prefers:

- `interface` for stable object contracts such as component props, service payloads, domain records, and store shapes.
- `type` for unions, utility compositions, mapped types, derived shapes, and values computed from constants.
- `I` prefixes for app-owned interfaces, such as `IUserCardProps`; leave type aliases unprefixed. Preserve established local and generated/external naming instead of converting it to this fallback.
- Explicit props and payload names that include domain context, such as `IInviteEmployeeParams` instead of `IParams`.
- Reusable value lists in constants owners, with derived union types exported from the appropriate type owner.
- Owner-local types staying near the owner until another route, hook, service, or component genuinely reuses the contract.
- Service request/response interfaces can stay beside the service when that service is the only owner. Promote the related request, response, and record contracts together to a domain `types/` owner when multiple services, hooks, routes, or components import the same API contract.
- Component props can stay beside the component. Promote them only when another owner imports the prop contract or a folder has a deliberate public surface.
- Hook argument and return contracts can stay beside the hook until they become shared domain behavior.

### Not Established Yet

- Do not convert every object type to `interface` or every interface to `type` just to satisfy a personal preference.
- Do not move one-owner props, service payloads, hook params, or local RPC row shapes into shared `types/` before reuse exists.
- Do not use generic names like `IData`, `IItem`, `IConfig`, or `IResponse` when the domain concept is known.
- Do not create a `types.ts` file as a reflex. The type owner should be clearer after the move, not merely farther away.

### Adoption Triggers

Promote a type to a shared owner when multiple owners import it, when it represents a stable API/domain contract, when constants and derived unions need to stay synchronized, or when keeping it local creates duplicate incompatible shapes.

## Type Placement

Type placement follows ownership, not file-size anxiety.

- **Implementation-local contracts** stay in the implementation file when only that file uses them.
- **Owner-local contracts** can move to a nearby `types.ts` or `<owner>.types.ts` when several files inside the same module, service, hook group, or component folder share them.
- **Domain contracts** can move to the repo's established `types/` owner when several owners across routes, hooks, services, or components rely on the same API/domain shape.
- **Constant-derived unions** should derive from the constants owner when the runtime value list is shared.
- **Generated or external contracts** should stay in their generated/external owner and be adapted at service or mapper boundaries instead of copied into local shapes.

The promotion question is: who would be surprised if this type changed? Keep the type near that owner.

## Function Shape

When the repo is silent, prefer arrow functions with explicit block bodies and returns for app-owned React components, hooks, route/server helpers, and framework exports that accept `const` bindings (such as `export const loader = ...` and `const Page = ...; export default Page`). Void helpers use a block body without inventing a return value, and `const` declarations must precede top-level calls to avoid TDZ errors. Give components explicit props interfaces when they have a stable object contract. Framework-required syntax, generated code, and established local function conventions win first, along with JavaScript semantics that require `function` (dynamic `this` binding, generators, or constructors); do not rewrite unrelated functions during a focused change.

## Export Posture

Exports should reveal which symbols are stable public surface and which ones are local implementation detail.

### Current Reality

- Follow framework export requirements first. Route files, loaders, actions, config files, and generated entrypoints may require default exports or specific named exports.
- Separate export kind (named or default) from placement (inline or grouped). Follow local rules, scaffolds, and repeated examples for the same file kind before choosing either.
- If local scaffolding exports component props or service payload types beside implementations, keep that shape for matching files.

### Preferred Direction

When the repo is silent, Mahiro-style prefers:

- Named exports for reusable components, hooks, services, stores, constants, and utilities.
- Use inline exports when the public declaration reads naturally in place, including for components and service classes. Group exports when a small list makes the public surface easier to scan, such as `export { UserCard, type IUserCardProps }`. Neither placement is mandatory.
- `types/` and `utils/` files can expose declarations inline, with whitespace between declarations. Utilities, constants, and hooks may use inline exports without a separate export block.
- Route files: keep framework-required names and declaration forms. A default page export can be an inline declaration or a separate export, following router and local file conventions.
- Export component props beside the component only when the props are part of its public API, reused by another owner, or required by local convention. Keep implementation-local contracts private.
- Keeping route entrypoint exports aligned with the router/framework even if shared building blocks prefer named exports.
- Keeping owner-local helpers, maps, schemas, and small event utilities unexported until another owner needs them.
- Direct public exports from the canonical owner instead of barrels that blur ownership.

### Not Established Yet

- Do not move exports just to put them at the bottom or inline. Do not switch named/default exports during unrelated work; those changes affect consumers.
- Do not add `index.ts` barrels just to shorten imports when the folder does not have a stable public API.
- Do not export every helper from a file just because a test or future module might need it later.

### Adoption Triggers

Promote a symbol to exported API when another owner imports it, when tests need a stable public seam, when a folder has a deliberate public surface, or when keeping the helper private creates duplication across owners.

## Internal Section Order

Internal ordering should make complex files scannable without adding ritual to simple files.

### Current Reality

- If the repo documents section labels such as `_Ref`, `_State`, `_Query`, `_Mutation`, `_Memo`, `_Callback`, `_Schema`, `_Form`, `_Event`, or `_Effect`, follow that local order.
- If the repo uses unlabeled but repeated ordering in components or hooks, preserve that pattern before applying Mahiro fallback.
- If a file is tiny, keep it simple; not every file needs visible section comments.

### Preferred Direction

When the repo is silent, Mahiro-style prefers this rough order for complex React files:

1. refs
2. local state
3. context/store/query/mutation reads
4. derived values (memoized only for an actual need)
5. callbacks
6. schemas, then forms (`_Schema` before `_Form` when labels help)
7. event handlers and effects
8. early returns and final JSX

Use visible section comments only for populated sections when they improve scanning. Keep a translated form schema with its translation/form owner so it can use the active locale. Do not invent memoization or a `_Render` section to fill a template. The point is reviewability, not decoration.

### Not Established Yet

- Do not add section comments to small files where the comments are louder than the code.
- Do not reorder a file during a focused bug fix unless order drift is part of the readability problem.
- Do not use section comments to hide weak ownership. If a file has too many unrelated sections, split by owner instead.

### Adoption Triggers

Add section ordering when a component or hook grows enough that reviewers need scan anchors, when several state/query/mutation/effect groups coexist, or when local docs already ask for visible section structure.

## Non-negotiable

- Follow the repo formatter, linter, and import-order output instead of hand-formatting against it.
- Treat Mahiro formatting preferences as fallback posture only; repo tooling and local docs win first.
- Treat Mahiro import preferences as fallback posture only; repo import tooling, framework constraints, and local alias rules win first.
- Treat Mahiro type-surface preferences as fallback posture only; local interface/type conventions and repeated contract ownership win first.
- Treat Mahiro export preferences as fallback posture only; framework entrypoints and local public API conventions win first.
- Keep code-style doctrine focused on formatting posture, imports, TypeScript surface choices, section order, and export conventions.
- Do not move naming doctrine into this page.
- Keep internal file sections predictable when the repo uses section ordering conventions.
- Do not add visible section comments to small files where the comments add more ceremony than clarity.
- Match the winning local export style before applying fallback preference.
- Do not mix reusable domain constants into type files once the constants are shared enough to deserve a constants owner.

## Preference

- Prefer formatter-led consistency over manual styling.
- Prefer `import type` where the repo uses it and the import is type-only.
- Prefer explicit section order in larger components and hooks when it improves scanability.
- Prefer section comments that mirror local doctrine labels when the repo explicitly names an internal order and the file is complex enough to benefit from visible structure.
- Prefer export posture that matches local scaffolding and repeated repo files.
- Prefer simple TypeScript surfaces that expose domain meaning without unnecessary alias churn.
- Prefer unprefixed `type` aliases for unions, utility compositions, and derived shapes even in repos that reserve `I*` names for interfaces.
- Prefer deriving reusable unions from constants that live in explicit constants owners instead of hiding those value lists inside type files.

## Contextual

This page is intentionally narrow because local repos vary a lot here.

- Some repos explicitly call out Biome, `import type`, named exports for components, and a stable section order for components and hooks.
- Other repos center Biome, `import type`, kebab-case file posture, and section ordering when complexity grows, while allowing both default and named exports if local scaffolding does.
- When `AGENTS.md` explicitly names section order (`_Ref`, `_State`, `_Query`, `_Mutation`, `_Memo`, `_Callback`, `_Form`, `_Event`, `_Effect`), that documented order should be applied to new complex files even if older files still look inconsistent.
- Some stronger local rule sets also require visible section comments, service-class patterns, or colocated type exports beside implementations.
- Some stronger local rule sets also split reusable domain constants into `constants/` and keep `types/` focused on declarations only.

The cross-repo pattern is not "one exact syntax everywhere." The real pattern is to respect the local code-style surface first, then use Mahiro fallback doctrine to keep new files internally clean and predictable.

## Examples

- A repo that uses `interface` for stable object contracts keeps that split clear, while unions and utility compositions stay as `type`.

```ts
interface IApprovalQueueItem {
  id: string
  title: string
  status: 'pending' | 'approved' | 'rejected'
}

type ApprovalStatus = IApprovalQueueItem['status']
type ApprovalToneMap = Record<ApprovalStatus, string>
```

- A repo that reserves `I*` for interfaces keeps aliases clean and unprefixed.

```ts
interface IEmployeeRecord {
  id: string
  fullName: string
}

type EmployeeRecordMap = Record<string, IEmployeeRecord>
type EmployeeRecordStatus = 'active' | 'inactive'
```

- A single public component can export inline while its explicit props interface remains private. A grouped export works too if the file exposes several related public contracts.

```tsx
interface IUserCardProps {
  name: string
}

export const UserCard = ({ name }: IUserCardProps) => {
  return <article>{name}</article>
}
```

- A Biome repo keeps import ordering and formatting aligned with Biome output instead of preserving hand-grouped imports, and keeps `import type` when the import is type-only.
- A larger component follows a stable internal order so reviewers can scan refs, state, queries, memo, events, and effects without hunting.

```tsx
const ApprovalQueueSection = () => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [searchValue, setSearchValue] = useState('')
  const approvalQueueQuery = useQuery({ ... })
  const handleSearchChange = (value: string) => {
    setSearchValue(value)
  }
  useEffect(() => {}, [])

  return <section ref={containerRef} />
}
```

- A repo with named-export component scaffolds keeps named exports for components, while route entry files still use default exports if that is how the local router works.
- A repo with a constants-versus-types split keeps the value list in a constants owner and derives the type where declarations belong.

```ts
export const MEMBERSHIP_ROLES = ['owner', 'hr-admin', 'manager', 'employee'] as const

export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number]
```

- A service-owned payload can stay beside the service until another owner needs the contract.

```ts
interface IListInvoicesInput {
  status: InvoiceStatus
  page: number
}

interface IListInvoicesResponse {
  items: IInvoice[]
  total: number
}

// Illustrative seam; use the target's existing transport implementation.
declare const postJSON: <T>(path: string, input: unknown) => Promise<T>

export class InvoiceService {
  /**
   * Lists invoices that match the requested filters.
   */
  static list(input: IListInvoicesInput) {
    return postJSON<IListInvoicesResponse>('/invoice.list', input)
  }
}
```

- Once a contract is used by a service, fetcher hook, route loader, and render section, promote it to the repo's domain type owner instead of duplicating local shapes.
- A larger domain component can add visible section comments that match the local doctrine when those comments make the internal order easier to scan.

```tsx
const TeamSwitcher = () => {
  const { t } = useLingui()

  // _State
  const [activeTeamName, setActiveTeamName] = useState<string | null>(null)

  // _Event
  const handleSelectTeam = (teamName: string) => {
    setActiveTeamName(teamName)
  }

  return null
}
```

## Anti-Examples

- Rewriting imports into a personal style that fights the repo formatter.
- Using `type` for every object shape just because it is shorter, then mixing `I`-prefixed names into `type` aliases with no local precedent.

```ts
type IApprovalQueueItem = {
  id: string
  title: string
}
```

- Keeping `import type` available in the repo, then still importing pure types as runtime values without a local reason.
- Using this page to decide file naming, domain naming, or route/shared UI ownership.
- Mixing queries, handlers, refs, and effects in the order they happened to be written when the repo already relies on section order to keep larger files readable.
- Mixing named and default exports randomly inside one repo when local scaffolding already signals a winner.
- Turning `interface` versus `type` into a universal rule without checking the local repo first.
- Leaving reusable domain constants inside type files after the repo has already established a clearer `constants/` owner.
