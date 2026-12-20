![Life of a Dropdown cycling through all seventeen dropdowns, from 1983 to 2026](.github/dropdowns.gif)

<p align="center">
  <a href="https://dropdown-timeline.hi-harsh.workers.dev">
    <h2 align="center">Life of a Dropdown</h2>
  </a>
</p>

<p align="center">Seventeen dropdowns from 1983 to 2026, rebuilt.</p>

### About

Choosing one thing from a list, from the Lisa's first pull-down menu in 1983 to shadcn/ui's `Select` in 2026. Each era is a faithful, working recreation rather than a screenshot. Scroll, drag or press <kbd>←</kbd> <kbd>→</kbd> to travel through time, and open every menu yourself.

It's a standalone Vite + React app with no framework underneath. The original build lives inside a Next.js app; this repo is the same feature (`src/components/dropdown-history`) extracted to deploy on its own.

### Eras

| Year | Platform | Control |
| --- | --- | --- |
| 1983 | Apple Lisa | The first pull-down menu |
| 1984 | Macintosh | Pull-down menu |
| 1987 | Macintosh | Pop-up menu |
| 1990 | Windows 3.0 | Combo box |
| 1991 | System 7 | Pop-up menu with a triangle |
| 1993 | NCSA Mosaic | `<select>` |
| 1995 | Windows 95 | Combo box |
| 1997 | Mac OS 8 | Sticky pop-up menu |
| 2001 | Mac OS X | Aqua pop-up button |
| 2001 | Windows XP | Luna combo box |
| 2007 | iPhone | Picker wheel |
| 2011 | Chosen | Searchable select |
| 2014 | Material Design | Dropdown menu |
| 2020 | macOS Big Sur | Pop-up button |
| 2021 | Windows 11 | ComboBox |
| 2025 | macOS Tahoe | Liquid Glass menu |
| 2026 | shadcn/ui | Select |

### Development

Requirements: Node and pnpm.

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

Font sources and licenses, including the rebuilt Chicago 12 bitmap font and the Lisa system font (lifted glyph by glyph from 1983–84 screen captures), are in [`public/fonts/pixel-fonts-credits.txt`](public/fonts/pixel-fonts-credits.txt).

Looking for Qursor, the cursor library that used to live here? It's on [npm](https://www.npmjs.com/package/qursor), its source is on the [`qursor`](https://github.com/haaarshsingh/dropdown/tree/qursor) branch, and the demo is at [qursor.harshsingh.me](https://qursor.harshsingh.me).

***

Built by [Harsh Singh](https://harshsingh.me)
