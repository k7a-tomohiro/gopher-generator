# Drawing guidelines

Rules for drawing the gopher, its items and effects. The gopher's base shape is specified in [gopher-design.md](gopher-design.md). The numbers in the code are the source of truth: [src/gopher.ts](../src/gopher.ts), [src/body.ts](../src/body.ts) and [src/items/](../src/items/). If you change a shape, update the numbers in the design spec as well.

## Coordinates

- Everything is drawn in **gopher coordinates**: viewBox `0 0 400 500`, center line x = 200, top of the head y = 36, bottom of the body y = 462.
- `figure.ts` places the gopher on the canvas with a single transform. Do not draw in canvas coordinates.

## Views

**Draw the three-quarter and side views with their own shapes.** Do not take the front body and shift the face. They follow the official model sheet.

- **Three-quarter**: its own body outline (round back, belly bulging forward).
  - The near eye is large and sits in the middle of the face. As in the front view, its pupil is toward the outside (the back of the head). The eye tilts slightly with the curve of the front edge of the head (`tilt`).
  - The far eye is an egg shape, narrowed by depth. It sits on the front edge of the face, and only its outer rim pushes the outline out slightly.
  - The muzzle sits on the front outline. Its far bulge and far tooth are narrowed by depth.
  - Glasses fit their far lens to the shape of the far eye.
  - Blush only on the near cheek.
- **Side**: a bean shape with more depth than the front (the head pushes forward, the hips bulge back).
  - The eye is large, toward the front of the head. The far eye is a thin crescent on the front edge.
  - The ears are at the back of the head and on top.
  - Expressions that close the far eye (×, > <, fast asleep) draw it as a thin arc.
- **Clothing details** (collars, ties, buttons, lettering, bibs) sit toward the front of the body and are narrowed by depth. Capes and hoods flow toward the back. Use `chest` and `drape` in `ViewLayout`.
- **Hats** follow `head` in `ViewLayout` (head center, top and half-width), and are drawn as 3D objects for each view (see the comment at the top of `items/hats.ts`).

## Colors

- Specify colors with classes (`body`, `skin`, `line`, `ink`, `white`, `thin`, `thick`). `paint()` replaces them with attributes when drawing, so the gopher's colors can be changed.
- **Attributes written on the element win** over the class (for example a headphone band's stroke width, or a mortarboard tassel's color).
- Do not use `<style>`. Many thumbnails share one page, and styles would leak between them.
- Make IDs for `clipPath`, gradients and filters with `uid()` (in `shapes.ts`), so that they are unique on the page.
- **Recoloring** (`tint`): when the user picks a color, every color in `tint` is replaced. Each one keeps its hue, saturation and lightness difference from the base color `tint[0]`, so shadows stay shadows. List every shade of the recolorable part in `tint`.

## Items

- Held items do not add an arm. They are held in the pose's right hand: the raised hand for wave and banzai, the hand at the chin for "hand on chin", and so on.
- Fabric (`clothes` slot) is clipped to the bent body of the current pose. Draw it a little larger than the body.
- When the gopher is flipped, text on clothes and held items (GO, Go, G, 祭, …) must stay readable. Use `unflip()`.

## Expressions, poses and effects

- Expressions and poses never draw symbols (tears, sweat, marks, motion lines). All symbols are effects, so users can add and move them freely.
- Directional motion lines are effects with `mirror: true`. They flip with the gopher.

## Checking

Open `/gallery.html` on the dev server. It shows every view × pose, every expression in three views, and every item in three views. `render.test.ts` checks automatically that nothing fails to render.
