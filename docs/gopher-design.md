# The Go Gopher Design Spec

Reference: the official model sheet ([The Go Blog: The Go Gopher](https://go.dev/blog/gopher))

> The Go gopher was designed by Renée French and is licensed under CC BY 4.0.

This spec defines only the gopher's **base shape** (normal expression, standing pose, default body color). Variations such as expressions, poses, clothes and items, and color variants are out of scope (they are implemented by the dress-up site in this repository).

This spec defines the shape rules; the source of truth for the numbers is the site implementation, [src/gopher.ts](../src/gopher.ts). When you change a shape, update the implementation and keep the numbers in this spec in sync.
The figures ([design/blueprint/](../design/blueprint/)) are static images drawn to match this spec. They do not update automatically when the implementation changes, so regenerate them when you change a shape (`python3 design/scripts/blueprint.py`).

---

## 1. Coordinate system

- `viewBox="0 0 400 500"`, center line x=200.
- Key heights: top of head y=36 / eye center y=116 / nose y=160 / muzzle center y=182 / arm base and waist y=278 / body bottom y=462

![Turnaround: front, three-quarter, side and back views at the same scale, with horizontal guides aligning the key heights](../design/blueprint/turnaround.svg)

## 2. Part specs (front view)

![Front view with dimensions](../design/blueprint/front.svg)

| Part | Shape | Size and position |
|---|---|---|
| Body | Peanut shape. Head and lower body are the same width, with a slight waist at arm height. The lower half is rounded like an ellipse, with no corners | x 66–334 (max width W=268), y 36–462 (H=426, W:H ≈ 0.63), waist width 256 (y=280) |
| Eye | Large white ellipse, slightly wider than tall, with a small gap between the two eyes | Centers (144,116) / (256,116), rx48 ry46 (96×92), gap 16 |
| Pupil | Black circle + white highlight. Placed toward the outside (eyes slightly apart). One highlight at the **lower right** | Centers (124,118) / (276,118) = 0.42rx outward from the eye center, r14. Highlight r≈4 |
| Muzzle | Skin-colored shape like two broad beans side by side. The dips at the top and bottom center are smooth, with no corners | Center (200,182), width 98, height ≈43 |
| Nose | Wide black bean shape (no highlight). Sits in the dip on top of the muzzle and fits between the eyes | Center (200,160), width 42, height 24 |
| Teeth | Two white front teeth. **Drawn as one shape with no gap**, split into two by a thin center line (weight 3). Outer bottom corners r7, inner r3.5, leaving a small notch at the bottom center. Never drawn apart. Extend downward from behind the muzzle | 17×40 each (34×40 total), x 183–217, y 184–224 |
| Ear | Circle, half peeking out from behind the body. The black inner dot sits toward the head and slightly low | Centers (84,84) / (316,84), r26 (inner r10.4) |
| Hand | Round paddle shape + one finger line. The base is hidden behind the body; angled 15° down | Base (72,278) / (328,278), scale 1.2 |
| Foot | Ellipse + one toe-split line on the toe side (pairs with the finger line on the hand). Peeks out from under the body, pointing outward and slightly down. The back view shows the heel side, so no line | Centers (134,458) / (266,458), 30×15, ±30° |
| Tail | Small skin-colored ellipse. Back and side views only | Back (200,430) / side (68,410) |

| Eye | Muzzle, nose, teeth | Ear |
|---|---|---|
| ![Eye](../design/blueprint/eye.svg) | ![Drawing order: teeth -> muzzle -> nose](../design/blueprint/muzzle.svg) | ![Ears: front side has the black inner part, back side is plain](../design/blueprint/ears.svg) |
| Wide eye white, pupil toward the outside, highlight at the lower right | Drawing order: teeth -> muzzle -> nose | Always behind the body. Center sits on the head outline |

| Hand | Foot |
|---|---|
| ![Hands: at rest, and the near arm in three-quarter view](../design/blueprint/hands.svg) | ![Feet: front and side](../design/blueprint/feet.svg) |
| Always hide the base behind the body. An arm in front of the body is a small ellipse | The back view shows the heel side, so no toe line |

### Line weight

![Line weight](../design/blueprint/lines.svg)

- Outlines: weight 5, `stroke-linejoin: round` / `stroke-linecap: round`
- Details (finger and toe lines, the line splitting the teeth, etc.): weight 3
- A single color only: `#1A1A1A`

### Colors

![Colors](../design/blueprint/colors.svg)

| Use | Default |
|---|---|
| Body | `#6AD7E5` |
| Muzzle, hands, feet, tail | `#F6D2A2` |
| Lines, pupils, nose, inner ears | `#1A1A1A` |
| Eye whites, teeth | `#FFFFFF` |

## 3. Views

| Three-quarter (3/4) | Side |
|---|---|
| ![Three-quarter face: near eye, far eye, tilt, pupil height](../design/blueprint/face-three-quarter.svg) | ![Side face: eye, far eye, tilt, pupil height](../design/blueprint/face-side.svg) |

| View | Key points |
|---|---|
| Front | Left-right symmetric. Both ears peek out from the upper left and right of the head |
| Three-quarter (3/4) | Dedicated body shape `BODY_34` (round on the back side, belly bulging forward). The near eye (214,122) rx49 ry54 is large, in the middle of the face; the far eye (`FAR_34`) is an egg shape narrowed by depth (flat on the inner side, round on the outer side). It is drawn on the face at the front edge, and only its outer rim pushes the face outline out slightly. Its pupil sits toward the outside (front-edge side), at the same height as the near eye's pupil. The eyes follow the curve of the head's front edge, with their tops tilted toward the back of the head (near -8°, far -14°). The near eye's pupil sits toward the outside (back of the head), as in the front view. The muzzle `MUZZLE_34` sits on the front outline; the far bulge and the far tooth are narrow. The near arm wraps around to the front of the body, so it is a small ellipse on the body; only the far arm sticks out past the front edge (per the model sheet). Both ears are behind the body. The near ear has the black inner dot; the far ear shows its back side, so it is small and plain |
| Side | Follows the side view of the official model sheet. For the stacking order, see "5. Stacking order" |
| | **Eyes**: the near eye is large, filling the side of the head. The far eye (`FAR_SIDE`) is a thin crescent at the front edge that only pushes the outline out slightly. Its pupil is at the same height as the near eye's pupil |
| | **Ears**: both peek out from behind the body over the head outline. The rear ear has the black inner mark; the ear near the front of the top of the head (the far ear) is small and plain |
| | **Arms**: the far arm sticks out from behind the body past the front edge. The near arm is a small ellipse on top of the body |
| | **Muzzle**: a sideways bean shape straddling the front edge, with a rounded back end. The nose sticks out slightly past the front edge. One tooth |
| | **Other**: the tail peeks out below the back. The body uses the dedicated broad-bean shape `BODY_SIDE`. Eye (248,128) rx50 ry56, tilt near -8° / far -16° |
| Back | No face. Ears have no black inner dot (plain). The tail is visible at the bottom center |

## 4. Design rules (from the model sheet)

1. **Never draw eyebrows or a mouth.** The face is only eyes, nose, muzzle and teeth.
2. Pupils sit toward the outside (eyes slightly apart). Never cross-eyed. One highlight at the lower right.
3. Ears are always behind the body, with their centers on the head outline.
4. No corners in the outline. Join curves smoothly with matching tangents.
5. When an arm comes in front of the body (the near arm in three-quarter view), draw it as a small skin-colored ellipse + finger line, and never show the straight edge of its base.
6. Never make other views by rotating or shifting the front view. The three-quarter and side views each have their own dedicated shapes.
7. Facing left may mirror the body, but **the pupil highlight is always at the lower right**.

## 5. Stacking order (back -> front)

| Front / three-quarter | Side |
|---|---|
| 1. Ears (half hidden behind the body) | 1. Far arm, ears, tail, feet |
| 2. Arms (base hidden) | 2. Body |
| 3. Feet | 3. Near arm (ellipse on the body) |
| 4. Body | 4. Far eye (at the front edge) |
| 5. Near arm (three-quarter only, ellipse on the body) | 5. Near eye |
| 6. Far eye (three-quarter only, at the front edge) | 6. Teeth -> muzzle -> nose |
| 7. Eyes | |
| 8. Teeth -> muzzle -> nose | |

## 6. OK / NG

![OK / NG: no eyebrows or mouth, no cross-eyes, no corners in the outline, no ears in front of the body](../design/blueprint/ng.svg)
