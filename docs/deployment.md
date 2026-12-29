# Deployment

The site is static: build it and upload the files.

```sh
npm ci
npm run check     # type check, tests, translations, build
```

The output is in `dist/`. Upload its contents to any static host (GitHub Pages, Netlify, S3, a plain web server, …).

- Asset paths are relative (`base: './'` in `vite.config.ts`), so the site also works from a subdirectory such as `https://example.com/gopher/`.
- Each language's translations are a separate small chunk that loads on demand.
- `gallery.html` is a dev-only page and is not part of the build.
- No server-side configuration or secrets are needed. The only (optional) build-time variable is `VITE_GA_MEASUREMENT_ID`, see below.

## Google Analytics (optional)

Set `VITE_GA_MEASUREMENT_ID` to a GA4 measurement ID (`G-XXXXXXXXXX`) when building, and the production build loads Google Analytics ([src/analytics.ts](../src/analytics.ts)). If it is unset, or on the dev server, nothing is loaded.

```sh
VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX npm run build
```

- The release workflow sets it in [.github/workflows/release.yml](../.github/workflows/release.yml) (`env:` of the `npm run check` step).
- The reported page URL leaves out the hash, so the design data in share links (`#s=…`) is not sent to Google.

## Release workflow

[.github/workflows/release.yml](../.github/workflows/release.yml) runs on every push to `main`. It runs `npm run check` and publishes `dist/` to GitHub Pages. If the check fails, nothing is published.

One-time setup: in the repository's **Settings → Pages**, set **Source** to **GitHub Actions**.

The CI workflow ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) only checks. It does not deploy.

## Before merging to main

- [ ] `npm run check` passes
- [ ] Open the built site (`npm run preview`). Try a few languages (`?lang=ja`, `?lang=de`), the download in each format, the share link and loading a settings file
- [ ] If you changed the State or any saved ID, old data still loads (see [state-and-storage.md](state-and-storage.md#saved-data-compatibility))

## License credit

The Go gopher was designed by Renée French and is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The credit is shown under the preview and in the Save tab. Do not remove it. Users are asked to include it when they publish images.
