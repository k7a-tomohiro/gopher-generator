# Gopher Generator

Dress up the Go gopher (view, pose, expression, items, effects, text, your own images) and save it as **SVG / PNG / JPG / WebP**. Good for chat emoji, avatars, slides and social images.

It runs entirely in the browser. It is a static site with no server.

> The Go gopher was designed by Renée French and is licensed under CC BY 4.0.
> Please include this credit when you publish images made with this site.

---

**<https://k7a-tomohiro.github.io/gopher-generator/>**

![screencapture.png](./screencapture.png)

---

## Use cases

| Who | What they make |
| --- | --- |
| **Go development teams** | A set of team emoji for Slack or Discord, and reaction stamps for code review and CI results such as LGTM, WIP, Merge or panic!. |
| **Go developers** | A gopher of their own, dressed in their style, as an avatar on GitHub, Slack or social media. |
| **Speakers at conferences and meetups** | Illustrations for talk slides, for example a gopher explaining or pointing at a topic. |
| **Bloggers and technical writers** | Header images and social share images for articles about Go. |
| **Meetup and community organizers** | Gophers with the event's logo and name for announcements, name badges, swag and group scenes with several gophers. |
| **Maintainers of Go projects and tools** | A project mascot, plus illustrations for READMEs, documentation, error pages, empty states and loading screens. |
| **Companies using Go** | Gophers for tech blog posts, hiring pages, release announcements and seasonal greetings. |
| **Educators and course authors** | Friendly illustrations for Go tutorials, workshops and teaching materials. |

A team can save a design as a settings file or share it as a link, so everyone uses the same mascot and can adjust it later.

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

## License

| What | License |
| --- | --- |
| Source code of this site | [Apache License 2.0](LICENSE) |
| The Go gopher character (designed by Renée French) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

- **Images you make with this site** show the Go gopher, so CC BY 4.0 applies to them. You may use them for any purpose, including commercial use, as long as you include the credit: "The Go gopher was designed by Renée French and is licensed under CC BY 4.0." The site shows this credit under the preview and in the Save tab.
- **Text and images you add yourself** (logos, photos) stay yours. Make sure you have the right to use them.
- This is an unofficial fan project. It is not affiliated with or endorsed by the Go project or Google.
