# Upstream provenance

## Source

- Upstream repository: <https://github.com/google-gemini/demolab>
- Consulted source file: `skills/nano-banana-parallax/scripts/layer_pipeline.mjs`
- Pinned revision: `19edd061dae1c4d792928177b7b8a16f0de8e7b6`
- Upstream license: Apache-2.0; full text and attribution notice are preserved in [`../THIRD-PARTY-NOTICES`](../THIRD-PARTY-NOTICES)

## Adapted scope

`scripts/asset-qa.ts` adapts four deterministic image-QA algorithms from the upstream script:

- O(W*H) 2D summed-area box despeckling (`boxSum2d`)
- transparent-pixel RGB bleed fill, optional horizontal mirroring, and left/right flank splitting
- outer 4px border-anchor detection and visible/solid alpha span reporting
- multi-metric WCAG 2.1 pixel-contrast auditing (median, worst-15%, `3x2`/`2x2` sub-cell minimum, bottom-30% last-line p20, and background luminance standard deviation)

The upstream `@google/genai` image-generation flow, `sharp` and `playwright` dependencies, `package-lock.json`, prompt templates, and full `nano-banana-parallax` skill body were not imported.

## Mahiro-local changes

The following are local engineering and policy decisions:

- rewritten in strict TypeScript using only Bun/Node built-in modules (zero npm runtime dependencies)
- pure-TypeScript non-interlaced PNG codec (`decodePng` / `encodePngRgba`) supporting color types 0, 2, 3, 4, and 6 with `PLTE` and `tRNS`
- optional `--webp-out` export via external `cwebp -exact` when installed on `PATH`
- provider-agnostic CLI that preserves native source dimensions (no forced 4K resize) and refuses in-place overwrites of `--src`
- auto-bleed default derived from the median RGB of visible pixels instead of a dark slate-teal constant
- added `cornerAlphas`, `alphaMin`/`alphaMax`, and `trimmedBounds` to `inspect-alpha`
- added CSS Color 4 space-separated `rgb()` syntax (including percentage alpha) and `--json` output across all subcommands
- positioned as supporting deterministic QA evidence alongside multi-background visual inspection and human acceptance, never a replacement
