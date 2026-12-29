# Gopher Generator

Dress up the Go gopher (view, pose, expression, items, effects, text, your own images) and save it as **SVG / PNG / JPG / WebP**. Good for chat emoji, avatars, slides and social images.

It runs entirely in the browser. It is a static site with no server.

> The Go gopher was designed by Renée French and is licensed under CC BY 4.0.
> Please include this credit when you publish images made with this site.

## Use cases

| Use | How |
| --- | --- |
| **Slack / Discord emoji** | "Slack / Discord emoji" preset (128 px). Choose the "Face close-up" framing in the Body tab and add a sticker outline so it stays readable at small sizes. Use **Save all expressions (ZIP)** to make a whole emoji set in one go. |
| **Reaction stamps for code review** | Add effects such as LGTM, PASS / FAIL, panic!, WIP or Merge, plus your own text. |
| **Avatars and profile icons** | "Avatar" preset (512 px). Turn on **Show circle crop preview** to check how it looks when cropped round. |
| **Slides and talks** | "Slides" preset (1920 × 1080). Export as SVG to keep it sharp at any size. Use poses such as "Explaining" or "Point". |
| **Blog posts and social images** | "Social share image" preset (1200 × 628). Add your logo or photo as a background image. |
| **Meetups and community events** | Put your event logo and name on the Gopher: name badge, conference lanyard, megaphone, a sign with text. Use **Add current Gopher as image** to place several gophers in one picture for group scenes. |
| **Documentation and READMEs** | Illustrate error pages, empty states or tutorials, for example with the 404, Loading or "Checking" effects. |
| **Seasonal and celebration images** | Birthday cake, Halloween, confetti, fireworks, Release (rocket) for launch announcements. |

Every design can be saved as a settings file (or reopened from its exported SVG) and shared as a link, so a team can keep a consistent mascot style and tweak it later.

When you publish images, include the credit above.

## Features

- 4 views (front, three-quarter, side, back) and mirroring, 21 poses, 32 expressions
- Over 100 worn items, 40 held items and 77 effects, all recolorable where it makes sense
- Text boxes, your own images (logos, photos), one stacking order for everything (the gopher's own body parts too), drag to move, and per-layer size, rotation and mirroring
- Export presets for emoji (128 px), avatars, social images and slides. Sticker outline, backgrounds, batch export of all expressions or poses as ZIP
- Undo/redo, share links, settings files (also embedded in exported SVGs), autosave in the browser
- 10 UI languages

## Quick start

Requires Node.js 20 or later.

```sh
npm install
npm run dev       # http://localhost:5173
npm run check     # type check, tests, translation check, build (same as CI)
npm run build     # static site in dist/
```

## Documentation

See [docs/](docs/README.md) for development, architecture, adding items and effects, translations, and deployment.

Contributions: see [CONTRIBUTING.md](CONTRIBUTING.md).
