# Contributing

1. Read [docs/development.md](docs/development.md) for setup and [docs/architecture.md](docs/architecture.md) for how the code is organized.
2. For common changes (items, effects, expressions, poses, tabs), follow [docs/adding-content.md](docs/adding-content.md) and [docs/drawing-guidelines.md](docs/drawing-guidelines.md).
3. New or changed UI text needs translations in every `src/locales/*.json` file ([docs/i18n.md](docs/i18n.md)).
4. Do not break saved data: storage keys, `APP_ID` and saved IDs must stay readable ([docs/state-and-storage.md](docs/state-and-storage.md#saved-data-compatibility)).
5. Run `npm run check` before you commit. CI runs the same check on every push and pull request.

Write code comments, commit messages and documentation in English.
