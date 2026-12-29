# Development

## Requirements

- Node.js 20 or later (see `.nvmrc`)
- No runtime dependencies. Dev tools only: TypeScript, Vite, Vitest, esbuild.

## Setup

```sh
npm install
npm run dev
```

Open http://localhost:5173. Add `?lang=ja` (or any supported code) to the URL to view another language.

## npm scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm test` | Run the tests once (Vitest) |
| `npm run test:watch` | Re-run tests on every save |
| `npm run typecheck` | TypeScript type check (`tsc --noEmit`) |
| `npm run i18n` | Check translations: missing keys, unused keys, `{0}` placeholder mismatches |
| `npm run build` | Type check, then build the static site into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run check` | **Everything CI runs**: type check → tests → translation check → build |

Run `npm run check` before every commit. GitHub Actions ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) runs it on every push to `main` and on every pull request.

## Tests

Tests live in [src/__tests__/](../src/__tests__/) and run in Node (no browser).

| File | Covers |
| --- | --- |
| `state.test.ts` | `normalize()` validation, the undo/redo `Store` |
| `layers.test.ts` | Layer ordering and moving layers / worn items |
| `actions.test.ts` | State operations: wearing items, effects, poses and views, randomize |
| `shapes.test.ts` | Color substitution (`paint`), recoloring (`retint`), body outline edges |
| `render.test.ts` | Smoke test: every pose × view, expression × view, item × view and effect renders without errors and produces balanced SVG |
| `zip-persist.test.ts` | ZIP output, safe file names, share-link encoding |

Anything that does not touch the DOM belongs in a pure module (see [architecture.md](architecture.md)) so it can be tested here. UI code in `src/app/` is checked manually in the browser.

## Checking the drawings

Tests only prove that drawings render; they cannot judge how they look. To check the shapes visually:

- Open **http://localhost:5173/gallery.html** while `npm run dev` is running. It shows every view × pose, every expression, every item in three views, recoloring examples and every effect on one page. It is a dev-only page and is not part of the build.
- In the app, use the 🎲 button to try random combinations.

## Debugging aids (dev server only)

- `window.store` — the state store. `store.state` is the current state; `store.undo()` / `store.redo()`.
- `window.layout` — `layout(store.state)` returns the canvas layout.
- `window.__i18nMissing` — the set of texts that had no translation in the current language. Missing texts are also logged as `[i18n] missing: …`.

## Code style

- 2-space indentation, LF line endings, UTF-8 (`.editorconfig`, `.gitattributes`).
- No formatter is enforced. Match the style of the surrounding code: compact, short helper functions, comments explain *why*.
- TypeScript is strict (`noUnusedLocals`, `noUnusedParameters`).
- Write comments and docs in English.
