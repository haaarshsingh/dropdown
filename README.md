# Life of a Dropdown

Choosing one thing from a list, from the Lisa's first pull-down menu in 1983
to shadcn/ui's `Select` in 2026 — seventeen eras, each one a faithful,
working recreation rather than a screenshot.

This is a standalone extraction: the original build lives inside a Next.js
app; this repo is the same feature (`components/dropdown-history/**`) on
plain Vite + React, with no framework underneath, ready to deploy on its own.

## Develop

```bash
pnpm install
pnpm dev
```

## Check

```bash
pnpm typecheck
pnpm lint
pnpm build
```

## Deploy

Static output only — no server code, no `main` Worker script, just
`dist/` served by Cloudflare's asset hosting.

```bash
pnpm deploy   # pnpm build && wrangler deploy
```

## Credits

Font sources and licenses (including the rebuilt Chicago 12 bitmap font and
the Lisa system font, lifted glyph by glyph from 1983–84 screen captures):
[`public/fonts/pixel-fonts-credits.txt`](public/fonts/pixel-fonts-credits.txt).
