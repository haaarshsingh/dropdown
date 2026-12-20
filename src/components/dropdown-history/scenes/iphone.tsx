import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  AnimatePresence,
  motion,
  useIsPresent,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import type { SceneProps } from "./types";

/*
 * iPhone, June 29, 2007 — Safari turns <select> into a wheel.
 *
 * iPhone OS 1 Safari on the 320×480 screen, cropped (the page is 32px
 * shorter): the gray status bar with blue signal bars and Wi-Fi fan, the 60px
 * title-over-address bar and the toolbar, all measured from the Safari figure
 * in Apple's 2007 web content guide. Tapping the <select> raises the form
 * assistant (Previous | Next, Done) and a 320×216 picker where the keyboard
 * would be.
 *
 * - The select is painted the way WebKit's legacy iOS theme did it: "shade" and
 *   exponential "shine" gradients over the background, a separator, and a
 *   button filled with the border color under a convex white gradient that
 *   turns concave while the field has focus, with a white ▼ over a 50% black
 *   shadow. Apple's figure fixes the proportions: 27px tall, 15px text.
 * - Picker frame, wheel face, drum shading, glass bar and its shadow are
 *   sampled pixel by pixel from SpinningWheel (2009), which matched the device.
 * - The wheel is a drum: rows sit on a cylinder and foreshorten toward the
 *   ends. Drag it, flick it (a velocity-matched glide that lands exactly on a
 *   row, bouncing off the ends), tap a row, or scroll over it. The value
 *   commits when the wheel settles; the page's onchange then updates live.
 */

/* ─── Geometry ────────────────────────────────────────────────────────────── */

const SCREEN_W = 320;
const SCREEN_H = 448;
const BEZEL = 8;
export const IPHONE_SIZE = { width: SCREEN_W + BEZEL * 2, height: SCREEN_H + BEZEL * 2 };

const STATUS_H = 20;
const SAFARI_BAR_H = 60; // page title over the address row (iPhone OS 1)
const TOOLBAR_H = 44;
const PAGE_TOP = STATUS_H + SAFARI_BAR_H;
const ACCESSORY_H = 44;
const PICKER_H = 216; // the keyboard's footprint
const INPUT_H = ACCESSORY_H + PICKER_H;

const HELVETICA = "Helvetica, Arial, sans-serif";

/** The page's one form field. The web page greets you in the chosen language. */
const LANGUAGES = [
  { name: "Chinese", hello: "你好", lang: "zh-Hans" },
  { name: "English", hello: "Hello", lang: "en" },
  { name: "French", hello: "Bonjour", lang: "fr" },
  { name: "German", hello: "Hallo", lang: "de" },
  { name: "Greek", hello: "Γεια σου", lang: "el" },
  { name: "Italian", hello: "Ciao", lang: "it" },
  { name: "Japanese", hello: "こんにちは", lang: "ja" },
  { name: "Korean", hello: "안녕하세요", lang: "ko" },
  { name: "Polish", hello: "Cześć", lang: "pl" },
  { name: "Portuguese", hello: "Olá", lang: "pt" },
  { name: "Russian", hello: "Привет", lang: "ru" },
  { name: "Spanish", hello: "Hola", lang: "es" },
  { name: "Swedish", hello: "Hej", lang: "sv" },
] as const;
const COUNT = LANGUAGES.length;

// The select, in page coordinates ("in" sits in front of it).
const SELECT_X = 28;
const SELECT_Y = 64;
const SELECT_W = 122; // widest option ("Portuguese") + padding + button
const SELECT_H = 27;
const SELECT_BUTTON_W = 26; // inside the separator and the right border

// The wheel: 44px rows in a well inset 10px into the frame (11 with its rim).
const ROW_H = 44;
const MAX = (COUNT - 1) * ROW_H;
const WELL = { left: 10, top: 9, width: 300, height: 198 };
const FACE_TOP = WELL.top + 1;
const FACE_W = WELL.width - 2;
const FACE_H = WELL.height - 2; // 196
const FACE_MID = FACE_H / 2; // the bar's center line
const BAR_TOP = FACE_TOP + FACE_MID - ROW_H / 2; // 86
/** Drum radius: the rows two away from the bar fill the face to its rim. */
const DRUM_R = 130;
const CHECK_X = 12;
const TEXT_X = 36;

/* ─── Colors ──────────────────────────────────────────────────────────────── */

const EMBOSS = "0 1px 0 rgba(255, 255, 255, 0.6)";
const GLYPH_SHADOW: CSSProperties = { filter: "drop-shadow(0 -1px 0 rgba(30, 45, 66, 0.45))" };

// Gray status bar, and Safari's blue-gray bars (sampled from Apple's figure).
const STATUS_BG = "linear-gradient(#f7fafb, #e6ebee 6px, #d5dbde 13px, #c1c8cc 19px, #a9b0b9 19px)";
const SIGNAL_BLUE = "linear-gradient(#8ed0f6, #4fb4e9 30%, #3f97dc)";
const BATTERY_GREEN = "linear-gradient(#b8e894, #86dc49 35%, #6fcd38 60%, #4ea72e)";
const SAFARI_BAR_BG =
  "linear-gradient(#bfcbd9, #c3cfdd 2px, #a8b7c9 14px, #90a5bc 25px, #869cb6 40px, #8098b2 54px, #7991ab 56px, #738ca6 58px, #9da7b3 58px 59px, #b6bdc5 59px)";
const TOOLBAR_BG =
  "linear-gradient(#c6ccd3 0 1px, #a4aeba 1px 2px, #cfd8e2 2px 3px, #bac6d5 3px, #98aac0 22px, #8399b3 37px, #8098b2 41px, #7389a1 42.5px, #64778b)";

// The select (WebKit's legacy iOS theme, default colors).
const SELECT_BORDER = "#4c4c4c";
/** Shade (#fcfcfc → #b2b2b2 at 65%) and exponential Shine over white, precomposited. */
const SELECT_TITLE_BG =
  "linear-gradient(#fff, #fdfdfd 10%, #f9f9f9 20%, #f3f3f3 30%, #eee 40%, #e8e8e8 50%, #e2e2e2 60%, #ddd 70%, #d8d8d8 80%, #d3d3d3 90%, #cecece)";
/** Button: the border color under white 43% → 5% (convex), or 0% → 46% while focused (concave). */
const SELECT_CONVEX = "linear-gradient(#999, #555)";
const SELECT_CONCAVE = "linear-gradient(#4c4c4c, #9e9e9e)";
/** -webkit-tap-highlight-color's default. */
const TAP_HIGHLIGHT = "rgba(0, 0, 0, 0.4)";

// Form assistant: SpinningWheel's header and bar-button sprites.
const ACCESSORY_BG =
  "linear-gradient(#000 0 1px, #a3a3a3 1px 2px, #616161 2px, #292929 23px, #141414 23px, #282828 43px, #000 43px)";
const BLACK_BUTTON: CSSProperties = {
  borderRadius: 5,
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: "#222 #0c0c0c #0c0c0c",
  background: "linear-gradient(#5f5f5f 0 1px, #616161 1px, #1e1e1e 14px, #000 14px)",
  boxShadow: "0 1px 0 rgba(255, 255, 255, 0.3)",
};
const BLUE_BUTTON: CSSProperties = {
  borderRadius: 5,
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: "#2f353d #36506f #3a557b",
  background: "linear-gradient(#889ab4 0 1px, #8fa4c1 1px, #5f7da6 14px, #486a98 14px, #496b9a)",
  boxShadow: "0 1px 0 rgba(255, 255, 255, 0.3)",
};

// Picker: split-gloss frame, wheel face, drum shading, glass bar.
const FRAME_BG = "linear-gradient(#d7d7db 0 1px, #a9a9b5 1px, #797984 108px, #575764 108px, #1a1b25)";
const FACE = "#fcfcfc";
const SHADE = "34, 32, 41"; // #222029
const shadeStops = (alphas: number[], end: number) =>
  [...alphas.map((a, i) => `rgba(${SHADE}, ${a}) ${i * 5 + 0.5}px`), `rgba(${SHADE}, 0) ${end}px`].join(", ");
const SHADE_TOP = `linear-gradient(${shadeStops([0.863, 0.773, 0.667, 0.557, 0.439, 0.329, 0.224, 0.133, 0.055], 45)})`;
const SHADE_BOTTOM = `linear-gradient(to top, ${shadeStops([0.843, 0.749, 0.639, 0.525, 0.412, 0.302, 0.196, 0.11, 0.035], 44)})`;
const BAR_SHADOW =
  "linear-gradient(rgba(0,0,0,0.341) 0.5px, rgba(0,0,0,0.255) 1.5px, rgba(0,0,0,0.192) 2.5px, rgba(0,0,0,0.149) 3.5px, rgba(0,0,0,0.122) 4.5px, rgba(0,0,0,0.11) 5.5px, rgba(0,0,0,0.086) 7.5px, rgba(0,0,0,0.067) 9.5px, rgba(0,0,0,0.047) 12.5px, rgba(0,0,0,0.031) 15.5px, rgba(0,0,0,0.016) 19.5px, rgba(0,0,0,0.008) 23.5px, rgba(0,0,0,0) 28px)";
/**
 * SpinningWheel's glass (rgba(206,207,229,.70) over rgba(117,118,182,.45))
 * lands on the face as #dcddec / #bfc0dc. Tinting by multiply gives the same
 * face color but leaves black type black; a 10% white gloss tops the upper half.
 */
const GLASS = "linear-gradient(#dbdbed 50%, #c1c2df 50%)";
const CHECK_BLUE = "#385487";

/** "A finger UI": a soft translucent disc instead of an arrow. */
const TOUCH_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24'><circle cx='12' cy='12' r='10.5' fill='#7a7a7a' fill-opacity='.34' stroke='#000' stroke-opacity='.16'/><circle cx='12' cy='12' r='9.5' fill='none' stroke='#fff' stroke-opacity='.3'/></svg>",
)}") 12 12, pointer`;

/** iPhone OS 1's Wi-Fi fan: three bands of a 90° sector. */
const WIFI_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='16' height='12'><path d='M5.879 9.379A3 3 0 0 1 10.121 9.379L8 11.5Z'/><path d='M2.873 6.373A7.25 7.25 0 0 1 13.127 6.373L11.182 8.318A4.5 4.5 0 0 0 4.818 8.318Z'/><path d='M0.222 3.722A11 11 0 0 1 15.778 3.722L14.187 5.313A8.75 8.75 0 0 0 1.813 5.313Z'/></svg>",
)}")`;

/* ─── Wheel physics ───────────────────────────────────────────────────────── */

/** Friction time constant: a flick travels velocity × TAU and stops in 3 × TAU. */
const TAU = 360;
const SETTLE_W = 0.02; // spring rates, per ms (critically damped)
const TAP_W = 0.024;
const BOUNCE_W = 0.022;
const MAX_V = 5; // px/ms
const MIN_FLING = 0.1;
const TAP_SLOP = 6;
/** UIScrollView's rubber band: f(x) = (1 − 1 / (x·c / d + 1)) · d. */
const RUBBER = 0.55;

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
const nearestIndex = (x: number) => clamp(Math.round(x / ROW_H), 0, COUNT - 1);

function band(raw: number) {
  const pull = (x: number) => (1 - 1 / ((x * RUBBER) / FACE_H + 1)) * FACE_H;
  if (raw < 0) return -pull(-raw);
  if (raw > MAX) return MAX + pull(raw - MAX);
  return raw;
}

function unband(x: number) {
  const push = (y: number) => y / (RUBBER * (1 - Math.min(y, FACE_H - 1) / FACE_H));
  if (x < 0) return -push(-x);
  if (x > MAX) return MAX + push(x - MAX);
  return x;
}

/** A row `d` px (flat) from the bar, wrapped onto the drum. */
function drumY(d: number) {
  return DRUM_R * Math.sin(clamp(d / DRUM_R, -Math.PI / 2, Math.PI / 2));
}

function drumScale(d: number) {
  const a = Math.abs(d / DRUM_R);
  return a >= Math.PI / 2 ? 0 : Math.cos(a);
}

type Step = (t: number) => { x: number; done: boolean };

/** Critically damped spring from `from` (moving at `v0` px/ms) to `to`. */
function springStep(from: number, v0: number, to: number, w: number): Step {
  const a = from - to;
  const b = v0 + w * a;
  return (t) => {
    const e = Math.exp(-w * t);
    const x = to + (a + b * t) * e;
    const v = (b - w * (a + b * t)) * e;
    return { x, done: Math.abs(x - to) < 0.3 && Math.abs(v) < 0.02 };
  };
}

/**
 * Friction that starts at `v0` and comes to rest exactly on `to`: a cubic
 * ease-out whose initial slope is the release velocity. It lands (and
 * commits) once the remaining crawl is under a quarter pixel.
 */
function glideStep(from: number, v0: number, to: number): Step {
  const d = to - from;
  const T = (3 * d) / v0;
  return (t) => {
    const k = Math.max(0, 1 - t / T);
    const rest = d * k * k * k;
    return Math.abs(rest) < 0.25 ? { x: to, done: true } : { x: to - rest, done: false };
  };
}

/** Friction that would carry past an end of the list: hit it, overshoot, spring back. */
function bounceStep(from: number, v0: number, edge: number): Step {
  const d = v0 * TAU;
  const T = 3 * TAU;
  const k0 = Math.cbrt(1 - (edge - from) / d);
  const hit = T * (1 - k0);
  const back = springStep(edge, v0 * k0 * k0, edge, BOUNCE_W);
  return (t) => {
    if (t < hit) {
      const k = 1 - t / T;
      return { x: from + d * (1 - k * k * k), done: false };
    }
    return back(t - hit);
  };
}

function releaseVelocity(samples: { t: number; y: number }[], now: number) {
  const recent = samples.filter((s) => now - s.t <= 100);
  if (recent.length < 2) return 0;
  const first = recent[0];
  const last = recent[recent.length - 1];
  if (now - last.t > 50 || last.t <= first.t) return 0; // the finger came to rest
  return (last.y - first.y) / (last.t - first.t);
}

interface Drag {
  id: number;
  y0: number;
  raw0: number;
  /** CSS px per scene px (the stage may zoom the scene). */
  scale: number;
  top: number;
  moved: boolean;
  /** The touch landed on a turning wheel: it only stops it. */
  caught: boolean;
  samples: { t: number; y: number }[];
}

/**
 * The wheel's scroll position (`offset` = index × ROW_H puts that row in the
 * bar) and everything that moves it. `onSettle` fires when it comes to rest.
 */
function useWheel(onSettle: (index: number) => void) {
  const offset = useMotionValue(0);
  const raf = useRef(0);
  const moving = useRef(false);
  const target = useRef(0);
  const idle = useRef<number | undefined>(undefined);
  const drag = useRef<Drag | null>(null);
  const settleRef = useRef(onSettle);

  useEffect(() => {
    settleRef.current = onSettle;
  });

  useEffect(() => {
    return () => {
      cancelAnimationFrame(raf.current);
      window.clearTimeout(idle.current);
    };
  }, []);

  /** Land on the nearest row and commit it. */
  const finish = useCallback(() => {
    const index = nearestIndex(offset.get());
    offset.set(index * ROW_H);
    settleRef.current(index);
  }, [offset]);

  /** Halt all motion; reports whether the wheel was still turning. */
  const stop = useCallback(() => {
    const busy = moving.current || idle.current !== undefined;
    cancelAnimationFrame(raf.current);
    window.clearTimeout(idle.current);
    idle.current = undefined;
    moving.current = false;
    return busy;
  }, []);

  const play = useCallback(
    (step: Step, to: number) => {
      stop();
      moving.current = true;
      target.current = to;
      const start = performance.now();
      const frame = (now: number) => {
        const { x, done } = step(Math.max(0, now - start));
        if (done) {
          moving.current = false;
          offset.set(to);
          finish();
          return;
        }
        offset.set(x);
        raf.current = requestAnimationFrame(frame);
      };
      raf.current = requestAnimationFrame(frame);
    },
    [finish, offset, stop],
  );

  const settle = useCallback(
    (v: number) => {
      const x = offset.get();
      const to = nearestIndex(x) * ROW_H;
      play(springStep(x, v, to, SETTLE_W), to);
    },
    [offset, play],
  );

  const spinTo = useCallback(
    (index: number) => {
      const to = clamp(index, 0, COUNT - 1) * ROW_H;
      play(springStep(offset.get(), 0, to, TAP_W), to);
    },
    [offset, play],
  );

  const fling = useCallback(
    (velocity: number) => {
      const x = offset.get();
      const v = clamp(velocity, -MAX_V, MAX_V);
      if (x < 0 || x > MAX) {
        const edge = clamp(x, 0, MAX);
        play(springStep(x, v, edge, SETTLE_W), edge);
        return;
      }
      if (Math.abs(v) < MIN_FLING) {
        settle(v);
        return;
      }
      const land = x + v * TAU;
      if (land < 0 || land > MAX) {
        const edge = land < 0 ? 0 : MAX;
        play(bounceStep(x, v, edge), edge);
        return;
      }
      // Aim the glide at the row nearest to where friction alone would stop.
      const to = nearestIndex(land) * ROW_H;
      if ((to - x) * v <= 0 || Math.abs(to - x) < ROW_H / 4) {
        play(springStep(x, v, to, SETTLE_W), to);
        return;
      }
      play(glideStep(x, v, to), to);
    },
    [offset, play, settle],
  );

  /** Mouse wheel / trackpad: scroll directly, then snap once it goes quiet. */
  const nudge = useCallback(
    (delta: number) => {
      stop();
      offset.set(clamp(offset.get() + delta, 0, MAX));
      idle.current = window.setTimeout(() => {
        idle.current = undefined;
        settle(0);
      }, 140);
    },
    [offset, settle, stop],
  );

  const jumpTo = useCallback(
    (index: number) => {
      stop();
      offset.set(index * ROW_H);
    },
    [offset, stop],
  );

  const spinBy = useCallback(
    (rows: number) => {
      const from = moving.current ? Math.round(target.current / ROW_H) : nearestIndex(offset.get());
      spinTo(from + rows);
    },
    [offset, spinTo],
  );

  /** Dismissed mid-spin: keep whichever row is under the bar. */
  const commit = useCallback(() => {
    if (stop()) finish();
  }, [finish, stop]);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const caught = stop();
      const rect = e.currentTarget.getBoundingClientRect();
      drag.current = {
        id: e.pointerId,
        y0: e.clientY,
        raw0: unband(offset.get()),
        scale: rect.height / PICKER_H || 1,
        top: rect.top,
        moved: false,
        caught,
        samples: [{ t: e.timeStamp, y: e.clientY }],
      };
    },
    [offset, stop],
  );

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      const dy = (e.clientY - d.y0) / d.scale;
      if (!d.moved && Math.abs(dy) < TAP_SLOP) return;
      d.moved = true;
      offset.set(band(d.raw0 - dy));
      d.samples.push({ t: e.timeStamp, y: e.clientY });
      if (d.samples.length > 8) d.samples.shift();
    },
    [offset],
  );

  const onPointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      drag.current = null;
      if (d.moved) {
        fling(-releaseVelocity(d.samples, e.timeStamp) / d.scale);
        return;
      }
      // A touch stops a turning wheel; a tap on a still one brings that row
      // into the bar (unwrapping the drum to find it).
      const fromMid = (e.clientY - d.top) / d.scale - FACE_TOP - FACE_MID;
      if (d.caught || Math.abs(fromMid) >= FACE_MID) {
        settle(0);
        return;
      }
      spinTo(Math.round((offset.get() + DRUM_R * Math.asin(fromMid / DRUM_R)) / ROW_H));
    },
    [fling, offset, settle, spinTo],
  );

  const onPointerCancel = useCallback(() => {
    if (!drag.current) return;
    drag.current = null;
    settle(0);
  }, [settle]);

  return { offset, jumpTo, spinBy, commit, nudge, onPointerDown, onPointerMove, onPointerUp, onPointerCancel };
}

type WheelHandlers = Pick<
  ReturnType<typeof useWheel>,
  "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel"
>;

/* ─── Safari chrome ───────────────────────────────────────────────────────── */

function statusText(size: number): CSSProperties {
  return {
    font: `bold ${size}px/${STATUS_H}px ${HELVETICA}`,
    color: "#111",
    textShadow: EMBOSS,
    whiteSpace: "pre",
  };
}

function StatusBar() {
  return (
    <div className="absolute inset-x-0 top-0" style={{ height: STATUS_H, background: STATUS_BG }}>
      {/* Five bars on one shared gradient. */}
      {[3, 5, 7, 9, 11].map((h, i) => (
        <div
          key={h}
          className="absolute"
          style={{
            left: 2 + i * 4,
            top: 14 - h,
            width: 3,
            height: h,
            backgroundImage: SIGNAL_BLUE,
            backgroundSize: "3px 11px",
            backgroundPosition: `0 ${h - 11}px`,
            boxShadow: EMBOSS,
          }}
        />
      ))}
      <span className="absolute" style={{ left: 25, top: 0, ...statusText(12) }}>
        {"AT&T"}
      </span>
      <div className="absolute" style={{ left: 64, top: 3, filter: "drop-shadow(0 1px 0 rgba(255, 255, 255, 0.6))" }}>
        <div
          style={{
            width: 16,
            height: 12,
            background: SIGNAL_BLUE,
            maskImage: WIFI_MASK,
            WebkitMaskImage: WIFI_MASK,
          }}
        />
      </div>
      <span className="absolute inset-x-0 text-center" style={{ top: 0, ...statusText(14) }}>
        9:42 AM
      </span>
      {/* Plugged in, as in Apple's screenshot: green, with the bolt. */}
      <div className="absolute" style={{ left: 294, top: 3, width: 23, height: 11 }}>
        <div
          className="absolute"
          style={{
            left: 0,
            top: 0,
            width: 21,
            height: 11,
            padding: 1,
            borderRadius: 2,
            border: "1px solid #333",
            boxShadow: EMBOSS,
          }}
        >
          <div style={{ height: "100%", borderRadius: 1, background: BATTERY_GREEN }} />
        </div>
        <div
          className="absolute"
          style={{ left: 21, top: 3, width: 2, height: 5, borderRadius: "0 1px 1px 0", background: "#333", boxShadow: EMBOSS }}
        />
        <svg aria-hidden width={7} height={9} viewBox="0 0 7 9" className="absolute" style={{ left: 7, top: 1 }}>
          <path d="M4.5 0 0.5 5h2.7L2.2 9l4.3-5.2H3.8z" fill="#000" />
        </svg>
      </div>
    </div>
  );
}

function SafariBar({ title, lang }: { title: string; lang: string }) {
  return (
    <div className="absolute inset-x-0" style={{ top: STATUS_H, height: SAFARI_BAR_H, background: SAFARI_BAR_BG }}>
      <div
        lang={lang}
        className="absolute inset-x-0 text-center"
        style={{
          top: 2,
          font: `bold 13px/20px ${HELVETICA}`,
          color: "#4a5566",
          textShadow: "0 1px 0 rgba(255, 255, 255, 0.45)",
          whiteSpace: "pre",
        }}
      >
        {title}
      </div>
      {/* Add Bookmark */}
      <svg aria-hidden width={14} height={14} className="absolute" style={{ left: 14, top: 29, ...GLYPH_SHADOW }}>
        <path d="M5 0h4v5h5v4H9v5H5V9H0V5h5z" fill="#fff" />
      </svg>
      {/* Address field: white, inset, a highlight under its lip. */}
      <div
        className="absolute"
        style={{
          left: 42,
          top: 21,
          width: 234,
          height: 30,
          borderRadius: 6,
          borderWidth: 1,
          borderStyle: "solid",
          // Darkens the bar around the field (the white stops at the rim).
          borderColor: "rgba(24, 38, 58, 0.35) rgba(24, 38, 58, 0.25) rgba(24, 38, 58, 0.15)",
          backgroundColor: "#fff",
          backgroundClip: "padding-box",
          boxShadow: "inset 0 1px 2px rgba(0, 0, 0, 0.3), 0 1px 0 rgba(255, 255, 255, 0.35)",
        }}
      >
        <span className="absolute" style={{ left: 8, top: 2, font: `14px/28px ${HELVETICA}`, color: "#7b7b7b", whiteSpace: "pre" }}>
          http://example.com/hello
        </span>
      </div>
      {/* Reload */}
      <svg aria-hidden width={18} height={18} className="absolute" style={{ left: 287, top: 27, ...GLYPH_SHADOW }}>
        <path d="M13.4 12.7A5.75 5.75 0 1 1 13.4 5.3" fill="none" stroke="#fff" strokeWidth={2.5} />
        <path d="M15.1 2.6 15.5 7.8 10.5 6.5z" fill="#fff" />
      </svg>
    </div>
  );
}

/** Back, Forward (nothing to go forward to), Bookmarks, Pages. */
function SafariToolbar() {
  return (
    <div className="absolute inset-x-0 bottom-0" style={{ height: TOOLBAR_H, background: TOOLBAR_BG }}>
      <svg aria-hidden width={SCREEN_W} height={TOOLBAR_H} className="absolute inset-0" style={GLYPH_SHADOW}>
        <path d="M39 14v16l-13-8z" fill="#fff" />
        <path d="M109 14v16l13-8z" fill="#fff" fillOpacity={0.3} />
        <path
          d="M200 16.5C197 14.5 192 14.5 189 15.5V28.5C192 27.5 197 27.5 200 29.5C203 27.5 208 27.5 211 28.5V15.5C208 14.5 203 14.5 200 16.5ZM200 16.5V29.5"
          fill="none"
          stroke="#fff"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <path d="M282 27h-6V13h14v5" fill="none" stroke="#fff" strokeWidth={2} />
        <rect x={282} y={18} width={14} height={14} rx={1.5} fill="none" stroke="#fff" strokeWidth={2} />
      </svg>
    </div>
  );
}

/* ─── The <select> ────────────────────────────────────────────────────────── */

/** WebKit's legacy iOS menulist: gloss, separator, button, ▼. */
function SelectField({ label, focused }: { label: string; focused: boolean }) {
  const inner = SELECT_W - 2;
  const buttonLeft = inner - SELECT_BUTTON_W;
  // RenderThemeIOS: centerX = floor(button center) − 0.5, top = floor(3/8 height).
  const arrowX = Math.floor(buttonLeft + SELECT_BUTTON_W / 2) - 0.5;
  const arrowTop = Math.floor(((SELECT_H - 2) * 3) / 8);
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ borderRadius: 6, border: `1px solid ${SELECT_BORDER}`, background: SELECT_TITLE_BG }}
    >
      <span className="absolute" style={{ left: 7, top: 0, font: `15px/${SELECT_H - 2}px ${HELVETICA}`, color: "#000", whiteSpace: "pre" }}>
        {label}
      </span>
      <div className="absolute inset-y-0" style={{ left: buttonLeft - 1, width: 1, background: SELECT_BORDER }} />
      <div
        className="absolute inset-y-0"
        style={{ left: buttonLeft, width: SELECT_BUTTON_W, background: focused ? SELECT_CONCAVE : SELECT_CONVEX }}
      />
      <svg aria-hidden width={11} height={10} viewBox="0 0 11 10" className="absolute" style={{ left: arrowX - 5.5, top: arrowTop - 1 }}>
        <path d="M1 2h9L5.5 9z" fill="#000" fillOpacity={0.5} />
        <path d="M1 1h9L5.5 8z" fill="#fff" />
      </svg>
    </div>
  );
}

/* ─── Form assistant + picker ─────────────────────────────────────────────── */

const BAR_LABEL: CSSProperties = {
  font: `bold 12px/27px ${HELVETICA}`,
  textAlign: "center",
  padding: 0,
  cursor: "inherit",
  whiteSpace: "pre",
};

function FormAccessory({ onDone }: { onDone: () => void }) {
  const [down, setDown] = useState(false);
  return (
    <div className="absolute inset-x-0 top-0" style={{ height: ACCESSORY_H, background: "rgba(0, 0, 0, 0.7)" }}>
      <div className="absolute inset-0" style={{ background: ACCESSORY_BG, opacity: 0.9 }} />
      {/* Previous | Next — disabled: this page has a single field. */}
      <div className="absolute flex overflow-hidden" style={{ left: 6, top: 7, width: 137, height: 29, ...BLACK_BUTTON }}>
        <button type="button" disabled tabIndex={-1} style={{ ...BAR_LABEL, flex: "1 1 0", color: "rgba(255, 255, 255, 0.35)" }}>
          Previous
        </button>
        <span aria-hidden style={{ flex: "none", width: 1, background: "#000" }} />
        <button type="button" disabled tabIndex={-1} style={{ ...BAR_LABEL, flex: "1 1 0", color: "rgba(255, 255, 255, 0.35)" }}>
          Next
        </button>
      </div>
      <button
        type="button"
        tabIndex={-1}
        className="absolute"
        style={{
          right: 6,
          top: 7,
          width: 50,
          height: 29,
          ...BLUE_BUTTON,
          ...BAR_LABEL,
          color: "#fff",
          textShadow: "0 -1px 0 rgba(0, 0, 0, 0.8)",
        }}
        onPointerDown={() => setDown(true)}
        onPointerUp={() => setDown(false)}
        onPointerLeave={() => setDown(false)}
        onPointerCancel={() => setDown(false)}
        onClick={onDone}
      >
        Done
        {down && (
          <span aria-hidden className="absolute" style={{ inset: -1, borderRadius: 5, background: "rgba(0, 0, 0, 0.28)" }} />
        )}
      </button>
    </div>
  );
}

function WheelRow({
  index,
  label,
  checked,
  offset,
}: {
  index: number;
  label: string;
  checked: boolean;
  offset: MotionValue<number>;
}) {
  const y = useTransform(offset, (o) => drumY(index * ROW_H - o));
  const scaleY = useTransform(offset, (o) => drumScale(index * ROW_H - o));
  return (
    <motion.div
      role="option"
      aria-selected={checked}
      className="absolute left-0"
      style={{ top: FACE_MID - ROW_H / 2, width: FACE_W, height: ROW_H, y, scaleY }}
    >
      {checked && (
        <svg aria-hidden width={15} height={13} viewBox="0 0 15 13" className="absolute" style={{ left: CHECK_X, top: 16 }}>
          <path d="M0.8 7.4 2.6 5.6 5.6 8.4 12.6 0.6 14.6 2.4 5.7 12.2z" fill={CHECK_BLUE} />
        </svg>
      )}
      <span
        className="absolute"
        style={{
          left: TEXT_X,
          top: 0,
          font: `bold 20px/${ROW_H}px ${HELVETICA}`,
          color: checked ? CHECK_BLUE : "#000",
          whiteSpace: "pre",
        }}
      >
        {label}
      </span>
    </motion.div>
  );
}

function SelectionBar() {
  return (
    <div className="pointer-events-none absolute" style={{ left: WELL.left, top: BAR_TOP, width: WELL.width, height: ROW_H }}>
      <div className="absolute" style={{ inset: 1, background: GLASS, mixBlendMode: "multiply" }} />
      <div className="absolute" style={{ left: 1, right: 1, top: 1, height: ROW_H / 2 - 1, background: "rgba(255, 255, 255, 0.1)" }} />
      <div className="absolute inset-x-0 top-0" style={{ height: 1, background: "#787fa5" }} />
      <div className="absolute inset-x-0 bottom-0" style={{ height: 1, background: "#697299" }} />
      <div className="absolute left-0" style={{ top: 1, bottom: 1, width: 1, background: "linear-gradient(#b5b9ce 50%, #787fa5 50%)" }} />
      <div className="absolute right-0" style={{ top: 1, bottom: 1, width: 1, background: "linear-gradient(#adb2c7 50%, #697299 50%)" }} />
    </div>
  );
}

function Picker({
  listId,
  value,
  offset,
  nudge,
  handlers,
}: {
  listId: string;
  value: number;
  offset: MotionValue<number>;
  nudge: (delta: number) => void;
  handlers: WheelHandlers;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // The page turns wheel input into era changes; over the picker it spins the
  // wheel instead (native listener: React's onWheel is passive).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= PICKER_H;
      nudge(clamp(d, -80, 80) * 0.5);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [nudge]);

  return (
    <div
      ref={ref}
      id={listId}
      role="listbox"
      aria-label="Language"
      data-wheel-passthrough=""
      className="absolute left-0 touch-none"
      style={{ top: ACCESSORY_H, width: SCREEN_W, height: PICKER_H, background: FRAME_BG }}
      {...handlers}
    >
      {/* The well: dark rim top-left, light rim bottom-right, over the frame. */}
      <div
        className="absolute overflow-hidden"
        style={{
          ...WELL,
          borderRadius: 6,
          borderWidth: 1,
          borderStyle: "solid",
          borderColor: "rgba(0, 0, 0, 0.51) rgba(255, 255, 255, 0.35) rgba(255, 255, 255, 0.35) rgba(0, 0, 0, 0.51)",
          backgroundColor: FACE,
          backgroundClip: "padding-box",
        }}
      >
        {LANGUAGES.map((l, i) => (
          <WheelRow key={l.name} index={i} label={l.name} checked={i === value} offset={offset} />
        ))}
        <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: 45, background: SHADE_TOP }} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ height: 44, background: SHADE_BOTTOM }} />
        <div className="pointer-events-none absolute inset-x-0" style={{ top: FACE_MID + ROW_H / 2, height: 28, background: BAR_SHADOW }} />
      </div>
      <SelectionBar />
    </div>
  );
}

/** Slides up where the keyboard would be, like the keyboard did. */
function InputView({
  reduce,
  onDone,
  ...picker
}: {
  reduce: boolean;
  onDone: () => void;
  listId: string;
  value: number;
  offset: MotionValue<number>;
  nudge: (delta: number) => void;
  handlers: WheelHandlers;
}) {
  const isPresent = useIsPresent();
  return (
    <motion.div
      data-keep-open=""
      className="absolute bottom-0 left-0 touch-none"
      style={{ width: SCREEN_W, height: INPUT_H, pointerEvents: isPresent ? undefined : "none" }}
      initial={reduce ? { opacity: 0 } : { y: INPUT_H }}
      animate={
        reduce
          ? { opacity: 1, transition: { duration: 0.15 } }
          : { y: 0, transition: { duration: 0.3, ease: [0.33, 1, 0.68, 1] } }
      }
      exit={
        reduce
          ? { opacity: 0, transition: { duration: 0.15 } }
          : { y: INPUT_H, transition: { duration: 0.28, ease: [0.45, 0, 0.55, 1] } }
      }
      onMouseDown={(e) => e.preventDefault()}
    >
      <FormAccessory onDone={onDone} />
      <Picker {...picker} />
    </motion.div>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

export function IphoneScene({ onHint }: SceneProps) {
  const [value, setValue] = useState(1); // English
  const [open, setOpen] = useState(false);
  const [pressed, setPressed] = useState(false);
  const hinted = useRef(false);
  const selectRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const reduce = useReducedMotion() ?? false;
  const { offset, jumpTo, spinBy, commit, nudge, onPointerDown, onPointerMove, onPointerUp, onPointerCancel } =
    useWheel(setValue);

  const language = LANGUAGES[value];

  const show = () => {
    if (open) return;
    jumpTo(value);
    setOpen(true);
    if (!hinted.current) {
      hinted.current = true;
      onHint("Flick the wheel. It lands where it stops.");
    }
  };

  /** Done, a tap elsewhere, or focus leaving: the picker goes back down. */
  const hide = (blur: boolean) => {
    if (open) {
      commit();
      setOpen(false);
    }
    if (blur) selectRef.current?.blur();
  };

  return (
    <div
      className="relative select-none"
      style={{
        width: IPHONE_SIZE.width,
        height: IPHONE_SIZE.height,
        padding: BEZEL,
        borderRadius: 16,
        background: "#0e0e0e",
      }}
    >
      <div
        className="relative overflow-hidden"
        style={{ width: SCREEN_W, height: SCREEN_H, background: "#fff", cursor: TOUCH_CURSOR, WebkitTapHighlightColor: "transparent" }}
        onPointerDown={(e) => {
          if (open && !(e.target as Element).closest("[data-keep-open]")) hide(true);
        }}
      >
        {/* The web page */}
        <div className="absolute inset-x-0" style={{ top: PAGE_TOP, bottom: TOOLBAR_H, background: "#fff" }}>
          <div
            lang={language.lang}
            className="absolute"
            style={{ left: 12, top: 14, font: `bold 36px/40px ${HELVETICA}`, color: "#000", whiteSpace: "pre" }}
          >
            {language.hello}
          </div>
          <span className="absolute" style={{ left: 12, top: SELECT_Y, font: `15px/${SELECT_H}px ${HELVETICA}`, color: "#000" }}>
            in
          </span>
          <div
            ref={selectRef}
            role="combobox"
            aria-label="Language"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={listId}
            tabIndex={0}
            data-keep-open=""
            className="absolute outline-none"
            style={{ left: SELECT_X, top: SELECT_Y, width: SELECT_W, height: SELECT_H, touchAction: "manipulation" }}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setPressed(true);
            }}
            onPointerUp={(e) => {
              if (!pressed) return;
              setPressed(false);
              // Fingers act on lift, and only if they are still on the control.
              const r = e.currentTarget.getBoundingClientRect();
              if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) show();
            }}
            onPointerCancel={() => setPressed(false)}
            onBlur={() => hide(false)}
            onKeyDown={(e) => {
              if (open) {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  spinBy(e.key === "ArrowDown" ? 1 : -1);
                } else if (e.key === "Enter" || e.key === "Escape") {
                  e.preventDefault();
                  hide(false);
                }
                return;
              }
              if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                show();
              }
            }}
          >
            <SelectField label={language.name} focused={open} />
            {pressed && <div className="absolute inset-0" style={{ borderRadius: 6, background: TAP_HIGHLIGHT }} />}
          </div>
        </div>

        <StatusBar />
        <SafariBar title={language.hello} lang={language.lang} />
        <SafariToolbar />

        <AnimatePresence>
          {open && (
            <InputView
              key="input"
              reduce={reduce}
              onDone={() => hide(true)}
              listId={listId}
              value={value}
              offset={offset}
              nudge={nudge}
              handlers={{ onPointerDown, onPointerMove, onPointerUp, onPointerCancel }}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
