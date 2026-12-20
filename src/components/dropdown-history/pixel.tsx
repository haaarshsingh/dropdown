import type { CSSProperties } from "react";

/**
 * Bitmaps are written as rows of characters so they can be checked against
 * real screenshots pixel for pixel:
 *   "#" ink (currentColor)   "o" white   "." transparent
 * Any other character can be mapped through `palette`.
 */
export type Bitmap = readonly string[];

interface Run {
  x: number;
  y: number;
  w: number;
  ch: string;
}

function runs(rows: Bitmap): Run[] {
  const out: Run[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < row.length && row[x + w] === ch) w++;
      out.push({ x, y, w, ch });
      x += w;
    }
  });
  return out;
}

const BASE_PALETTE: Record<string, string> = { "#": "currentColor", o: "#fff" };

export function PixelArt({
  rows,
  palette,
  className,
  style,
}: {
  rows: Bitmap;
  palette?: Record<string, string>;
  className?: string;
  style?: CSSProperties;
}) {
  const width = Math.max(...rows.map((r) => r.length));
  const colors = { ...BASE_PALETTE, ...palette };
  return (
    <svg
      aria-hidden
      width={width}
      height={rows.length}
      viewBox={`0 0 ${width} ${rows.length}`}
      shapeRendering="crispEdges"
      className={className}
      style={{ display: "block", flexShrink: 0, ...style }}
    >
      {runs(rows).map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={colors[r.ch]} />
      ))}
    </svg>
  );
}

/** A bitmap as a CSS `cursor` value, drawn at `scale` CSS px per pixel. */
export function bitmapCursor(
  rows: Bitmap,
  hotspot: [number, number],
  scale = 2,
  fallback = "default",
  palette?: Record<string, string>,
) {
  const width = Math.max(...rows.map((r) => r.length));
  const colors: Record<string, string> = { "#": "#000", o: "#fff", ...palette };
  const rects = runs(rows)
    .map(
      (r) =>
        `<rect x='${r.x * scale}' y='${r.y * scale}' width='${r.w * scale}' height='${scale}' fill='${colors[r.ch]}'/>`,
    )
    .join("");
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${width * scale}' height='${rows.length * scale}' shape-rendering='crispEdges'>${rects}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotspot[0] * scale} ${hotspot[1] * scale}, ${fallback}`;
}

/** 1-bit 50% gray: the checkerboard every classic Mac desktop and dimmed item used. */
export const DITHER_50 = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='2' height='2' shape-rendering='crispEdges'><rect width='1' height='1'/><rect x='1' y='1' width='1' height='1'/></svg>",
)}")`;

/** Same pattern, inverted phase — used to knock every other pixel out of text. */
export const DITHER_50_ALT = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='2' height='2' shape-rendering='crispEdges'><rect x='1' width='1' height='1'/><rect y='1' width='1' height='1'/></svg>",
)}")`;

/** 2×2 dither between two colors, e.g. the Windows 95 scrollbar track. */
export function ditherBetween(a: string, b: string) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='2' height='2' shape-rendering='crispEdges'><rect width='2' height='2' fill='${b}'/><rect width='1' height='1' fill='${a}'/><rect x='1' y='1' width='1' height='1' fill='${a}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/* ─── Cursors ─────────────────────────────────────────────────────────────── */

/** QuickDraw's `arrow` (Inside Macintosh I-146): data + mask, hotspot (1,1). */
export const MAC_ARROW: Bitmap = [
  "oo..............",
  "o#o.............",
  "o##o............",
  "o###o...........",
  "o####o..........",
  "o#####o.........",
  "o######o........",
  "o#######o.......",
  "o########o......",
  "o#####ooooo.....",
  "o##o##o.........",
  "o#o.o##o........",
  "oo..o##o........",
  ".....o##o.......",
  ".....o##o.......",
  "......ooo.......",
];

/** The Windows 3.x / 95 arrow: white body, black outline, hotspot at the tip. */
export const WIN_ARROW: Bitmap = [
  "#...........",
  "##..........",
  "#o#.........",
  "#oo#........",
  "#ooo#.......",
  "#oooo#......",
  "#ooooo#.....",
  "#oooooo#....",
  "#ooooooo#...",
  "#oooooooo#..",
  "#ooooo#####.",
  "#oo#oo#.....",
  "#o#.#oo#....",
  "##..#oo#....",
  "#....#oo#...",
  ".....#oo#...",
  "......#oo#..",
  "......#oo#..",
  ".......##...",
];

export const cursors = {
  mac: bitmapCursor(MAC_ARROW, [1, 1]),
  windows: bitmapCursor(WIN_ARROW, [0, 0]),
};

/* ─── Chicago 12 glyphs the recreated font lacks ─────────────────────────── */

/** The Apple menu title, transcribed from a System 1 screenshot (9×11). */
export const APPLE_LOGO: Bitmap = [
  ".....##..",
  "....##...",
  "....#....",
  ".###.###.",
  "#########",
  "#######..",
  "#######..",
  "#########",
  "#########",
  ".#######.",
  "..##.##..",
];

/** ⌘ — Susan Kare's "place of interest" sign, sized to Chicago's cap height. */
export const COMMAND_KEY: Bitmap = [
  ".##...##.",
  "#..#.#..#",
  "#..#.#..#",
  ".#######.",
  "...#.#...",
  ".#######.",
  "#..#.#..#",
  "#..#.#..#",
  ".##...##.",
];

/** Chicago's check mark (character $12, the menu "marking character"), 9×8. */
export const CHECK_MARK: Bitmap = [
  "........#",
  ".......##",
  "......##.",
  ".....##..",
  "#...##...",
  "##.##....",
  ".###.....",
  "..#......",
];
