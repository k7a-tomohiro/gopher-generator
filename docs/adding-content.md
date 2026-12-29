# Adding content

Recipes for the most common changes. After any of them:

1. Check the result on http://localhost:5173/gallery.html (`npm run dev`).
2. Run `npm run i18n` and add translations for new names to every file in `src/locales/` ([i18n.md](i18n.md)).
3. Run `npm run check`.

Follow [drawing-guidelines.md](drawing-guidelines.md) for anything you draw.

## Items (worn and held)

Add an entry to the category file in [src/items/](../src/items/) (`hats.ts`, `head.ts`, `face.ts`, `clothes.ts`, `neck.ts`, `hand.ts`). It appears in the UI with a thumbnail automatically.

```ts
cap: {
  label: 'Cap',                        // English name; it is also the translation key
  cat: 'hat',                          // hat / head / face / clothes / neck / hand
  tint: ['#3B82F6', '#2563EB'],        // recolorable colors; tint[0] is the base color (optional)
  views: ['front', 'three-quarter'],   // views it can be drawn in (optional; default all)
  draw: L => [['hat', `<path class="line" fill="#3B82F6" d="…"/>`]],
},
```

- `draw(L)` returns a list of `[slot, svg]`. The coordinates are gopher coordinates (viewBox `0 0 400 500`). Slots:
  - `back`: behind the body (on top of the body in the back view)
  - `clothes`: fabric; it is clipped to the body outline of the current pose automatically. The neck line is y = 232
  - `chest`: on the body, not clipped (buttons, ties, ribbons that may stick out)
  - `face`, `hat`, `hand`
- Attachment points come from `L` (`ViewLayout` in `gopher.ts`): `head`, `neck`, `chest`, `drape`, `hand`. Get the body width at a height with `edges(L.body, y)`.
- Text drawn on an item must stay readable when the gopher is flipped. Wrap it with `unflip(x, svg)` from `items/kit.ts`.
- Held items (`cat: 'hand'`) are usually made with `held(label, tint, …)` in `hand.ts`. Use `hand(L)` to say which arm root and angle the drawing assumes, `tucked: true` for things held under the arm, and `handsOver: true` to draw the front hands over the item. These only set the default stacking; users can still move the item in front of or behind the hand from the layer order buttons.
- Only one item can be chosen in the `hat`, `clothes` and `hand` categories (`single` in `CATS`, `items.ts`).
- `render.test.ts` checks automatically that the item renders in every view it supports.

## Effects

Add an entry to `EFFECTS` in [src/effects.ts](../src/effects.ts):

```ts
'my-effect': {
  label: 'My effect',
  tint: [GOLD, GOLD_D],      // optional
  anchor: [200, 70],         // center for scaling and rotating
  mirror: false,             // true for directional motion lines that should flip with the gopher
  draw: () => spark(350, 26, 26),
},
```

- The key is the effect ID that gets saved. Use lowercase kebab-case English, and never rename it later (see [state-and-storage.md](state-and-storage.md#saved-data-compatibility)).
- Colors written as classes (`body`, `skin`, `ink`, `white`, `line`, `thin`, `thick`) follow the gopher's colors.
- Effects are drawn outside the flipped gopher, so text in them reads correctly without `unflip`.

## Expressions

1. Draw the eyes in [src/gopher.ts](../src/gopher.ts): `eye()` (near eye / both eyes in front view) and `farEye()` (the far eye in three-quarter and side views).
2. Add `[id, t('Name')]` to a group in `EXPR_GROUPS` in [src/expressions.ts](../src/expressions.ts). Without this it does not appear in the UI.
3. If the blush should appear in "auto" mode, add the ID to `AUTO_CHEEK` in `gopher.ts`.

The gopher has no eyebrows and no mouth. Expressions use only the eyes. Tears, sweat and similar symbols are effects, never part of an expression.

## Poses

1. Add a definition to `POSE_DEFS` in [src/gopher.ts](../src/gopher.ts): `bend`, `lean`, `stretch`, `lift`, `faceUp`, the arms (`left`, `right`), `near`, `feet`.
2. Add it to `POSES` in [src/state.ts](../src/state.ts) with `views` (the views it can be drawn in, first = preferred) and, optionally, `expr` (the expression used with "match expression to pose").
3. Held items are placed in the pose's right hand automatically. Check a few held items with the new pose.

## Canvas shapes

Add to `SHAPES` in [src/figure.ts](../src/figure.ts): `shape(rw, rh, t('Name rw:rh'))`. The key is saved in the State, so do not rename it later.

## Tabs and controls

1. Create `src/app/tabs/<name>.ts` exporting a function that returns `tabPanel('<id>', [controls…])`.
2. Add it to `TABS` in [src/app/main.ts](../src/app/main.ts).
3. Build controls from [src/app/ui.ts](../src/app/ui.ts): `slider`, `color`, `chips`, `segmented`, `toggle`, `button`, `group`, `note`, `fineNote`, `row`, `resetGrid`.
4. Change the State only through `set(s => { … })`. Pass `true` as the second argument for continuous input (sliders, colors) so that one drag is one undo step.
5. Put reusable state changes in [src/actions.ts](../src/actions.ts) and test them in `src/__tests__/actions.test.ts`.
6. A tab's controls are synced only while that tab is open. Controls that must always update go in `alwaysSync` in `app/main.ts`.

## State fields

See [state-and-storage.md](state-and-storage.md#saved-data-compatibility): add the field to the type, give it a default in `DEFAULT_STATE`, validate it in `normalize()`, and add a test.
