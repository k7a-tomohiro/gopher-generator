# Architecture

Gopher Generator is a static site. Everything runs in the browser; there is no server and no database. User data is kept in the browser's `localStorage`, in share links, and in exported settings files.

## Data flow

The UI updates in one direction:

```
user action
  → set(s => …)            change the State (src/app/context.ts)
  → Store notifies          (src/state.ts)
  → refresh()               schedule one redraw per animation frame (src/app/main.ts)
  → next frame:
      renderPreview()       redraw the preview SVG from the State (src/figure.ts)
      sync() of every always-visible control and of the open tab's controls
  → 300 ms later: save the State and image assets to localStorage
```

- **State** ([src/state.ts](../src/state.ts)) is plain JSON. The same object is used for browser storage, undo/redo, share links and settings files. Anything read from outside goes through `normalize()`. Details: [state-and-storage.md](state-and-storage.md).
- **UI-only state** (`ui` in [src/app/context.ts](../src/app/context.ts)) holds things that are not saved or undone: the selected layer, "match expression to pose", the circle-crop guide.
- **Controls** ([src/app/ui.ts](../src/app/ui.ts)) are functions that return a `Control` = `{ el, sync }`. A control never writes the State directly; it calls `set()`. `sync()` makes the element match the current State.
- **Drawing** produces SVG markup strings. Colors are written as classes (`body`, `skin`, `line`, …) and replaced with real attributes at the end by `paint()` ([src/shapes.ts](../src/shapes.ts)).

## Source layout

```
.
├── index.html               App entry
├── gallery.html             Dev-only parts gallery (not built)
├── public/favicon.svg
├── scripts/i18n-keys.mjs    Collects translation keys and checks src/locales/
├── design/                  Blueprint figures and the Python scripts that draw them
├── docs/                    This documentation
└── src/
    ├── boot.ts              Entry: loads translations, then imports app/main.ts
    │
    │  Drawing — builds SVG strings, no DOM, testable
    ├── gopher.ts            The gopher: views, eyes, expressions, poses (source of truth for shape numbers)
    ├── body.ts              Body outlines and edges() (left/right edge at a given height)
    ├── items.ts             Item types, categories, layering order
    ├── items/               Item definitions: hats, head, face, clothes, neck, hand (+ shared helpers in kit.ts)
    ├── effects.ts           Effects: comic symbols drawn around the gopher
    ├── expressions.ts       Expression list as shown in the UI (groups and order)
    ├── shapes.ts            Small shapes, class → color substitution (paint), recoloring (retint), unique ids
    ├── figure.ts            Canvas layout and full rendering: background, shadow, layers, text
    ├── svg.ts               Tiny helpers to create SVG elements
    │
    │  State and data
    ├── state.ts             State type, defaults, normalize(), undo Store, pose and view lists
    ├── actions.ts           State operations (wear item, randomize, …). No DOM
    ├── layers.ts            Layer IDs, names and ordering
    ├── settings.ts          Settings file (JSON, or embedded in exported SVG): write and read
    ├── assets.ts            Store for user-added image data (the State only keeps an ID)
    ├── export.ts            Export to SVG / PNG / JPG / WebP
    ├── zip.ts               Uncompressed ZIP writer for batch export
    ├── storage-keys.ts      localStorage / sessionStorage keys (never change them)
    ├── i18n.ts              t(), language selection
    ├── locales/             Translations, one JSON per language (English needs none)
    │
    │  UI
    ├── app/main.ts          Page assembly, tabs, redraw loop, drag & drop of files, keyboard shortcuts
    ├── app/context.ts       store, S(), set(), ui, refresh(), select()
    ├── app/persist.ts       Browser storage and share links
    ├── app/ui.ts            UI controls (button, slider, color, chips, segmented, toggle, …)
    ├── app/thumbs.ts        Thumbnails for choice lists (cached)
    ├── app/preview.ts       Preview SVG and dragging on it
    ├── app/selection.ts     Moving / reordering the selected layer
    ├── app/selection-bar.ts The "Selected" bar under the preview
    ├── app/output.ts        Download, copy, share link, batch ZIP, settings import/export
    ├── app/tabs/*.ts        One file per tab
    │
    ├── __tests__/           Tests
    ├── gallery.ts           Script for gallery.html
    └── style.css
```

## Module dependencies

Dependencies point in one direction:

```
app/  →  actions / figure / state / layers / settings / export  →  gopher / items / effects  →  shapes / body / svg
```

- Drawing modules (`gopher.ts`, `items/`, `effects.ts`, `shapes.ts`, `body.ts`) must never import from `app/`, and must not use the DOM. This keeps them testable in Node.
- `app/selection.ts` must not import `app/preview.ts` (preview imports selection). The selection bar, which needs both, lives in `app/selection-bar.ts`.

## Load order and translations

`boot.ts` calls `initI18n()` first and imports `app/main.ts` only after it finishes. Some modules call `t()` while they load (for example `SHAPES` in `figure.ts`, `expressions.ts`, and every tab). They would get untranslated text if they loaded earlier. Keep these modules out of the static import graph of `boot.ts`. See [i18n.md](i18n.md).

## Rendering pipeline

1. `figure.ts` `layout(state)` decides the canvas size (from the canvas shape) and where the gopher stands (zoom, x, y).
2. `render(svg, state)` draws the background and the shadow, then each layer in one stacking order (`layers.ts` `layerOrder`): the gopher's body parts and items, user images, effects and text, mixed in any order the user chose. A sticker outline, if enabled, wraps all layers in an SVG filter.
3. Each layer's offset (move, scale, rotation, mirror) becomes one transform around the layer's center (`moveTransform` in `svg.ts`).
4. The gopher (`gopher.ts` `gopherPieces`) is drawn in **gopher coordinates** (viewBox `0 0 400 500`, center line x = 200) as separate pieces: one per body part (`part:<name>`) and per item (`acc:<item>`, plus `acc:<item>:back` for a part behind the body). Each piece carries its own pose, lift and flip transforms, so pieces can be stacked in any order; each is placed with the same canvas transform. Items bend with the pose and flip with the gopher. `gopherMarkup` returns the gopher alone, stacked in the user's order.
5. Every layer group carries `data-layer="<layer id>"`. The preview uses this to find what was clicked and dragged.
6. Export (`export.ts`) renders the same SVG into an offscreen element, embeds the settings in `<metadata id="gopher-generator">` and, for raster formats, draws it onto a canvas.
