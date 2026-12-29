# design/

Assets for the gopher design spec, [docs/gopher-design.md](../docs/gopher-design.md).

- `blueprint/*.svg` — the figures used in the spec.
- `scripts/*.py` — Python scripts that draw those figures: `python3 design/scripts/blueprint.py` rewrites `blueprint/`. They are an early prototype and do **not** share shape data with the site; the site's source of truth is `src/gopher.ts`, `src/body.ts` and `src/items/`. Regenerate the figures when you change the base shape.
