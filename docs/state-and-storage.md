# State and storage

## The State object

`State` ([src/state.ts](../src/state.ts)) is the full dress-up: plain JSON with no class instances, DOM nodes or functions.

| Field | Meaning |
| --- | --- |
| `gopher.view` | `front` / `three-quarter` / `side` / `back` |
| `gopher.flip` | Mirrored (facing left) |
| `gopher.pose`, `gopher.expr` | Pose ID (`POSES`) and expression ID (`expressions.ts`) |
| `gopher.cheek`, `cheekColor` | Blush mode `auto` / `on` / `off` and its color |
| `gopher.body`, `skin`, `line` | Body color, muzzle/hands/feet color, line/pupil/nose color |
| `acc` | Worn and held item names (keys of `ITEMS`) |
| `effects` | Effect IDs (keys of `EFFECTS`) |
| `colors` | Per-item color, keyed by layer ID (`acc:<name>`, `fx:<id>`) |
| `offsets` | Per-layer move: `{ x, y, s (scale), r (rotation in degrees), f (mirrored left-right) }`, keyed by layer ID. Missing or all-default = not moved |
| `order` | User-chosen stacking order of every layer, back → front. `null` = default order |
| `scene.size` | Canvas shape (key of `SHAPES` in `figure.ts`) |
| `scene.bg`, `bgColor` | Background `none` / `color` / `dots` / `rays` and its color |
| `scene.shadow`, `zoom`, `x`, `y` | Shadow under the feet, gopher size, position (% of canvas) |
| `scene.texts` | Up to 10 text boxes |
| `scene.images` | Up to 10 user images. Holds only an asset ID; the image data is in `assets.ts` |
| `scene.outline`, `outlineColor` | Sticker outline width (0 = none) and color |

### Layer IDs

| ID | Layer |
| --- | --- |
| `part:<name>` | A part of the gopher's body: `ears`, `arms`, `feet`, `tail`, `body`, `outline` (outline redrawn over clothes), `near-arm`, `front-hands`, `face`, `chin-arm`. Only the parts the current view and pose draw are present |
| `acc:<item>` | A worn or held item |
| `acc:<item>:back` | The part of an item that sits behind the body (a cape, a backpack) when the item also has a part in front |
| `fx:<effect>`, `text:<0-9>`, `img:<0-9>` | Effects, text boxes, user images |

See [src/layers.ts](../src/layers.ts).

- Every layer is stacked by the same mechanism: `layerOrder(s)` merges `order` with the layers present now. A layer not in `order` is inserted right after the layer before it in the default order.
- The default order is the gopher's pieces (from `pieceIds()` in `gopher.ts`; it depends on view, pose and items), then images, effects and text. A held item's default place, in front of or behind the hand, comes from `heldOverHandAuto()`.
- No combination is forbidden. A strange stacking is the user's choice, and "Reset stacking order" (`order = null`) brings back the default. A saved order keeps the parts where they were, so after a pose change a held item may need restacking.
- Offsets and colors belong to `acc:<item>`; `acc:<item>:back` uses them too (`baseLayer()`). Selecting or dragging any `part:` moves the whole gopher.

## Validation: `normalize()`

Never trust data from outside. Browser storage, share links, settings files and SVG metadata may be old, hand-edited or malicious. `normalize(raw)` builds a fresh `State` from defaults and copies over only values whose type and range are valid:

- Numbers are clamped to their ranges (`ZOOM_RANGE`, `POS_LIMIT`, `OFFSET_LIMITS`, …).
- Colors must be `#rrggbb` and are lowercased.
- Enums must be one of the known values. A pose that cannot be drawn in the view falls back to `stand`.
- Lists and maps are size-limited, and their IDs are de-duplicated.

## Undo: `Store`

`Store` keeps up to 100 JSON snapshots for undo and redo.

- `update(fn)` makes one undo step.
- `update(fn, true)` merges with the previous change if it happened within 600 ms. Sliders and color pickers use this.
- `update(fn, 'start')` always starts a new step; the next `true` updates merge into it. Dragging uses this.
- `assetRefs()` lists the image assets referenced by the history, so that undo can bring a deleted image back.

## Where data is saved

All keys are defined in [src/storage-keys.ts](../src/storage-keys.ts).

| Key | Storage | Content |
| --- | --- | --- |
| `gopher-generator:state` | localStorage | The State (saved 300 ms after the last change, and on `pagehide`) |
| `gopher-generator:save` | localStorage | Export format and long-side size |
| `gopher-generator:assets` | localStorage | Image data (`asset ID → data URL`) for images in use or in the undo history |
| `gopher-generator:lang` | localStorage | Chosen language |
| `gopher-generator:tab` | sessionStorage | Open tab (restored after a reload) |

localStorage holds about 5 MB per site. Images are downscaled to at most 1600 px on the long side, and each image is capped at about 1.6 M characters of data URL. If saving fails, the user is told once to export a settings file instead.

## Share links

`#s=<base64url of the State JSON>` ([src/app/persist.ts](../src/app/persist.ts)). On load, the hash is read, validated with `normalize()` and removed from the address bar. User images are **not** included (they are too large); the user is told so.

## Settings files

Written by [src/settings.ts](../src/settings.ts):

```json
{
  "app": "gopher-generator",
  "version": 1,
  "savedAt": "2026-01-01T00:00:00.000Z",
  "state": { "...": "the State" },
  "save": { "format": "png", "long": 1080 },
  "assets": { "a0123456789ab": "data:image/png;base64,..." }
}
```

- Exported SVG files contain the same object, without `save`, in `<metadata id="gopher-generator">`. "Load settings" accepts the JSON file or an exported SVG; anything without `"app": "gopher-generator"` is rejected.
- A file with a newer `version` than `FILE_VERSION` is rejected with a message, rather than read wrongly.
- Files over 20 MB are rejected.

## Saved data compatibility

The site is not published yet, so there is no old data to support: the format above is the only one. Once it is published, people will keep links, settings files and SVGs for a long time. From then on:

1. Do not change the storage keys or `APP_ID` (`gopher-generator`).
2. Do not rename or remove an ID that may be saved (item names, effect IDs, pose IDs, expression IDs, canvas shape keys, part names) without rewriting the old value to the new one in `normalize()`.
3. When you add a State field, give it a default in `DEFAULT_STATE` and validation in `normalize()`. Old data lacks the field and must get the default.
4. If the settings file format changes incompatibly, bump `FILE_VERSION` and keep reading the old version.
5. Add a test in `src/__tests__/state.test.ts` for every migration.
