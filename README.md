# Markly

Draw and annotate live on top of any app, take screenshots, and record your screen with the annotations included. Runs on Windows, macOS and Linux.

> Work in progress. The first release (v0.1.0) is under development.

## Development

Requirements: Node 22.12+ and pnpm 10 (`corepack enable`).

```bash
pnpm install
pnpm dev:desktop   # Electron app
pnpm dev:web       # landing site
pnpm lint && pnpm typecheck && pnpm test
```

See [docs/PLAN.md](docs/PLAN.md) for the architecture and roadmap.

## License

MIT
