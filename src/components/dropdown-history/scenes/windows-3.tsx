import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ADVANCES } from "../font-metrics";
import { PixelArt, cursors, ditherBetween, type Bitmap } from "../pixel";
import { useMenuTracking } from "../use-menu-tracking";

/*
 * Windows 3.0 (May 1990) — Control Panel › Desktop.
 *
 * The first Windows combo box (COMBOBOX, CBS_DROPDOWNLIST), measured from
 * GUIdebook's 96-dpi captures of 3.0's Control Panel: one black frame around
 * the field and the button with a black line between them, 19px tall, a
 * #C0C0C0 button with a 2px white / 2px #808080 bevel and an arrow pointing
 * down to a bar. Focus simply inverts the field. The dropped list is a plain
 * list box with a one-pixel black border and 13px rows whose inverted
 * selection follows the mouse, scrolled by a 3.0 scroll bar: bevelled arrow
 * boxes with shafted arrows, a checkered gray-and-white track, a square thumb.
 *
 * Dialogs were white, framed in the active caption color — a navy/teal dither
 * on a 16-color VGA screen — and the desktop was plain #C0C0C0. Pick a pattern
 * and the desktop around the dialog repaints with its 8×8 WIN.INI bitmap.
 */

const BLACK = "#000000";
const WHITE = "#ffffff";
const FACE = "#c0c0c0";
const SHADOW = "#808080";
const NAVY = "#000080";
const TEAL = "#008080";

/** PixelArt palette: "#" ink is black (set via `color`), "o" white. */
const PALETTE = { c: FACE, g: SHADOW };

/** 3.0's default active caption, RGB(0, 64, 128), as VGA dithered it. */
const CAPTION = ditherBetween(NAVY, TEAL);

const W = 380;
const H = 224;
export const WINDOWS_30_SIZE = { width: W, height: H };

// The dialog, cropped to the Pattern group (3.0's is 360×286).
const DX = 20;
const DY = 22;
const DW = 340;
const DH = 105;

/* ─── Patterns ────────────────────────────────────────────────────────────── */

// WIN.INI [patterns]: eight rows of eight pixels, most significant bit left.
const PATTERNS: readonly { name: string; bits: readonly number[] | null }[] = [
  { name: "(None)", bits: null },
  { name: "50% Gray", bits: [170, 85, 170, 85, 170, 85, 170, 85] },
  { name: "Boxes", bits: [127, 65, 65, 65, 65, 65, 127, 0] },
  { name: "Critters", bits: [0, 80, 114, 32, 0, 5, 39, 2] },
  { name: "Diamonds", bits: [32, 80, 136, 80, 32, 0, 0, 0] },
  { name: "Paisley", bits: [2, 7, 7, 2, 32, 80, 80, 32] },
  { name: "Quilt", bits: [130, 68, 40, 17, 40, 68, 130, 1] },
  { name: "Scottie", bits: [64, 192, 200, 120, 120, 72, 0, 0] },
  { name: "Spinner", bits: [20, 12, 200, 121, 158, 19, 48, 40] },
  { name: "Thatches", bits: [248, 116, 34, 71, 143, 23, 34, 113] },
  { name: "Tulip", bits: [0, 0, 84, 124, 124, 56, 146, 124] },
  { name: "Waffle", bits: [0, 0, 0, 0, 128, 128, 128, 240] },
  { name: "Weave", bits: [136, 84, 34, 69, 136, 21, 34, 81] },
];
const NAMES = PATTERNS.map((p) => p.name);

/** The 8×8 brush: 1 bits in black, 0 bits left to the desktop color. */
function patternImage(bits: readonly number[] | null) {
  if (!bits) return undefined;
  const rects = bits
    .flatMap((row, y) =>
      Array.from({ length: 8 }, (_, x) => (row & (0x80 >> x) ? `<rect x='${x}' y='${y}' width='1' height='1'/>` : "")),
    )
    .join("");
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8' shape-rendering='crispEdges'>${rects}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
const PATTERN_IMAGES = PATTERNS.map((p) => patternImage(p.bits));

/* ─── Type ────────────────────────────────────────────────────────────────── */

// 3.0 drew dialogs in the bold System font; MS Sans Serif Bold stands in.
const BOLD: Readonly<Record<string, number>> = ADVANCES.msSansBold;
const REGULAR: Readonly<Record<string, number>> = ADVANCES.msSans;

/** Width in the bold stand-in; glyphs it lacks (".") fall through to the regular face, as the font stack does. */
function sysWidth(text: string) {
  let w = 0;
  for (const ch of text) w += BOLD[ch] ?? REGULAR[ch] ?? BOLD[" "];
  return w;
}

const sysType: CSSProperties = {
  position: "absolute",
  display: "block",
  WebkitFontSmoothing: "none",
  fontKerning: "none",
  fontVariantLigatures: "none",
  letterSpacing: 0,
  whiteSpace: "pre",
  fontSize: 11,
  lineHeight: "12px",
  fontFamily: "var(--font-ms-sans-bold), var(--font-ms-sans)",
};

/** A line of dialog text; `mnemonic` underlines one letter. Baseline 10px down. */
function Sys({ children, mnemonic, style }: { children: string; mnemonic?: number; style?: CSSProperties }) {
  return (
    <span style={{ ...sysType, ...style }}>
      {children}
      {mnemonic !== undefined && (
        <span
          aria-hidden
          className="absolute"
          style={{
            left: sysWidth(children.slice(0, mnemonic)),
            width: sysWidth(children[mnemonic]) - 1,
            top: 11,
            height: 1,
            background: "currentColor",
          }}
        />
      )}
    </span>
  );
}

/* ─── Bitmaps ─────────────────────────────────────────────────────────────── */

/**
 * A 3.0 bevel: `tl` px of white along the top and left, `br` px of #808080
 * along the bottom and right, meeting on the diagonal, #C0C0C0 inside.
 */
function bevel(w: number, h: number, tl: number, br: number): string[] {
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      const white = (y < tl && x <= w - 2 - y) || (x < tl && y <= h - 2 - x);
      if (white) return "o";
      return x >= w - br || y >= h - br ? "g" : "c";
    }).join(""),
  );
}

/** Held down: the bevel flattens to one shadow line along the top and left. */
function flat(w: number, h: number): string[] {
  return Array.from({ length: h }, (_, y) => (y === 0 ? "g".repeat(w) : "g" + "c".repeat(w - 1)));
}

/** Ink `glyph` onto `base` at (left, top). */
function stamp(base: readonly string[], glyph: Bitmap, left: number, top: number): Bitmap {
  return base.map((row, y) => {
    const g = glyph[y - top];
    if (!g) return row;
    return Array.from(row, (ch, x) => (g[x - left] === "#" ? "#" : ch)).join("");
  });
}

/** Push button: black frame with its corner pixels cut, a second ring when default. */
function pushButton(w: number, h: number, isDefault: boolean, pressed: boolean): Bitmap {
  const ring = isDefault ? 2 : 1;
  const inner = pressed ? flat(w - ring * 2, h - ring * 2) : bevel(w - ring * 2, h - ring * 2, 2, 2);
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      if ((x === 0 || x === w - 1) && (y === 0 || y === h - 1)) return ".";
      if (x < ring || x >= w - ring || y < ring || y >= h - ring) return "#";
      return inner[y - ring][x - ring];
    }).join(""),
  );
}

// The combo arrow: 7×9, a shafted arrow pointing down at a bar.
const DOWN_TO_BAR: Bitmap = ["..###..", "..###..", "..###..", "#######", ".#####.", "..###..", "...#...", ".......", "#######"];
// Scroll arrows have the same shafted head, 7×7.
const UP_ARROW: Bitmap = ["...#...", "..###..", ".#####.", "#######", "..###..", "..###..", "..###.."];
const DOWN_ARROW: Bitmap = ["..###..", "..###..", "..###..", "#######", ".#####.", "..###..", "...#..."];

// Combo button interior: 15×17, glyph 4px in; pressed shifts it a pixel.
const COMBO_BUTTON = stamp(bevel(15, 17, 2, 2), DOWN_TO_BAR, 4, 4);
const COMBO_BUTTON_DOWN = stamp(flat(15, 17), DOWN_TO_BAR, 5, 5);

// Scroll arrow boxes and the thumb: 15×15, 1px white / 2px shadow.
const ARROW_BOX = bevel(15, 15, 1, 2);
const SCROLL_UP = [stamp(ARROW_BOX, UP_ARROW, 4, 4), stamp(flat(15, 15), UP_ARROW, 5, 5)] as const;
const SCROLL_DOWN = [stamp(ARROW_BOX, DOWN_ARROW, 4, 4), stamp(flat(15, 15), DOWN_ARROW, 5, 5)] as const;

// Control-menu box: a raised bar with a drop shadow on gray, 18×18.
const SYSTEM_BOX: Bitmap = [
  ...Array.from({ length: 7 }, () => "c".repeat(18)),
  "cc#############ccc",
  "cc#ooooooooooo#gcc",
  "cc#############gcc",
  "cccgggggggggggggcc",
  ...Array.from({ length: 7 }, () => "c".repeat(18)),
];

const BUTTON_H = 23;
const EDIT_ART = [pushButton(105, BUTTON_H, false, false), pushButton(105, BUTTON_H, false, true)] as const;
const OK_ART = [pushButton(77, BUTTON_H, true, false), pushButton(77, BUTTON_H, true, true)] as const;
const CANCEL_ART = [pushButton(77, BUTTON_H, false, false), pushButton(77, BUTTON_H, false, true)] as const;

/* ─── Push button ─────────────────────────────────────────────────────────── */

function PushButton({
  art,
  label,
  mnemonic,
  left,
  top,
  onClick,
}: {
  art: readonly [Bitmap, Bitmap];
  label: string;
  mnemonic?: number;
  left: number;
  top: number;
  onClick?: () => void;
}) {
  const [held, setHeld] = useState(false);
  const [inside, setInside] = useState(false);
  const down = held && inside;
  const width = art[0][0].length;
  const hits = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
  };
  return (
    <div
      role="button"
      className="absolute touch-none"
      style={{ left, top, width, height: BUTTON_H }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setHeld(true);
        setInside(true);
      }}
      // Windows buttons pop back up when the pointer slides off, and push in again on return.
      onPointerMove={(e) => {
        if (held) setInside(hits(e));
      }}
      onPointerUp={(e) => {
        if (!held) return;
        setHeld(false);
        if (hits(e)) onClick?.();
      }}
      onPointerCancel={() => setHeld(false)}
    >
      <PixelArt rows={down ? art[1] : art[0]} palette={PALETTE} style={{ color: BLACK }} />
      <Sys mnemonic={mnemonic} style={{ left: Math.floor((width - sysWidth(label)) / 2) + (down ? 1 : 0), top: 6 + (down ? 1 : 0) }}>
        {label}
      </Sys>
    </div>
  );
}

/* ─── Combo box ───────────────────────────────────────────────────────────── */

const CX = 60;
const CY = 44;
const CW = 140;
const CH = 19; // 3.0 Control Panel height; 3.1 went to 20
const BUTTON_X = CW - 16; // divider at CW - 17, button interior 15px

const ROWS = 8;
const ROW_H = 13; // font height
const LIST_INNER = ROWS * ROW_H;
const MAX_TOP = PATTERNS.length - ROWS;

// Scroll bar, in list-interior coordinates: arrow boxes 15px, black lines
// between, the thumb a 15px box that travels between the two lines.
const TRACK_TOP = 16;
const TRACK_H = LIST_INNER - 32;
const THUMB_MIN = 16;
const THUMB_MAX = LIST_INNER - 31;

function thumbTop(top: number) {
  return THUMB_MIN + Math.round(((THUMB_MAX - THUMB_MIN) * top) / MAX_TOP);
}

const clampTop = (t: number) => Math.min(Math.max(t, 0), MAX_TOP);

function PatternCombo({ value, onChange }: { value: number; onChange: (index: number) => void }) {
  const [focused, setFocused] = useState(false);
  const [top, setTop] = useState(0); // first visible row
  const [buttonDown, setButtonDown] = useState(false);

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps, openMenu, choose, close } =
    useMenuTracking<HTMLDivElement>({
      sticky: true,
      keyboard: true,
      keepHighlightOnLeave: true,
      releaseOutsideCloses: false,
      itemCount: () => PATTERNS.length,
      typeahead: () => NAMES,
      initialHighlight: () => value,
      onChoose: (_, index) => onChange(index),
      onOpenChange: (menu) => {
        // The list drops with the current pattern as its first visible row.
        if (menu) setTop(clampTop(value));
        else setButtonDown(false);
      },
    });

  const open = state.menu !== null;

  // Keep the highlight in view (adjusted during render when it moves).
  const highlight = state.highlight;
  const [trackedHighlight, setTrackedHighlight] = useState(highlight);
  if (highlight !== trackedHighlight) {
    setTrackedHighlight(highlight);
    if (highlight !== null) {
      setTop((t) => (highlight < t ? highlight : highlight >= t + ROWS ? highlight - ROWS + 1 : t));
    }
  }

  // The button pops back up wherever the mouse is released.
  useEffect(() => {
    if (!buttonDown) return;
    const up = () => setButtonDown(false);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [buttonDown]);

  const trigger = triggerProps("combo");

  return (
    <div ref={rootRef} className="absolute" style={{ left: CX, top: CY, width: CW, height: CH }}>
      <div
        {...trigger}
        role="combobox"
        tabIndex={0}
        aria-label="Name"
        aria-controls="w30-patterns"
        aria-expanded={open}
        className="absolute inset-0 touch-none outline-none"
        style={{ background: BLACK }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          close();
        }}
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          if (e.button === 0 && ((e.clientX - r.left) / r.width) * CW >= BUTTON_X - 1) setButtonDown(true);
          trigger.onPointerDown(e);
        }}
        onKeyDown={(e) => {
          const toggle = e.key === "F4" || (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp"));
          if (open) {
            if (toggle) {
              e.preventDefault();
              if (state.highlight !== null) choose("combo", state.highlight);
              else close();
            }
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
            return;
          }
          if (toggle) {
            e.preventDefault();
            openMenu("combo", value);
            return;
          }
          // Closed, the arrows walk the list without opening it.
          const last = PATTERNS.length - 1;
          const to =
            e.key === "ArrowDown" || e.key === "ArrowRight"
              ? value + 1
              : e.key === "ArrowUp" || e.key === "ArrowLeft"
                ? value - 1
                : e.key === "PageDown"
                  ? value + ROWS - 1
                  : e.key === "PageUp"
                    ? value - ROWS + 1
                    : e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? last
                        : null;
          if (to !== null) {
            e.preventDefault();
            onChange(Math.min(Math.max(to, 0), last));
            return;
          }
          if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
            // A letter jumps to the next pattern starting with it.
            const k = e.key.toLowerCase();
            const from = (value + 1) % NAMES.length;
            const order = [...NAMES.slice(from), ...NAMES.slice(0, from)];
            const hit = order.findIndex((name) => name.toLowerCase().startsWith(k));
            if (hit !== -1) {
              e.preventDefault();
              onChange((from + hit) % NAMES.length);
            }
          }
        }}
      >
        {/* Selection field; focus inverts it, inset a pixel. */}
        <div className="absolute" style={{ left: 1, top: 1, width: CW - 18, height: CH - 2, background: WHITE }}>
          {focused && (
            <div className="absolute" style={{ left: 1, top: 1, width: CW - 20, height: CH - 4, background: BLACK }} />
          )}
          <Sys style={{ left: 3, top: 2, color: focused ? WHITE : BLACK }}>{NAMES[value]}</Sys>
        </div>
        <PixelArt
          rows={buttonDown ? COMBO_BUTTON_DOWN : COMBO_BUTTON}
          palette={PALETTE}
          style={{ position: "absolute", left: BUTTON_X, top: 1, color: BLACK }}
        />
      </div>

      {open && (
        <div
          {...menuProps("combo")}
          id="w30-patterns"
          aria-label="Patterns"
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-10 touch-none"
          style={{ left: 0, top: CH, width: CW, height: LIST_INNER + 2, background: WHITE, border: `1px solid ${BLACK}` }}
        >
          <div className="absolute" style={{ left: 0, top: 0, width: CW - 2 - 16, height: LIST_INNER }}>
            {NAMES.slice(top, top + ROWS).map((name, i) => {
              const index = top + i;
              const lit = isLit("combo", index);
              return (
                <div
                  key={name}
                  {...itemProps(index)}
                  aria-selected={index === value}
                  className="relative"
                  style={{ height: ROW_H, background: lit ? BLACK : undefined, color: lit ? WHITE : BLACK }}
                >
                  <Sys style={{ left: 3, top: 0 }}>{name}</Sys>
                </div>
              );
            })}
          </div>
          <ScrollBar top={top} onScrollTo={setTop} />
        </div>
      )}
    </div>
  );
}

/* ─── Scroll bar ──────────────────────────────────────────────────────────── */

/**
 * The 3.0 vertical scroll bar inside the list's right border: arrows with the
 * usual auto-repeat, a track that pages until the thumb reaches the pointer,
 * and a thumb that drags.
 */
function ScrollBar({ top, onScrollTo }: { top: number; onScrollTo: (top: number) => void }) {
  const [held, setHeld] = useState<"up" | "down" | null>(null);
  const topRef = useRef(top);
  const timer = useRef<number | undefined>(undefined);
  const drag = useRef<{ y: number; top: number; scale: number } | null>(null);

  useEffect(() => {
    topRef.current = top;
  });

  const stop = () => {
    window.clearTimeout(timer.current);
    window.clearInterval(timer.current);
  };
  useEffect(() => stop, []);

  /** Scroll to `next`; false once it stops moving. */
  const go = (next: number) => {
    const t = clampTop(next);
    if (t === topRef.current) return false;
    topRef.current = t;
    onScrollTo(t);
    return true;
  };

  /** Run `step` now, then after a pause, steadily until it reports false. */
  const repeat = (step: () => boolean) => {
    stop();
    if (!step()) return;
    timer.current = window.setTimeout(() => {
      timer.current = window.setInterval(() => {
        if (!step()) stop();
      }, 50);
    }, 350);
  };

  /** Layout px per client px (the stage zooms the scene). */
  const scaleOf = (el: HTMLElement) => el.getBoundingClientRect().height / LIST_INNER || 1;

  const release = () => {
    stop();
    setHeld(null);
    drag.current = null;
  };

  const arrow = (dir: "up" | "down", y: number) => (
    <div
      className="absolute"
      style={{ left: 1, top: y, width: 15, height: 15 }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        setHeld(dir);
        repeat(() => go(topRef.current + (dir === "up" ? -1 : 1)));
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <PixelArt rows={(dir === "up" ? SCROLL_UP : SCROLL_DOWN)[held === dir ? 1 : 0]} palette={PALETTE} style={{ color: BLACK }} />
    </div>
  );

  const thumb = thumbTop(top);

  return (
    <div
      className="absolute"
      style={{ right: 0, top: 0, width: 16, height: LIST_INNER, background: BLACK }}
    >
      {arrow("up", 0)}
      <div
        className="absolute"
        style={{
          left: 1,
          top: TRACK_TOP,
          width: 15,
          height: TRACK_H,
          backgroundImage: ditherBetween(FACE, WHITE),
          backgroundSize: "2px 2px",
          imageRendering: "pixelated",
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          const bar = e.currentTarget.parentElement!;
          const scale = scaleOf(bar);
          const y = (e.clientY - bar.getBoundingClientRect().top) / scale;
          const dir = y < thumbTop(topRef.current) ? -1 : 1;
          repeat(() => {
            const t = thumbTop(topRef.current);
            if (dir < 0 ? y >= t : y < t + 15) return false;
            return go(topRef.current + dir * (ROWS - 1));
          });
        }}
        onPointerUp={release}
        onPointerCancel={release}
      />
      {/* The thumb brings its own black lines above and below. */}
      <div
        className="absolute"
        style={{ left: 1, top: thumb - 1, width: 15, height: 17, background: BLACK }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, top: topRef.current, scale: scaleOf(e.currentTarget.parentElement!) };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          // Keep the list from hot-tracking rows while the thumb is dragged.
          e.stopPropagation();
          const rows = (e.clientY - d.y) / d.scale / ((THUMB_MAX - THUMB_MIN) / MAX_TOP);
          go(d.top + Math.round(rows));
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <PixelArt rows={ARROW_BOX} palette={PALETTE} style={{ position: "absolute", left: 0, top: 1 }} />
      </div>
      {arrow("down", LIST_INNER - 15)}
    </div>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

const TITLE = "Desktop";
// Centered between the control-menu box and the right edge of the caption.
const TITLE_LEFT = 19 + Math.floor((DW - 31 - sysWidth(TITLE)) / 2);

export function Windows30Scene() {
  const [pattern, setPattern] = useState(0);
  const [applied, setApplied] = useState(0);

  return (
    <div
      className="relative select-none"
      style={{
        width: W,
        height: H,
        cursor: cursors.windows,
        // The desktop: pattern bits in black over the background color,
        // tiled from the screen's top-left corner.
        backgroundColor: FACE,
        backgroundImage: PATTERN_IMAGES[pattern],
        backgroundSize: "8px 8px",
        imageRendering: "pixelated",
      }}
    >
      <div className="absolute" style={{ left: DX, top: DY, width: DW, height: DH, background: BLACK }}>
        {/* Dialog frame: a black line, then four pixels of the caption color. */}
        <div
          className="absolute"
          style={{ left: 1, top: 1, width: DW - 2, height: DH - 2, backgroundImage: CAPTION, backgroundSize: "2px 2px", imageRendering: "pixelated" }}
        />
        <div className="absolute" style={{ left: 5, top: 4, width: DW - 10, height: DH - 9, background: WHITE }} />

        {/* Caption: control-menu box, then the title centered in the rest. */}
        <div
          className="absolute"
          style={{ left: 6, top: 5, width: DW - 12, height: 18, backgroundImage: CAPTION, backgroundSize: "2px 2px", imageRendering: "pixelated" }}
        >
          <PixelArt rows={SYSTEM_BOX} palette={PALETTE} style={{ position: "absolute", left: 0, top: 0, color: BLACK }} />
          <div className="absolute" style={{ left: 18, top: 0, width: 1, height: 18, background: BLACK }} />
          <Sys style={{ left: TITLE_LEFT, top: 3, color: WHITE }}>{TITLE}</Sys>
        </div>
        <div className="absolute" style={{ left: 6, top: 23, width: DW - 12, height: 1, background: BLACK }} />

        {/* Pattern group: a plain black rectangle, its label knocked out of the top line. */}
        <div className="absolute" style={{ left: 12, top: 33, width: 208, height: 59, border: `1px solid ${BLACK}` }} />
        <div className="absolute" style={{ left: 19, top: 30, width: sysWidth("Pattern") + 5, height: 12, background: WHITE }}>
          <Sys style={{ left: 2, top: 0, color: BLACK }}>Pattern</Sys>
        </div>
        <Sys mnemonic={0} style={{ left: 22, top: CY + 3, color: BLACK }}>
          Name:
        </Sys>
        <PatternCombo value={pattern} onChange={setPattern} />
        <PushButton art={EDIT_ART} label="Edit Pattern..." mnemonic={5} left={77} top={66} />

        {/* OK keeps the pattern; Cancel puts the last one back. */}
        <PushButton art={OK_ART} label="OK" left={241} top={44} onClick={() => setApplied(pattern)} />
        <PushButton art={CANCEL_ART} label="Cancel" left={241} top={70} onClick={() => setPattern(applied)} />
      </div>
    </div>
  );
}
