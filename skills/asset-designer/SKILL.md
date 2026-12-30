---
name: asset-designer
description: Directs website image assets and Agy/Gemini-first dicut work with an explicit Codex fallback. Use for image prompts, overlay-safe crops, Codex source art, web or game asset packs, background removal, transparent PNGs, layer separation, edge cleanup and QA.
---

# /asset-designer

Start at the requested step. For one prompt, read the [image prompt guide](references/image-prompts.md) and return the spec without running production. For Codex source art, provenance or an explicit fallback, read the [Codex production guide](references/codex-production.md). For a full pack, plan the assets first and verify each deliverable below.

## Skill routing

| User intent | Use |
| --- | --- |
| Decide what assets a UI/page needs, filenames, layers, QA, delivery manifest | `asset-designer` |
| Dicut, remove backgrounds, clean edges, or separate layers | `asset-designer` for the contract; Agy/Gemini through `direct-cli` as the first semantic-dicut candidate writer |
| Write/refine one production-ready image prompt/spec | the [image prompt guide](references/image-prompts.md) |
| Have Codex generate/source production-ish asset families | the [Codex production guide](references/codex-production.md); hand selected sources back to this workflow for dicut routing |
| Run a Codex dicut fallback or same-input A/B | the [Codex production guide](references/codex-production.md) after the fallback trigger is named |
| Generate/source/clean sprite-like raster assets | Let the target repo own the runtime contract; use this skill for asset roles and dicut QA, with the [Codex production guide](references/codex-production.md) only for Codex source or fallback lanes |
| Open panes for Cursor/Agy/Codex execution | `direct-cli` as executor layer only |


Recommended chain:

```txt
repo-grounded product/page brief
  -> asset-designer asset plan / manifest
  -> per-asset generation prompts
  -> image generation
  -> inspect native alpha; skip dicut when usable
  -> only if extraction is needed: Agy/Gemini-first dicut, with explicit Codex fallback/A-B
  -> asset-designer QA / delivery notes
```

## Core principle

Start from the website job, not the picture.

Every asset must have a clear role:

- full-bleed hero image
- overlay-safe card image
- product transparent cutout
- ingredient transparent cutout
- chroma-key cutout source
- testimonial/avatar crop
- decorative foreground layer
- contact shadow layer
- background plate
- responsive delivery variant

If the role is unclear, infer the likely web role from the page, component, or surrounding copy before asking for more detail.

## Plan before production

When the user wants an asset pack, define the expected output before any generation or cleanup work starts.

- write the manifest first
- keep the first pass to the minimal useful asset set
- include `filename`, `role`, `ratio`, `format`, `source strategy`, and `expected QA checks` before production begins
- treat background fit, crop behavior, and delivery size as part of the asset definition
- if the manifest is missing a required field, stop and resolve that decision before making files

## Dicut executor routing

For newly generated cutouts, prefer a proven provider-native transparency control and inspect the actual output alpha and compositing. Prompt wording alone does not prove transparency. If native alpha passes, skip dicut; otherwise allow one justified correction before taking the extraction route. Existing opaque sources and required layer separation can enter dicut directly.

For a verified solid key with no foreground overlap, test the deterministic key workflow below on a copy before requesting semantic extraction. Inspect edge detail and partial alpha on contrasting backgrounds. If the key damages the subject or the matte is ambiguous, keep the original and use the semantic route. Never substitute a key for missing source detail.

Use Agy/Gemini as the first semantic-dicut candidate writer on comparable visual extraction work. Resolve and visibly verify the current Agy/Gemini model through `direct-cli`; reject model-selection warnings or silent fallback before sending the real task.

Keep the roles explicit:

- **Main agent** owns scope, manifest, source preservation, provenance, output paths, deterministic checks, integration, and truthful reporting.
- **Agy/Gemini** owns the first candidate matte, despill, component cleanup, and multi-background visual QA.
- **Codex** remains the explicit dicut fallback and same-input A/B lane. Use it when Agy is unavailable, the selected model cannot be verified, Agy damages load-bearing detail, the provider/runtime is Codex-specific, or a same-input comparison visibly favors Codex.
- **Mahiro** owns final visual acceptance. Executor-reported PASS, clean metrics, or pipeline success cannot promote an asset by themselves.

For a collection, start with the hardest representative source. Preserve one identical input for the Agy candidate and any Codex fallback/A-B candidate. Compare actual output pixels at target size on light, dark, checker, and intended-stage backgrounds before choosing the production route. Never switch executors silently; record the attempted route, fallback trigger, winning evidence, and rejected candidate.

Treat semantic extraction as a candidate, not a universal winner. Hair, fur, feathers, translucent material, and soft alpha often benefit from semantic mattes and mathematical despill, but white fur or low-contrast details can be deleted or hardened. When a bounded hybrid visibly performs better, preserve the stronger deterministic outer edge and apply semantic cleanup only inside the proven repair domain.

Keep production proportional: cache immutable source/native/rule fingerprints, recompute only changed assets, verify unchanged assets by hash, and reserve one full-set reproduction for the final boundary instead of rerunning every full-resolution asset after reporting-only changes.

## Operating modes

### Chroma-key option for clear-edged objects

Use this candidate technique for opaque objects on a reasonably uniform key background, not as the default for every cutout. Keep the executor routing above; choosing Agy does not require a semantic model when a bounded deterministic extraction works better.

1. Choose a key color absent from the subject, including edge details and reflections. Do not force green: a green object may need magenta. For generated sources, request a uniform background without cast shadows on it; retain the subject's own shading.
2. Build a color-tolerant background candidate mask, then flood-fill eligible pixels connected to the image borders. Do not flood-fill arbitrary colors or globally delete every pixel matching the key. Preserve the raw source and inspect actual colors rather than assuming the generator emitted the exact requested hex.
3. Inspect enclosed background holes separately, such as inside a handle. Border-connected fill will miss them. Conversely, subject-colored regions matching the key can be removed if connected to the background; connectivity is not semantic protection.
4. Refine the edge matte only where needed to preserve antialiasing and partial coverage. Avoid blanket blur, erosion, or binary alpha that hardens fine edges. Hair, fur, glass, and translucent material may require semantic or hybrid matting instead.
5. Apply selective despill to contaminated edge pixels, preserving genuine subject colors and luminance. Do not globally suppress the green channel; inspect green details and reflected materials for color damage.
6. Crop to meaningful alpha bounds with role-appropriate padding. Inspect faint alpha before choosing a crop threshold so soft detail is not clipped; preserve shared canvas/alignment contracts for asset families.

Check the raw and cutout side by side at target size on light, dark, checker, and intended backgrounds. Verify real alpha, enclosed holes, silhouette, color fidelity, and padding. A PNG extension, successful script, or method description does not establish a ready asset. Treat this recipe as guidance until an actual before/after pair passes inspection; do not present an untested example as proven quality.

### 1. User provides an image

Treat the image as source material to transform.

Workflow:

1. Identify the subject and intended web role.
2. Classify extraction difficulty:
   - simple product/object
   - plant/leaf/fine edge
   - hair/fur/feathers
   - glass/liquid/translucent material
   - strong shadow/reflection
   - low-resolution or compressed source
3. Choose the asset operation:
   - transparent cutout / background removal
   - edge cleanup / defringe
   - transparent bounds trimming
   - shadow separation
   - background plate cleanup
   - responsive crop variants
   - layer split for foreground / shadow / background
4. Preserve the original image. Save derived outputs non-destructively.
5. Validate the result against real web backgrounds and likely crop containers.

Recommended deliverables:

- `subject.png` — transparent master cutout
- `subject.webp` — optimized transparent delivery variant when useful
- `shadow.png` — optional separate soft contact shadow
- `background.jpg` or `background.png` — optional cleaned background plate
- `preview-light.png` and `preview-dark.png` — optional QA composites
- `README.md` or notes describing usage and constraints

### 2. User provides no image

Treat the request as asset direction and create a generation plan.

Workflow:

1. Infer brand/page context from nearby files or the user's description.
2. Decide the needed asset set and filenames.
3. Choose asset mode for each file:
   - `hero-image`
   - `overlay-photo`
   - `photo-card`
   - `transparent-cutout`
   - `chroma-key-cutout-source`
   - `product-transparent-cutout`
   - `ingredient-transparent-cutout`
   - `journal-image`
4. Write one generation prompt per missing asset using the prompt guide.
5. Prefer chroma-key cutout sources when true transparency is unreliable.
6. Keep outputs web-composable: crop safe, edge safe, no fake text, no watermark, no clipped subject.

Recommended deliverables:

- asset manifest with filenames, roles, dimensions/ratios, and prompts
- generated source files if generation tooling is available
- final web assets after cleanup or background removal
- usage notes for CSS layout and crop behavior

## Decision matrix

| Situation | Default choice | Why |
| --- | --- | --- |
| Product/object needs to sit on cards | transparent cutout | composable and reusable |
| Generator cannot produce reliable alpha | chroma-key cutout source | easier local extraction |
| Photo will have text over it | overlay-safe photo | preserves readable copy area |
| Article/card image | journal image, 16:10 | consistent card grid crops |
| Hero/masthead | hero image, 16:9 or 21:9 | responsive wide layout |
| Hair/fur/glass | soft matte/manual cleanup | hard masks usually fail |
| Strong shadow needed | separate shadow layer | avoids baked-in halo problems |
| Unknown page context | inspect surrounding UI first | asset role drives the output |

## Cutout quality checklist

Before declaring a cutout ready, check:

- transparent corners are actually transparent
- subject is not clipped
- edges have no obvious fringe or chroma spill
- fine details are not destroyed
- asset works on light and dark backgrounds
- padding is sufficient for CSS transforms and responsive placement
- transparent bounds are trimmed unless intentional layout-safe padding is needed
- shadow is absent or separated unless intentionally baked in
- output filename reflects asset role, not just subject name

## Layering rules

Separate layers when it improves layout control.

Common layer split:

```txt
asset-name/
  subject.png
  shadow.png
  background.jpg
  preview.png
  notes.md
```

Use separate `shadow.png` when:

- the subject needs grounding on cards
- the same cutout may appear on different backgrounds
- extraction creates dirty edge halos around the original shadow

Keep shadow subtle, neutral, and independent from the subject alpha when possible.

## Generation planning rules

When generating missing assets:

- define the expected output before generation or editing
- specify the web role first
- specify ratio/canvas and output format
- specify crop safety and padding
- prohibit text, logos, watermarks, labels, and clipped edges
- for cutouts, choose true alpha or chroma-key source explicitly
- for photo assets, reserve overlay-safe negative space when needed
- generate fewer, more useful assets over many generic images
- no placeholder assets, no dummy fillers, no empty shells

## Replacing artwork on an existing page

1. Inventory visible placements across the agreed page scope before generating or swapping assets.
   Include alternate states and responsive or theme-specific media where the page has them.
2. Map each placement to its content owner, source file, and rendered crops or derived assets.
   Check shared consumers on other routes and dependent images such as gallery covers. For each,
   record whether to replace, regenerate, or retain it; do not silently broaden the page scope.
3. Verify the new artwork in the actual page and its affected consumers, not just the raw files.
   Check the displayed crop, alt text, and content pairing; regenerate stale derivatives from the
   updated source or page.
4. When removal is in scope, retire superseded delivery files only after checking their references
   and confirming the affected consumers load the replacements. Keep original source or generation
   receipts separate from the shipped bundle unless their removal is also requested.

## Acceptance checks

Before delivery, verify the asset pack against the intended use.

- check the outputs on light, dark, and real page backgrounds
- check the outputs inside the target crop containers
- confirm the subject is not clipped and the padding still works
- confirm every manifest row maps to a real delivered file
- confirm no placeholder assets remain in the pack

## Deterministic RGBA & contrast QA helper

Run the bundled zero-dependency Bun script (`$SKILL_DIR` is the installed `asset-designer` directory) for deterministic PNG checks and cleanup across any image provider:

```bash
# Inspect alpha extrema, corner pixels, trim bounds, and border-anchor spans (read-only)
bun "$SKILL_DIR/scripts/asset-qa.ts" inspect-alpha --src <path.png> [--json]

# Despeckle isolated alpha residue and bleed-fill transparent RGB (native size, non-destructive)
bun "$SKILL_DIR/scripts/asset-qa.ts" clean-rgba --src <path.png> --out <path.png> \
  [--bleed R,G,B] [--flip-x] [--min-neighbors 80] [--window-radius 12] \
  [--split-left <l.png> --split-right <r.png>] \
  [--webp-out <path.webp> [--webp-quality 88]] [--json]

# Audit WCAG 2.1 pixel contrast behind text boxes on a rendered PNG screenshot
bun "$SKILL_DIR/scripts/asset-qa.ts" check-contrast --image <path.png> \
  --boxes <boxes.json> [--min-ratio 4.5] [--max-luma-std 0.2] [--allow-busy-bg] [--json]
```

- Inline regions are also accepted via repeatable `--region "label|color|x0,y0,x1,y1[|fontSize[|fontWeight]]"` (hex, comma `rgb()/rgba()`, or CSS Color 4 space-separated `rgb()`; `0..1` normalized coordinates auto-scale to image dimensions).
- PNG inspection, cleanup, and contrast checks use only built-in Bun/Node modules (no `npm install`, `sharp`, or provider SDK). `--webp-out` invokes `cwebp -exact` only when explicitly requested and available on `PATH`.
- `clean-rgba` preserves native dimensions, defaults `--bleed` to the median RGB of visible pixels, and refuses to overwrite `--src`.
- These checks are supporting deterministic evidence only. They do not replace side-by-side multi-background visual inspection or Mahiro's visual acceptance.

## Response format

For planning or reviewing an asset task, return:

```md
Intent: <transparent cutout | layer split | generate assets | crop variants | cleanup>
Inputs: <provided images or none>
Asset roles: <list roles>
Recommended workflow: <steps>
Deliverables: <filenames and formats>
Risks: <hair/fur/glass/shadow/crop/fringe/etc>
Prompts needed: <yes/no; use the prompt guide if yes>
```

For a concrete asset pack, return a manifest:

```md
| filename | role | ratio | format | source strategy | expected QA checks | notes |
| --- | --- | --- | --- | --- | --- | --- |
```

## Examples

### Provided image to layer plan

User request:

```txt
Cut out this product image and make it usable on a landing page card.
```

Asset-designer response:

```md
Intent: transparent cutout + optional shadow separation
Inputs: provided product image
Asset roles: product transparent cutout, contact shadow layer, preview composite
Recommended workflow:
1. Preserve the original file unchanged.
2. Remove the background with soft edges.
3. Trim transparent bounds to the visible product unless intentional layout-safe padding is needed.
4. Separate the contact shadow if it is useful for grounding.
5. Export a transparent master PNG and an optimized WebP variant.
6. QA on warm cream, white, dark green, and the target card background.
Deliverables: product-subject.png, product-subject.webp, product-shadow.png, product-preview.png, notes.md
Risks: label fidelity, edge halo, baked-in shadow, clipped product corners
Prompts needed: no, unless a replacement or missing angle must be generated with the prompt guide
```

### No image to asset manifest

User request:

```txt
Create assets for a botanical nutrition landing page ingredient grid.
```

Asset-designer response:

```md
| filename | role | ratio | format | source strategy | expected QA checks | notes |
| --- | --- | --- | --- | --- | --- | --- |
| olive-leaf-source.png | chroma-key cutout source | 1:1 | PNG | generate from prompt | clean key edge, no crop loss, works on light and dark backgrounds | use #ff00ff key for green subject |
| tonic-vessel-source.png | chroma-key cutout source | 4:5 | PNG | generate from prompt | label-free, stable silhouette, crop-safe on card frame | no labels, no floor plane |
| avocado-card.jpg | full-bleed photo card | 4:5 | JPG/PNG | generate from prompt | text-safe area, no clipped subject, works in narrow card crops | crop-safe with no text |
| mineral-powder-source.png | chroma-key cutout source | 1:1 | PNG | generate from prompt | generous padding, edge clarity, no placeholder fill | preserve generous padding |
```

## When to ask one question

Ask only when the answer materially changes the workflow:

- whether the final asset must be a true transparent PNG or a chroma-key cutout source is acceptable
- whether a provided image's identity/product details must be preserved exactly
- whether the output is for a specific page/component with strict dimensions
- whether manual cleanup quality is expected or a quick draft is enough

Otherwise choose the safest production default and proceed.

## Pairing

- Use the [image prompt guide](references/image-prompts.md) for prompt rewriting and generated-asset prompt doctrine.
- Use `imagegen` when actual raster generation or editing is required.
- Use the target repo's approved product/page brief when the asset plan belongs to a larger landing-page or UI handoff.
- See [provenance](references/provenance.md) and [`THIRD-PARTY-NOTICES`](THIRD-PARTY-NOTICES) for the adapted Apache-2.0 algorithms behind `scripts/asset-qa.ts`.
