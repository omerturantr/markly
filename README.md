# Markly

Draw and annotate live on top of any app, take screenshots, and record your screen with the annotations included. Runs on Windows, macOS and Linux.

> Work in progress. Test builds: [Releases](https://github.com/omerturantr/markly/releases).

## Development

Requirements: Node 22.12+ and pnpm 10 (`corepack enable`).

```bash
pnpm install
pnpm dev:desktop   # Electron app
pnpm dev:web       # landing site
pnpm lint && pnpm typecheck && pnpm test
```

See [docs/PLAN.md](docs/PLAN.md) for the architecture and roadmap, [CHANGELOG.md](CHANGELOG.md) for
what changed and [CONTRIBUTING.md](CONTRIBUTING.md) for commit and release conventions.

## License

MIT
