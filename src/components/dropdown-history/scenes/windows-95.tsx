import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { textWidth } from "../font-metrics";
import { PixelArt, cursors, ditherBetween, type Bitmap } from "../pixel";
import { useMenuTracking } from "../use-menu-tracking";

/*
 * Windows 95 — Display Properties › Screen Saver.
 *
 * A CBS_DROPDOWNLIST combo box in the "Windows Standard" scheme: 21px tall,
 * a sunken two-pixel field, a 16px raised button with the Marlett ▼, a navy
 * selection with a dotted focus rectangle while it has focus, and a list with
 * a one-pixel black border whose selection follows the mouse. Pick a screen
 * saver and the little monitor previews it; Preview runs it full screen until
 * the mouse moves.
 */

const FACE = "#c0c0c0";
const HILIGHT = "#ffffff";
const LIGHT = "#dfdfdf";
const SHADOW = "#808080";
const DARK = "#000000";
const NAVY = "#000080";
const TEAL = "#008080";

// DrawEdge(EDGE_RAISED): 3D-light outside, white inside. Push buttons pass
// BF_SOFT, which swaps the two so the white line sits outermost.
const EDGE = {
  window: `inset -1px -1px ${DARK}, inset 1px 1px ${LIGHT}, inset -2px -2px ${SHADOW}, inset 2px 2px ${HILIGHT}`,
  /** Scroll arrows, thumbs and the combo button (DFC_SCROLL). */
  scroll: `inset -1px -1px ${DARK}, inset 1px 1px ${LIGHT}, inset -2px -2px ${SHADOW}, inset 2px 2px ${HILIGHT}`,
  /** Push buttons (DFCS_BUTTONPUSH, BF_SOFT). */
  raised: `inset -1px -1px ${DARK}, inset 1px 1px ${HILIGHT}, inset -2px -2px ${SHADOW}, inset 2px 2px ${LIGHT}`,
  pressed: `inset -1px -1px ${HILIGHT}, inset 1px 1px ${DARK}, inset -2px -2px ${LIGHT}, inset 2px 2px ${SHADOW}`,
  sunken: `inset -1px -1px ${HILIGHT}, inset 1px 1px ${SHADOW}, inset -2px -2px ${LIGHT}, inset 2px 2px ${DARK}`,
  /** DFCS_PUSHED on a combo button: one flat shadow line. */
  flat: `inset 0 0 0 1px ${SHADOW}`,
  /** A push button held down: black frame, gray line, flat face. */
  pushed: `inset 0 0 0 1px ${DARK}, inset 0 0 0 2px ${SHADOW}`,
  /** The default button: a black ring around a normal raised edge. */
  defaultRaised: `inset 0 0 0 1px ${DARK}, inset -2px -2px ${DARK}, inset 2px 2px ${HILIGHT}, inset -3px -3px ${SHADOW}, inset 3px 3px ${LIGHT}`,
};

const W = 360;
const DIALOG_H = 274;
export const WINDOWS_95_SIZE = { width: W, height: 294 };

const SAVERS = [
  "(None)",
  "Blank Screen",
  "Curves and Colors",
  "Flying Through Space",
  "Flying Windows",
  "Mystify Your Mind",
  "Scrolling Marquee",
] as const;
type Saver = (typeof SAVERS)[number];

const VISIBLE_ROWS = 5;
const ROW_H = 13;
/** Wheel pixels per row: a ~100px notch moves the three lines Windows did. */
const WHEEL_PX_PER_ROW = 34;

/* ─── Type ────────────────────────────────────────────────────────────────── */

const msType: CSSProperties = {
  WebkitFontSmoothing: "none",
  fontKerning: "none",
  fontVariantLigatures: "none",
  letterSpacing: 0,
  whiteSpace: "pre",
  fontSize: 11,
  lineHeight: "12px",
};

/** MS Sans Serif 8. `mnemonic` underlines one letter, as Win95 always did. */
function Ms({
  children,
  bold,
  mnemonic,
  style,
}: {
  children: string;
  bold?: boolean;
  mnemonic?: number;
  style?: CSSProperties;
}) {
  const font = bold ? "msSansBold" : "msSans";
  return (
    <span
      className="relative block"
      style={{
        ...msType,
        fontFamily: bold ? "var(--font-ms-sans-bold), var(--font-ms-sans)" : "var(--font-ms-sans)",
        ...style,
      }}
    >
      {children}
      {mnemonic !== undefined && (
        <span
          aria-hidden
          className="absolute"
          style={{
            left: textWidth(children.slice(0, mnemonic), font),
            width: textWidth(children[mnemonic], font) - 1,
            top: 11,
            height: 1,
            background: "currentColor",
          }}
        />
      )}
    </span>
  );
}

/** Disabled text: gray, with a white copy one pixel down and right. */
function Etched({ children, mnemonic }: { children: string; mnemonic?: number }) {
  return (
    <span className="relative block">
      <Ms mnemonic={mnemonic} style={{ position: "absolute", left: 1, top: 1, color: HILIGHT }}>
        {children}
      </Ms>
      <Ms mnemonic={mnemonic} style={{ position: "relative", color: SHADOW }}>
        {children}
      </Ms>
    </span>
  );
}

/**
 * DrawFocusRect: a one-pixel dotted rectangle XORed onto the navy selection,
 * which on a 16-color screen alternates #FFFF7F and black.
 */
function FocusRect() {
  const h = "repeating-linear-gradient(to right, #ffff7f 0 1px, #000 1px 2px)";
  const v = "repeating-linear-gradient(to bottom, #ffff7f 0 1px, #000 1px 2px)";
  return (
    <>
      <span className="absolute inset-x-0 top-0" style={{ height: 1, backgroundImage: h }} />
      <span className="absolute inset-x-0 bottom-0" style={{ height: 1, backgroundImage: h }} />
      <span className="absolute inset-y-0 left-0" style={{ width: 1, backgroundImage: v }} />
      <span className="absolute inset-y-0 right-0" style={{ width: 1, backgroundImage: v }} />
    </>
  );
}

/* ─── Glyphs (Marlett) ────────────────────────────────────────────────────── */

const DOWN: Bitmap = ["#######", ".#####.", "..###..", "...#..."];
const UP: Bitmap = ["...#...", "..###..", ".#####.", "#######"];
const CLOSE_X: Bitmap = ["##....##", ".##..##.", "..####..", "...##...", "..####..", ".##..##.", "##....##"];
const HELP_Q: Bitmap = [".####.", "##..##", "....##", "...##.", "..##..", "..##..", "......", "..##..", "..##.."];

/* ─── Controls ────────────────────────────────────────────────────────────── */

function PushButton({
  label,
  mnemonic,
  width = 75,
  disabled,
  isDefault,
  onClick,
}: {
  label: string;
  mnemonic?: number;
  width?: number;
  disabled?: boolean;
  isDefault?: boolean;
  onClick?: () => void;
}) {
  const [down, setDown] = useState(false);
  const labelW = textWidth(label, "msSans");
  return (
    <div
      role="button"
      aria-disabled={disabled || undefined}
      className="relative"
      style={{
        width,
        height: 23,
        background: FACE,
        boxShadow: down ? EDGE.pushed : isDefault ? EDGE.defaultRaised : EDGE.raised,
      }}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDown(true);
      }}
      onPointerUp={(e) => {
        if (!down) return;
        setDown(false);
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) onClick?.();
      }}
      onPointerCancel={() => setDown(false)}
    >
      <div
        className="absolute"
        style={{ left: Math.floor((width - labelW) / 2) + (down ? 1 : 0), top: 5 + (down ? 1 : 0) }}
      >
        {disabled ? <Etched mnemonic={mnemonic}>{label}</Etched> : <Ms mnemonic={mnemonic}>{label}</Ms>}
      </div>
    </div>
  );
}

function TitleButton({ glyph, left }: { glyph: Bitmap; left: number }) {
  return (
    <div role="button" className="absolute" style={{ left, top: 2, width: 16, height: 14, background: FACE, boxShadow: EDGE.raised }}>
      <PixelArt rows={glyph} className="absolute text-black" style={{ left: glyph === CLOSE_X ? 4 : 5, top: glyph === CLOSE_X ? 3 : 2 }} />
    </div>
  );
}

/* ─── Screen savers ───────────────────────────────────────────────────────── */

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => void;

const VGA = ["#ff0000", "#00ff00", "#ffff00", "#0000ff", "#ff00ff", "#00ffff", "#ffffff"];

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function createPainter(saver: Saver, w: number, h: number): Painter | null {
  if (saver === "(None)" || saver === "Blank Screen") return null;

  if (saver === "Mystify Your Mind") {
    const shapes = [0, 1].map((k) => ({
      color: VGA[k * 3],
      points: Array.from({ length: 4 }, () => ({ x: rand(0, w), y: rand(0, h), vx: rand(-40, 40), vy: rand(-40, 40) })),
      trail: [] as { x: number; y: number }[][],
    }));
    let clock = 0;
    return (ctx, cw, ch, dt) => {
      clock += dt;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, cw, ch);
      for (const s of shapes) {
        for (const p of s.points) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.x < 0 || p.x > cw) p.vx *= -1;
          if (p.y < 0 || p.y > ch) p.vy *= -1;
        }
        s.trail.unshift(s.points.map((p) => ({ x: p.x, y: p.y })));
        s.trail.length = Math.min(s.trail.length, 5);
        if (clock > 3) s.color = VGA[Math.floor(Math.random() * VGA.length)];
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1;
        s.trail.forEach((poly, i) => {
          if (i % 1 !== 0) return;
          ctx.beginPath();
          poly.forEach((p, j) => (j ? ctx.lineTo(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5) : ctx.moveTo(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5)));
          ctx.closePath();
          ctx.stroke();
        });
      }
      if (clock > 3) clock = 0;
    };
  }

  if (saver === "Flying Through Space" || saver === "Flying Windows") {
    const flags = saver === "Flying Windows";
    const count = flags ? 18 : 90;
    const spawn = () => ({ x: rand(-1, 1), y: rand(-1, 1), z: rand(0.2, 1) });
    const items = Array.from({ length: count }, spawn);
    return (ctx, cw, ch, dt) => {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, cw, ch);
      const cx = cw / 2;
      const cy = ch / 2;
      for (const it of items) {
        it.z -= dt * (flags ? 0.22 : 0.35);
        const sx = cx + (it.x / it.z) * cx * 0.6;
        const sy = cy + (it.y / it.z) * cy * 0.6;
        if (it.z <= 0.05 || sx < -20 || sx > cw + 20 || sy < -20 || sy > ch + 20) {
          Object.assign(it, spawn(), { z: 1 });
          continue;
        }
        const size = Math.max(1, Math.round((1 - it.z) * (flags ? 9 : 2.2)));
        if (!flags) {
          ctx.fillStyle = it.z < 0.4 ? "#fff" : "#c0c0c0";
          ctx.fillRect(Math.round(sx), Math.round(sy), size, size);
          continue;
        }
        // The four-pane Windows flag.
        const q = Math.max(1, Math.round(size / 2));
        const x = Math.round(sx - q);
        const y = Math.round(sy - q);
        ctx.fillStyle = "#ff0000";
        ctx.fillRect(x, y, q, q);
        ctx.fillStyle = "#00ff00";
        ctx.fillRect(x + q + (q > 2 ? 1 : 0), y, q, q);
        ctx.fillStyle = "#0000ff";
        ctx.fillRect(x, y + q + (q > 2 ? 1 : 0), q, q);
        ctx.fillStyle = "#ffff00";
        ctx.fillRect(x + q + (q > 2 ? 1 : 0), y + q + (q > 2 ? 1 : 0), q, q);
      }
    };
  }

  if (saver === "Curves and Colors") {
    const pts = Array.from({ length: 4 }, () => ({ x: rand(0, w), y: rand(0, h), vx: rand(-50, 50), vy: rand(-50, 50) }));
    let hue = rand(0, 360);
    let life = 0;
    return (ctx, cw, ch, dt) => {
      life += dt;
      if (life > 7) {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, cw, ch);
        life = 0;
      }
      for (const p of pts) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < 0 || p.x > cw) p.vx *= -1;
        if (p.y < 0 || p.y > ch) p.vy *= -1;
      }
      hue = (hue + dt * 40) % 360;
      ctx.strokeStyle = `hsl(${hue} 100% 55%)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.bezierCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y, pts[3].x, pts[3].y);
      ctx.stroke();
    };
  }

  // Scrolling Marquee
  let x = w;
  return (ctx, cw, ch, dt) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, cw, ch);
    ctx.font = `bold ${Math.round(ch * 0.28)}px "Times New Roman", Times, serif`;
    ctx.fillStyle = "#ff0000";
    ctx.textBaseline = "middle";
    const text = "Windows 95";
    const tw = ctx.measureText(text).width;
    x -= dt * cw * 0.35;
    if (x < -tw) x = cw;
    ctx.fillText(text, Math.round(x), Math.round(ch * 0.5));
  };
}

function ScreenSaver({ saver, width, height }: { saver: Saver; width: number; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = saver === "(None)" ? TEAL : "#000";
    ctx.fillRect(0, 0, width, height);
    const paint = createPainter(saver, width, height);
    if (!paint) return;
    if (reduce) {
      paint(ctx, width, height, 0.6);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      paint(ctx, width, height, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [saver, width, height, reduce]);
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className="block"
      style={{ width, height, imageRendering: "pixelated" }}
    />
  );
}

/** The little CRT at the top of the tab. */
function Monitor({ saver }: { saver: Saver }) {
  return (
    <div className="relative" style={{ width: 148, height: 120 }}>
      <div className="absolute" style={{ left: 0, top: 0, width: 148, height: 106, background: FACE, boxShadow: EDGE.window }}>
        <div className="absolute" style={{ left: 10, top: 9, width: 128, height: 88, boxShadow: EDGE.sunken, padding: 2 }}>
          <div className="relative overflow-hidden" style={{ width: 124, height: 84, background: DARK, padding: 2 }}>
            <ScreenSaver saver={saver} width={120} height={80} />
          </div>
        </div>
        <div className="absolute" style={{ left: 128, top: 99, width: 4, height: 2, background: "#00ff00", boxShadow: `0 0 0 1px ${SHADOW}` }} />
      </div>
      <div className="absolute" style={{ left: 54, top: 106, width: 40, height: 6, background: FACE, boxShadow: `inset -1px 0 ${SHADOW}, inset 1px 0 ${HILIGHT}` }} />
      <div className="absolute" style={{ left: 34, top: 112, width: 80, height: 8, background: FACE, boxShadow: EDGE.raised }} />
    </div>
  );
}

/* ─── Combo box ───────────────────────────────────────────────────────────── */

function ComboBox({
  value,
  onChange,
  width,
}: {
  value: number;
  onChange: (index: number) => void;
  width: number;
}) {
  const [focused, setFocused] = useState(false);
  const [top, setTop] = useState(0); // first visible row of the list
  const [buttonDown, setButtonDown] = useState(false);

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps, openMenu, choose, close } =
    useMenuTracking<HTMLDivElement>({
      sticky: true,
      keyboard: true,
      keepHighlightOnLeave: true,
      releaseOutsideCloses: false,
      itemCount: () => SAVERS.length,
      typeahead: () => SAVERS,
      initialHighlight: () => value,
      onChoose: (_, index) => onChange(index),
      onOpenChange: (menu) => {
        wheelPx.current = 0;
        if (menu) setTop(Math.min(Math.max(value - 2, 0), SAVERS.length - VISIBLE_ROWS));
        else setButtonDown(false);
      },
    });

  const open = state.menu !== null;

  // Keep the keyboard highlight inside the visible rows (adjusted during
  // render when the highlight changes, rather than in an effect).
  const highlight = state.highlight;
  const [trackedHighlight, setTrackedHighlight] = useState(highlight);
  if (highlight !== trackedHighlight) {
    setTrackedHighlight(highlight);
    if (highlight !== null) {
      setTop((t) => (highlight < t ? highlight : highlight >= t + VISIBLE_ROWS ? highlight - VISIBLE_ROWS + 1 : t));
    }
  }

  const maxTop = SAVERS.length - VISIBLE_ROWS;
  const scrollBy = (d: number) => setTop((t) => Math.min(Math.max(t + d, 0), maxTop));
  const scrollTo = (t: number) => setTop(Math.min(Math.max(t, 0), maxTop));

  /*
   * The page-level wheel handler already steps aside for anything inside a
   * [data-menu], so the notches land here and have to be spent on rows. A
   * pixel accumulator rather than a row per event: one mouse notch (~100px)
   * is the three lines Windows scrolled, and a trackpad's small deltas still
   * add up instead of being rounded away.
   */
  const wheelPx = useRef(0);
  const onMenuWheel = (e: React.WheelEvent) => {
    let d = e.deltaY;
    if (e.deltaMode === 1) d *= ROW_H;
    else if (e.deltaMode === 2) d *= VISIBLE_ROWS * ROW_H;
    wheelPx.current += d;
    const rows = Math.trunc(wheelPx.current / WHEEL_PX_PER_ROW);
    if (rows === 0) return;
    wheelPx.current -= rows * WHEEL_PX_PER_ROW;
    scrollBy(rows);
  };

  const trigger = triggerProps("combo");

  return (
    <div ref={rootRef} className="relative" style={{ width, height: 21 }}>
      <div
        {...trigger}
        role="combobox"
        tabIndex={0}
        aria-label="Screen Saver"
        aria-controls="w95-savers"
        aria-expanded={open}
        className="absolute inset-0 outline-none touch-none"
        style={{ background: HILIGHT, boxShadow: EDGE.sunken }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          close();
        }}
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          // Only the arrow button draws itself pushed.
          if ((e.clientX - r.left) / r.width > (width - 18) / width) setButtonDown(true);
          trigger.onPointerDown(e);
        }}
        onPointerUp={() => setButtonDown(false)}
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
          const step =
            e.key === "ArrowDown" || e.key === "ArrowRight"
              ? 1
              : e.key === "ArrowUp" || e.key === "ArrowLeft"
                ? -1
                : 0;
          if (step) {
            e.preventDefault();
            onChange(Math.min(Math.max(value + step, 0), SAVERS.length - 1));
          } else if (e.key === "Home" || e.key === "End") {
            e.preventDefault();
            onChange(e.key === "Home" ? 0 : SAVERS.length - 1);
          } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
            const k = e.key.toLowerCase();
            const from = (value + 1) % SAVERS.length;
            const order = [...SAVERS.slice(from), ...SAVERS.slice(0, from)];
            const hit = order.findIndex((s) => s.toLowerCase().startsWith(k));
            if (hit !== -1) {
              e.preventDefault();
              onChange((from + hit) % SAVERS.length);
            }
          }
        }}
      >
        {/* Selection field: navy + dotted focus rectangle while focused. */}
        <div
          className="absolute"
          style={{
            left: 3,
            top: 3,
            width: width - 22,
            height: 15,
            background: focused ? NAVY : undefined,
            color: focused ? HILIGHT : DARK,
          }}
        >
          {focused && <FocusRect />}
          <Ms style={{ position: "absolute", left: 2, top: 1 }}>{SAVERS[value]}</Ms>
        </div>
        {/* Drop-down button. */}
        <div
          className="absolute"
          style={{ right: 2, top: 2, width: 16, height: 17, background: FACE, boxShadow: buttonDown ? EDGE.flat : EDGE.scroll }}
        >
          <PixelArt rows={DOWN} className="absolute text-black" style={{ left: 4 + (buttonDown ? 1 : 0), top: 6 + (buttonDown ? 1 : 0) }} />
        </div>
      </div>

      {open && (
        <div
          {...menuProps("combo")}
          id="w95-savers"
          onMouseDown={(e) => e.preventDefault()}
          onWheel={onMenuWheel}
          className="absolute z-10 touch-none"
          style={{ left: 0, top: 21, width, height: VISIBLE_ROWS * ROW_H + 2, background: HILIGHT, border: `1px solid ${DARK}` }}
        >
          <div className="absolute inset-y-0 left-0" style={{ right: 16 }}>
            {SAVERS.slice(top, top + VISIBLE_ROWS).map((saver, i) => {
              const index = top + i;
              const lit = isLit("combo", index);
              return (
                <div
                  key={saver}
                  {...itemProps(index)}
                  aria-selected={index === value}
                  className="relative"
                  style={{ height: ROW_H, background: lit ? NAVY : undefined, color: lit ? HILIGHT : DARK }}
                >
                  <Ms style={{ position: "absolute", left: 2, top: 0 }}>{saver}</Ms>
                </div>
              );
            })}
          </div>
          <ScrollBar
            top={top}
            maxTop={maxTop}
            rows={VISIBLE_ROWS}
            total={SAVERS.length}
            onScroll={scrollBy}
            onScrollTo={scrollTo}
          />
        </div>
      )}
    </div>
  );
}

/** A 16px Windows 95 scroll bar: raised arrow buttons, dithered track, raised thumb. */
function ScrollBar({
  top,
  maxTop,
  rows,
  total,
  onScroll,
  onScrollTo,
}: {
  top: number;
  maxTop: number;
  rows: number;
  total: number;
  onScroll: (delta: number) => void;
  onScrollTo: (top: number) => void;
}) {
  const trackH = rows * ROW_H - 32;
  const thumbH = Math.max(8, Math.round((trackH * rows) / total));
  // How far the thumb itself may travel, which is what a drag's pixels map onto.
  const travel = Math.max(trackH - thumbH, 1);
  const thumbTop = 16 + Math.round((travel * top) / Math.max(maxTop, 1));
  const drag = useRef<{ y: number; top: number } | null>(null);
  const end = () => {
    drag.current = null;
  };

  return (
    <div
      className="absolute inset-y-0 right-0"
      style={{ width: 16, backgroundImage: ditherBetween(FACE, HILIGHT), backgroundSize: "2px 2px" }}
      // Bare track: Windows paged by a screenful toward the click.
      onPointerDown={(e) => {
        e.stopPropagation();
        const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
        if (y < thumbTop) onScroll(-rows);
        else if (y > thumbTop + thumbH) onScroll(rows);
      }}
    >
      <ArrowButton glyph={UP} top={0} onStep={() => onScroll(-1)} />
      <div
        className="absolute"
        style={{ left: 0, top: thumbTop, width: 16, height: thumbH, background: FACE, boxShadow: EDGE.scroll }}
        onPointerDown={(e) => {
          // Captured, so the drag survives the pointer leaving a 16px-wide bar.
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, top };
        }}
        onPointerMove={(e) => {
          const from = drag.current;
          if (!from) return;
          onScrollTo(from.top + Math.round(((e.clientY - from.y) * maxTop) / travel));
        }}
        onPointerUp={end}
        onPointerCancel={end}
      />
      <ArrowButton glyph={DOWN} top={rows * ROW_H - 16} onStep={() => onScroll(1)} />
    </div>
  );
}

/** Scroll arrow with the classic auto-repeat: a pause, then a steady stream. */
function ArrowButton({ glyph, top, onStep }: { glyph: Bitmap; top: number; onStep: () => void }) {
  const [down, setDown] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const stop = () => {
    window.clearTimeout(timer.current);
    window.clearInterval(timer.current);
    setDown(false);
  };
  useEffect(() => stop, []);
  return (
    <div
      role="button"
      className="absolute"
      style={{ left: 0, top, width: 16, height: 16, background: FACE, boxShadow: down ? EDGE.flat : EDGE.scroll }}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDown(true);
        onStep();
        timer.current = window.setTimeout(() => {
          timer.current = window.setInterval(onStep, 50);
        }, 350);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      <PixelArt rows={glyph} className="absolute text-black" style={{ left: 4 + (down ? 1 : 0), top: 6 + (down ? 1 : 0) }} />
    </div>
  );
}

/* ─── Dialog ──────────────────────────────────────────────────────────────── */

const TABS = ["Background", "Screen Saver", "Appearance", "Settings"].map((label, i, all) => ({
  label,
  width: textWidth(label, "msSans") + 12,
  left: 8 + all.slice(0, i).reduce((sum, t) => sum + textWidth(t, "msSans") + 12, 0),
}));

function Tabs() {
  return (
    <div className="absolute inset-x-0 z-10" style={{ top: 27, height: 21 }}>
      {TABS.map(({ label: tab, width: w, left: x }) => {
        const active = tab === "Screen Saver";
        const left = active ? x - 2 : x;
        return (
          <div
            key={tab}
            role="tab"
            className="absolute"
            style={{
              left,
              top: active ? 0 : 2,
              width: active ? w + 4 : w,
              height: active ? 21 : 17,
              background: FACE,
              zIndex: active ? 2 : 1,
              // Raised on three sides; the top corners are clipped by a pixel.
              boxShadow: `inset 1px 1px ${HILIGHT}, inset -1px 0 ${DARK}, inset -2px 0 ${SHADOW}`,
              clipPath: "polygon(2px 0, calc(100% - 2px) 0, 100% 2px, 100% 100%, 0 100%, 0 2px)",
            }}
          >
            <Ms style={{ position: "absolute", left: active ? 8 : 6, top: active ? 4 : 3 }}>{tab}</Ms>
          </div>
        );
      })}
    </div>
  );
}

function GroupBox({ label, children, style }: { label: string; children: ReactNode; style: CSSProperties }) {
  return (
    <div className="absolute" style={style}>
      <div
        className="absolute inset-0"
        style={{ top: 6, border: `1px solid ${SHADOW}`, boxShadow: `1px 1px 0 ${HILIGHT}, inset 1px 1px 0 ${HILIGHT}` }}
      />
      <div className="absolute" style={{ left: 8, top: 0, background: FACE, padding: "0 2px" }}>
        <Ms>{label}</Ms>
      </div>
      {children}
    </div>
  );
}

export function Windows95Scene() {
  const [saver, setSaver] = useState(0);
  const [applied, setApplied] = useState(0);
  const [previewing, setPreviewing] = useState(false);
  const previewStart = useRef(0);

  const current = SAVERS[saver];
  const panelTop = 46;
  const groupTop = panelTop + 138;

  return (
    <div className="relative select-none" style={{ width: WINDOWS_95_SIZE.width, height: WINDOWS_95_SIZE.height, cursor: cursors.windows }}>
      <div className="absolute" style={{ left: 0, top: 0, width: W, height: DIALOG_H, background: FACE, boxShadow: EDGE.window }}>
        {/* Title bar: Windows 95 captions were solid navy. */}
        <div className="absolute" style={{ left: 3, top: 3, right: 3, height: 18, background: NAVY }}>
          <Ms bold style={{ position: "absolute", left: 3, top: 3, color: HILIGHT }}>
            Display Properties
          </Ms>
          <TitleButton glyph={HELP_Q} left={W - 6 - 2 - 16 - 2 - 16} />
          <TitleButton glyph={CLOSE_X} left={W - 6 - 2 - 16} />
        </div>

        <Tabs />

        {/* Tab page. */}
        <div
          className="absolute"
          style={{ left: 8, right: 8, top: panelTop, bottom: 38, background: FACE, boxShadow: `inset 1px 1px ${HILIGHT}, inset -1px -1px ${DARK}, inset -2px -2px ${SHADOW}` }}
        >
          <div className="absolute" style={{ left: Math.floor((W - 16 - 148) / 2), top: 10 }}>
            <Monitor saver={current} />
          </div>
        </div>

        <GroupBox label="Screen Saver" style={{ left: 16, right: 16, top: groupTop, height: 46 }}>
          <div className="absolute" style={{ left: 10, top: 19 }}>
            <ComboBox value={saver} onChange={setSaver} width={150} />
          </div>
          <div className="absolute" style={{ left: 168, top: 18 }}>
            <PushButton label="Settings..." mnemonic={2} width={75} disabled={saver === 0} />
          </div>
          <div className="absolute" style={{ left: 249, top: 18 }}>
            <PushButton
              label="Preview"
              mnemonic={3}
              width={70}
              disabled={saver === 0}
              onClick={() => {
                previewStart.current = performance.now();
                setPreviewing(true);
              }}
            />
          </div>
        </GroupBox>

        {/* OK / Cancel / Apply. Apply wakes up once something changes. */}
        <div className="absolute flex gap-1.5" style={{ right: 8, bottom: 9 }}>
          <PushButton label="OK" isDefault onClick={() => setApplied(saver)} />
          <PushButton label="Cancel" onClick={() => setSaver(applied)} />
          <PushButton label="Apply" mnemonic={0} disabled={saver === applied} onClick={() => setApplied(saver)} />
        </div>
      </div>

      {previewing && (
        <div
          className="absolute inset-0 z-20 overflow-hidden bg-black"
          style={{ cursor: "none" }}
          onPointerMove={() => {
            if (performance.now() - previewStart.current > 600) setPreviewing(false);
          }}
          onPointerDown={() => setPreviewing(false)}
        >
          <ScreenSaver saver={current} width={WINDOWS_95_SIZE.width} height={WINDOWS_95_SIZE.height} />
        </div>
      )}
    </div>
  );
}
