![Life of a Dropdown cycling through all seventeen dropdowns, from 1983 to 2026](.github/dropdowns.gif)

<p align="center">
  <a href="https://dropdown-timeline.hi-harsh.workers.dev">
    <h2 align="center">Dropdown</h2>
  </a>
</p>

<p align="center">An interactive history of interfaces from 1983</p>

### Development

Requirements: Node >= 18 and pnpm.

```bash
git clone https://github.com/haaarshsingh/dropdown
cd dropdown
pnpm install

# start the dev server
pnpm dev

# type-check, lint and build
pnpm typecheck
pnpm lint
pnpm build
```

### Deploy

Static output only: no server code and no `main` Worker script, just `dist/` served by Cloudflare's asset hosting.

```bash
pnpm deploy   # pnpm build && wrangler deploy
```

### Credits

Chicago 12 (Susan Kare, Apple, 1984) and the Lisa system font (Apple, 1983) are reconstructed from original font resources and period screen captures, and are used for historical recreation only. Geneva 9 by Kelsey Higham (CC BY 3.0) and MS Sans Serif by lou (CC BY-SA 3.0) are built with FontStruct. The X11 bitmap fonts are © Adobe Systems, Digital Equipment Corporation, and Bigelow & Holmes. Open Sans and Roboto are licensed under the SIL Open Font License 1.1.

***

Built by [Harsh Singh](https://harshsingh.me)
