# ChatGPT Plugin Context: Compass Conversion

## Short Summary

Compass Conversion is a Figma plugin, also described in `package.json` as `compass-ui-swap`, for helping migrate selected Figma component instances to Compass UI library components. It analyzes selected instances, suggests Compass component matches, and attempts to swap each instance to the matching Compass component while preserving layout and common overrides.

Use this file as a compact project brief for ChatGPT or another coding agent before editing, debugging, or extending the plugin.

## What The Plugin Does

1. Opens a Figma plugin UI panel named **Compass UI Swap**.
2. Checks whether components are available in the current Figma file or through existing library-backed instances.
3. Lets the user select component instances in Figma and click **Analyze Selection**.
4. Reads the selected `INSTANCE` nodes and their `mainComponent` references.
5. Finds candidate Compass components using exact or fuzzy component-name matching, with a small visual similarity score.
6. Displays matches in the React UI, including exact, fuzzy, manual, or no-match status.
7. Lets the user run **Swap Components** for selected matches.
8. Attempts to preserve position, size, constraints, rotation, effects, text overrides, boolean overrides, and some nested component property overrides.
9. Reports swap progress and final per-instance success, warnings, and errors.

## Source Of Truth

The active source files are under `src/`:

- `src/code.ts`: Main Figma plugin sandbox code. It can access the Figma document through the `figma` API, opens the UI, handles messages from the UI, analyzes the selection, performs swaps, validates results, and posts progress/results back to the UI.
- `src/ui.tsx`: React UI rendered inside the plugin iframe. It sends messages to the plugin controller, displays validation state, match results, progress, and swap results.
- `src/ui.html`: Minimal HTML shell for the React UI.
- `src/utils/matcher.ts`: Component discovery and matching logic.
- `src/utils/overrides.ts`: Override extraction and reapplication logic.
- `src/utils/validator.ts`: Validation helpers for library availability, selection shape, compatibility, swap success, layout preservation, and no-detachment checks.

Generated/runtime files:

- `code.js`: Built plugin controller output referenced by `manifest.json`.
- `ui.js`: Built React UI bundle.
- `ui.html`: Copied UI shell.

Do not treat the root-level `code.ts` as active source. It appears to be the original Figma starter-template example for creating rectangles. The build script uses `src/code.ts`, not root `code.ts`.

## Build And Manifest

- Plugin manifest: `manifest.json`
- Plugin name: `Compass Conversion`
- Main entry: `code.js`
- UI entry: `ui.html`
- Figma editor type: `figma`
- Document access: `dynamic-page`
- Network access: `allowedDomains: ["none"]`
- Build command: `npm run build`
- Watch command: `npm run build:watch`

The build script `build.js` uses esbuild to bundle:

- `src/code.ts` -> `code.js`
- `src/ui.tsx` -> `ui.js`

It then injects the contents of `src/ui.html` into `code.js` by replacing `__html__`, and copies `src/ui.html` to root `ui.html`.

## Message Flow

The plugin controller and UI communicate through Figma plugin messages:

- UI -> controller: `request-validation`
- Controller -> UI: `library-validation`
- UI -> controller: `test-connection`
- Controller -> UI: `test-response`
- UI -> controller: `analyze-selection`
- Controller -> UI: `selection-validation` if no component instances are selected
- Controller -> UI: `matches-found` with matched components and selected instances
- UI -> controller: `swap-components`
- Controller -> UI: `swap-progress`
- Controller -> UI: `swap-complete`
- UI -> controller: `cancel`
- Controller -> UI: `error` on caught failures

## Matching Behavior

`src/utils/matcher.ts` discovers candidate components by scanning all pages for:

- Local `COMPONENT` nodes.
- Library-backed components reachable through existing `INSTANCE.mainComponent` references.

For each selected original component, matching works as follows:

- Normalize names by lowercasing and removing non-alphanumeric characters.
- Return an exact match when normalized names are identical.
- Otherwise compute fuzzy similarity with Levenshtein distance.
- Combine name similarity and visual similarity into one score:
  - 70% normalized-name similarity.
  - 30% visual similarity.
- Visual similarity compares size, child count, and fill-count shape.
- Fuzzy matches must score above `0.6`.
- Manual mappings are supported by the matcher API, but the current UI does not expose a complete manual mapping workflow.

## Override Preservation

`src/utils/overrides.ts` currently attempts to preserve:

- Instance position.
- Instance size.
- Constraints.
- Rotation.
- Effects.
- Text component properties.
- Boolean component properties.
- Some nested text and boolean component property overrides.

Important gaps:

- `instanceSwaps` are collected as placeholders but not reapplied.
- `colorOverrides` exists in the `ComponentOverrides` interface but is not currently populated or applied.
- Override reapplication depends on compatible property names and similar nested instance structure between the original and target components.

## Validation Behavior

`src/utils/validator.ts` includes checks for:

- Whether any local or referenced library components are discoverable.
- Whether the selection contains component instances.
- Large size differences between original and target components.
- Whether an instance stayed valid and attached after swapping.
- Whether position and size changed during swapping.

Current Compass-library validation is broad: it treats any local component or component referenced by an instance as available. It does not prove that those components are from the Compass library specifically.

## Current Implementation Risks

- The active source includes debug `fetch("http://127.0.0.1:7243/...")` instrumentation in `src/code.ts` and `src/ui.tsx`. These calls are caught and ignored, but `manifest.json` declares no network access, so they should not be relied on in Figma.
- The UI includes a visible debug panel showing connection state, message count, last message type, match count, selected count, and first-match keys.
- `validateSelection` is imported in `src/code.ts` but is not currently used.
- `manualMappings` state exists in the UI and matcher, but there is no visible UI for choosing manual mappings.
- The swap code currently assigns `instance.mainComponent = targetComponent`; verify this against the current Figma plugin API before relying on it. If the API requires a swap method instead, update the implementation and tests accordingly.
- The success result stores `oldComponentName` after the swap using `instance.mainComponent.name`, which may report the new component name instead of the original name.
- The project README is still the generic Figma TypeScript plugin template and does not describe the Compass Conversion behavior.

## Recommended Future Work

High-priority fixes:

- Replace or validate the component-swap mechanism against the current Figma Plugin API.
- Capture the original component name before swapping so result reporting is accurate.
- Remove debug instrumentation or gate it behind a local debug flag.
- Make Compass-library validation Compass-specific instead of accepting any component.
- Add a real manual mapping UI or remove unused manual mapping state.

Useful quality improvements:

- Replace the template README with project-specific setup and usage instructions.
- Add tests or fixture-driven checks for matching and override-preservation behavior.
- Decide whether generated files should be committed, and document the convention.
- Add type-checking to the verification flow because esbuild bundling alone will not catch all TypeScript issues.
