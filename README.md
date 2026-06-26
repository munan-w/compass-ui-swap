# Compass Conversion

Compass Conversion is a Figma plugin for migrating selected component instances to Compass UI library components. The package name is `compass-ui-swap`, and the plugin UI is titled **Compass UI Swap**.

The plugin analyzes the current Figma selection, finds candidate Compass component matches, lets the user choose which matches to swap, and then swaps the selected instances while trying to preserve layout and common component overrides.

## What This Is

This project is a custom Figma plugin built with TypeScript, React, and esbuild. It is intended for files that already contain components or component instances that can be used as the available Compass component set.

The main workflow is:

1. Open the plugin in Figma.
2. Select one or more component instances.
3. Click **Analyze Selection**.
4. Review exact, fuzzy, or missing component matches.
5. Choose the matches to apply.
6. Click **Swap Components**.
7. Review per-instance success, warning, and error results.

## Source Of Truth

The active implementation lives in `src/`:

- `src/code.ts` - Figma plugin controller code. It opens the UI, reads the Figma document, validates the selection, finds matches, performs component swaps, reapplies overrides, and posts progress/results back to the UI.
- `src/ui.tsx` - React iframe UI. It displays library status, selection errors, match results, swap progress, and final swap results.
- `src/ui.html` - HTML shell for the React UI bundle.
- `src/utils/matcher.ts` - Component discovery and exact/fuzzy matching.
- `src/utils/overrides.ts` - Override extraction and reapplication.
- `src/utils/validator.ts` - Library, selection, compatibility, swap, and layout validation helpers.

Generated/runtime files are written at the repo root:

- `code.js` - Bundled plugin controller referenced by `manifest.json`.
- `ui.js` - Bundled React UI.
- `ui.html` - Built UI HTML with the UI bundle injected.

The root-level `code.ts` is the original Figma starter-template rectangle example. It is not the active plugin entry point. Use `src/code.ts` for real controller changes.

For deeper AI/editor context, see `CHATGPT_PLUGIN_CONTEXT.md`.

## Build And Run

Install dependencies:

```sh
npm install
```

Build the plugin:

```sh
npm run build
```

Rebuild while editing source files:

```sh
npm run build:watch
```

Lint the project:

```sh
npm run lint
```

In Figma, import the plugin using `manifest.json`.

## Manifest

`manifest.json` defines:

- Plugin name: `Compass Conversion`
- Main entry: `code.js`
- UI entry: `ui.html`
- Editor type: `figma`
- Document access: `dynamic-page`
- Network access: no allowed domains

Because network access is disabled, this plugin should not depend on remote services at runtime.

## How Matching Works

`src/utils/matcher.ts` builds a candidate component list by scanning:

- Local `COMPONENT` nodes on all pages.
- Library-backed components reachable through existing `INSTANCE.mainComponent` references.

For each selected instance's main component, the matcher:

1. Normalizes component names by lowercasing and removing non-alphanumeric characters.
2. Returns an exact match when normalized names are identical.
3. Otherwise computes a fuzzy score using Levenshtein name similarity plus a small visual similarity check.
4. Treats matches above the current threshold as fuzzy matches.
5. Returns `none` when no candidate is strong enough.

The matcher supports manual mappings in the API, but the current UI does not expose a full manual mapping workflow.

## How Swapping Works

`src/code.ts` receives selected matches from the UI, then for each selected instance:

1. Reads the original main component.
2. Finds the target component locally or through an instance that references it.
3. Extracts current overrides.
4. Calls `instance.swapComponent(targetComponent)`.
5. Reapplies supported overrides.
6. Validates that the result is still an attached instance.
7. Reports warnings/errors to the UI.

If a swap fails, the code attempts to roll the instance back to its original component and reapply the saved overrides.

## Override Preservation

The plugin currently tries to preserve:

- Position and size.
- Constraints.
- Rotation.
- Effects.
- Direct text component properties.
- Direct boolean component properties.
- Some nested text and boolean component property overrides.

Known gaps:

- Instance swap overrides are collected but not reapplied.
- Color override support is represented in types but is not populated or applied.
- Nested override preservation depends on compatible names and similar nested structure between source and target components.

## Current Caveats

- Compass-library validation is broad. It treats any local component or referenced library component as available; it does not prove the component belongs to the Compass library.
- Matching is name-driven with a visual fallback. Similar names can produce false positives, and renamed Compass components can be missed.
- Generated files live beside source files, so check `src/` and `build.js` before treating root files as authoritative.
- There is no automated test suite in this repo right now.
- The build uses esbuild bundling. It does not replace a dedicated TypeScript typecheck step.

## Project Structure

```text
.
|-- manifest.json
|-- package.json
|-- build.js
|-- README.md
|-- CHATGPT_PLUGIN_CONTEXT.md
|-- code.ts
|-- code.js
|-- ui.js
|-- ui.html
`-- src
    |-- code.ts
    |-- ui.tsx
    |-- ui.html
    `-- utils
        |-- matcher.ts
        |-- overrides.ts
        `-- validator.ts
```

## Recommended Next Improvements

- Make Compass-library detection Compass-specific instead of accepting any component.
- Add a manual mapping UI or remove unused manual mapping state.
- Add fixture-based tests for component matching and override preservation.
- Add a typecheck script so verification can run `tsc --noEmit`.
- Decide whether generated root files should be committed, and document that convention.
