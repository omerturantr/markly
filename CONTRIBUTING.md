# Contributing

## Commits

[Conventional Commits](https://www.conventionalcommits.org/) in English, imperative mood:

```
feat: add numbered markers
fix(overlay): keep strokes aligned on 150% displays
docs: explain unsigned builds
```

Types: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `ci`, `build`, `chore`. Explain _why_ in
the body when it isn't obvious.

## Before pushing

```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm --filter @markly/desktop test:e2e   # Electron smoke tests (Linux: xvfb-run)
```

CI runs the same checks on every push and pull request.

## Releases

See [docs/RELEASING.md](docs/RELEASING.md). Every release gets a `CHANGELOG.md` entry and
bilingual notes in `docs/releases/`.
