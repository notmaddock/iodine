# Contributing to Iodine

## Prerequisites

- Node.js 22+
- `pnpm`
- Local credentials in `.dev.vars` (copied from `.dev.vars.example`)

## Local Setup

```bash
pnpm install
cp .dev.vars.example .dev.vars
pnpm exec wrangler d1 migrations apply IODINE_DB --local
pnpm dev
```

## Before Opening a Merge Request

Run the same checks enforced by GitLab CI (`.gitlab/ci/checks.yml`):

```bash
pnpm run check
pnpm run lint
pnpm run typecheck
pnpm run build
```

You can auto-format and fix lint issues with `pnpm run format`, and run the server unit tests with:

```bash
node --test src/features/chat/source-reply.test.ts
```

If you add a database migration in `migrations/`, verify it applies cleanly locally with:

```bash
pnpm exec wrangler d1 migrations apply IODINE_DB --config wrangler.jsonc --local --force
```

## Git Conventions

- Keep changes focused on a single feature or fix per branch/MR.
- Use Conventional Commits (e.g., `feat(chat): ...`, `fix(settings): ...`, `refactor(mcp): ...`, `docs: ...`).
