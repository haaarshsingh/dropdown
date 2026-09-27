import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useMenuTracking } from "../use-menu-tracking";

/*
 * Mac OS X 10.0 (March 2001) — System Preferences › General.
 *
 * Measured from a 1:1 capture of the 10.0.4 pane (GUIdebook) and Apple's Aqua
 * guidelines (2000, 2002): a pinstriped window, a title bar whose stripes
 * darken toward the bottom, the red / yellow gel buttons (zoom is dimmed in
 * System Preferences), and the 21px-tall pop-up button: a white body lighter
 * at the bottom than the top, and a 21px blue gel cap holding two black
 * arrows. The value carries a small gel swatch.
 *
 * The menu opens with the checked choice over the button and covers the
 * body, leaving the cap in view. Square corners, 95% opaque pinstripes, a
 * soft shadow, 18px rows; the highlight is flat blue with its own stripes,
 * edge to edge. Sticky; hover highlights; arrows, Return, Escape and typing
 * work. A choice blinks once and the menu fades.
 *
 * Choosing Graphite recolors the scene: the gel cap, the menu highlight, the
 * radio button and the window buttons turn gray-blue, as they did. (The
 * pane's Highlight Color row is left out: its 10.0 color list could not be
 * verified.)
 */

const WIN = { left: 16, top: 4, width: 595, height: 228 } as const;
/** Room for the window's shadow: ~16px at the sides, ~26px below. */
export const MAC_OS_X_SIZE = { width: WIN.width + WIN.left * 2, height: WIN.top + WIN.height + 26 };

const FONT = '"Lucida Grande", "Lucida Sans Unicode", "Lucida Sans", Geneva, Verdana, sans-serif';

type Appearance = "blue" | "graphite";
const APPEARANCES: readonly { id: Appearance; label: string }[] = [
  { id: "blue", label: "Blue" },
  { id: "graphite", label: "Graphite" },
];
const LABELS = APPEARANCES.map((a) => a.label);
const MENU_ID = "appearance";

/* ─── Color ───────────────────────────────────────────────────────────────── */

/**
 * Graphite: the same gel, with each blue replaced by a slate gray-blue of the
 * same lightness (hue 215°, 16% saturation), so highlights, midtones and
 * edges keep their weight and white stays white.
 */
function toGraphite(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const luma = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  const s = 0.16;
  const a = s * Math.min(luma, 1 - luma);
  const channel = (k: number) => {
    const v = luma - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, "0");
  };
  const h = 215 / 30;
  return `#${channel((0 + h) % 12)}${channel((8 + h) % 12)}${channel((4 + h) % 12)}`.toUpperCase();
}

/** A vertical run of one-pixel rows, as a hard-stopped gradient. */
function rows(colors: readonly string[]) {
  return `linear-gradient(to bottom, ${colors.map((c, i) => `${c} ${i}px ${i + 1}px`).join(", ")})`;
}

/** 4px pinstripes, starting with the first color at the element's top. */
function stripes(colors: readonly string[]) {
  return `repeating-linear-gradient(to bottom, ${colors.map((c, i) => `${c} ${i}px ${i + 1}px`).join(", ")})`;
}

// Window chrome, row by row from the capture.
const TITLE_ROWS = [
  "#C0C0C0", "#FFFFFF", "#FFFFFF", "#F1F1F1", "#EAEAEA", "#F1F1F1", "#FEFEFE", "#F0F0F0",
  "#E9E9E9", "#EFEFEF", "#FDFDFD", "#EEEEEE", "#E6E6E6", "#ECECEC", "#F8F8F8", "#E8E8E8",
  "#E0E0E0", "#E4E4E4", "#EFEFEF", "#E1E1E1", "#D9D9D9", "#DEDEDE", "#7F7F7F",
];
const TOOLBAR_STRIPES = ["#FAFAFA", "#FFFFFF", "#FAFAFA", "#E9E9E9"];
/** Window stripes, phased from the window's top so that y = 79 (the pane's first row) is #E6E6E6. */
const WINDOW_STRIPES = ["#EEEEEE", "#FFFFFF", "#EEEEEE", "#E6E6E6"];
/** Menus: a lighter stripe, 95% opaque. */
const MENU_STRIPES = ["rgba(255,255,255,0.95)", "rgba(249,249,249,0.95)", "rgba(230,230,230,0.95)", "rgba(249,249,249,0.95)"];

/** The pop-up's white body, top outline to bottom outline (21 rows). */
const BODY_ROWS = [
  "#A3A3A3", "#DEDEDE", "#E9E9E9", "#EAEAEA", "#EAEAEA", "#E6E6E6", "#E7E7E7", "#EBEBEB", "#EFEFEF",
  "#F1F1F1", "#F3F3F3", "#F3F3F3", "#F5F5F5", "#F8F8F8", "#FEFEFE", "#FEFEFE", "#FFFFFF", "#FFFFFF",
  "#FFFFFF", "#FFFFFF", "#6A6A6A",
];
/** The gel cap's middle column: navy top edge, dip at the midline, glowing bottom. */
const CAP_ROWS = [
  "#1256A8", "#9FC0E0", "#B9D0EA", "#B3CEE9", "#A2C3E6", "#82AFDF", "#76AAE1", "#7CB1E9", "#84B9F1",
  "#8EC3FA", "#95C9FF", "#9ED3FF", "#A0D6FF", "#A4D9FF", "#AADFFF", "#B1E5FF", "#B5EBFF", "#B8EFFF",
  "#BCF5FF", "#BBF4FF", "#6A6A6A",
];
/** The swatch beside "Blue": a tiny gel, 24×12, with darker end columns. */
const SWATCH_FILL = [
  "#6C8EC5", "#8BB0D7", "#9CBCDF", "#9DBFE1", "#8AB4E0", "#6DA3DC",
  "#73A9E1", "#80B5EA", "#8DBEF2", "#9ACBFD", "#A3D2FF", "#80B5EA",
];
const SWATCH_EDGE = [
  "#3F659D", "#5E86AE", "#7092B7", "#6F94B9", "#5E8CB7", "#4078B4",
  "#447FB9", "#568DC5", "#5F97CB", "#6EA2D5", "#72A7D9", "#72A7D9",
];

interface Theme {
  cap: string;
  capEdge: string;
  swatch: { fill: string; edge: string };
  selection: string;
  radio: string;
  radioRing: string;
  close: string;
  closeRing: string;
  minimize: string;
  minimizeRing: string;
}

const blueSelection = ["#316BBD", "#3973C6", "#316BBD", "#295AB5"];

const THEMES: Record<Appearance, Theme> = {
  blue: {
    cap: rows(CAP_ROWS),
    capEdge: "0, 50, 140",
    swatch: { fill: rows(SWATCH_FILL), edge: rows(SWATCH_EDGE) },
    selection: stripes(blueSelection),
    radio: "linear-gradient(to bottom, #2E3F8A 0%, #3F75C0 22%, #5B96DA 42%, #85B9F1 58%, #A8D4FC 76%, #DAFFFF 100%)",
    radioRing: "rgba(18, 36, 95, 0.6)",
    close: "radial-gradient(circle at 50% 100%, #FFBDB0 0%, #F98A7E 32%, #D6584B 62%, #A5301F 88%, #7A1717 100%)",
    closeRing: "rgba(90, 12, 12, 0.85)",
    minimize: "radial-gradient(circle at 50% 100%, #FFEBA6 0%, #FAC24F 34%, #EE9D1B 64%, #C66A10 88%, #9E2B07 100%)",
    minimizeRing: "rgba(110, 40, 5, 0.85)",
  },
  graphite: {
    cap: rows(CAP_ROWS.map((c, i) => (i === CAP_ROWS.length - 1 ? c : toGraphite(c)))),
    capEdge: "30, 38, 52",
    swatch: { fill: rows(SWATCH_FILL.map(toGraphite)), edge: rows(SWATCH_EDGE.map(toGraphite)) },
    selection: stripes(blueSelection.map(toGraphite)),
    radio: `linear-gradient(to bottom, ${toGraphite("#2E3F8A")} 0%, ${toGraphite("#3F75C0")} 22%, ${toGraphite("#5B96DA")} 42%, ${toGraphite("#85B9F1")} 58%, ${toGraphite("#A8D4FC")} 76%, ${toGraphite("#DAFFFF")} 100%)`,
    radioRing: "rgba(28, 36, 50, 0.6)",
    // "The three buttons at the top left of every window turn identical gray."
    close: "radial-gradient(circle at 50% 100%, #EEF2F7 0%, #C5CDD8 32%, #95A1B2 62%, #6B7789 88%, #4E5868 100%)",
    closeRing: "rgba(35, 42, 55, 0.85)",
    minimize: "radial-gradient(circle at 50% 100%, #EEF2F7 0%, #C5CDD8 32%, #95A1B2 62%, #6B7789 88%, #4E5868 100%)",
    minimizeRing: "rgba(35, 42, 55, 0.85)",
  },
};

/* ─── Type ────────────────────────────────────────────────────────────────── */

/**
 * Lucida Grande placed by its baseline. At 13px in a 16px line box the
 * baseline sits 13px down; at 11px in a 14px box, 11px down.
 */
function Text({
  x,
  right,
  baseline,
  size = 13,
  color = "#000000",
  children,
}: {
  x?: number;
  right?: number;
  baseline: number;
  size?: 11 | 13;
  color?: string;
  children: ReactNode;
}) {
  const style: CSSProperties = {
    position: "absolute",
    top: baseline - (size === 13 ? 13 : 11),
    fontFamily: FONT,
    fontSize: size,
    lineHeight: size === 13 ? "16px" : "14px",
    whiteSpace: "pre",
    color,
  };
  if (right !== undefined) {
    style.right = WIN.width - right;
    style.textAlign = "right";
  } else {
    style.left = x;
  }
  return <span style={style}>{children}</span>;
}

/* ─── Window buttons ──────────────────────────────────────────────────────── */

/** A 13px gel bead with its specular highlight and a soft contact shadow. */
function Bead({ left, fill, ring }: { left: number; fill: string; ring: string }) {
  return (
    <span
      aria-hidden
      className="absolute rounded-full"
      style={{
        left,
        top: 4,
        width: 13,
        height: 13,
        background: `radial-gradient(ellipse 4.6px 2.6px at 50% 3.3px, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.45) 55%, rgba(255,255,255,0) 100%), ${fill}`,
        boxShadow: `inset 0 0 0 1px ${ring}, inset 0 1px 0 rgba(0,0,0,0.35), 0 1px 1.5px rgba(0,0,0,0.4)`,
      }}
    />
  );
}

/* ─── Toolbar icons (redrawn, not copied) ─────────────────────────────────── */

function ShowAllIcon() {
  return (
    <svg width={32} height={32} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="mosx-plate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F8F8F8" />
          <stop offset="1" stopColor="#CDCDCD" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="3.5" width="29" height="25" rx="2.5" fill="url(#mosx-plate)" stroke="#8F8F8F" />
      {[
        [4.5, 6.5],
        [27.5, 6.5],
        [4.5, 25.5],
        [27.5, 25.5],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={1} fill="#A3A3A3" />
      ))}
      <rect x="6.5" y="10.5" width="5" height="11" rx="1.5" fill="#FDFDFD" stroke="#A5A5A5" />
      <rect x="7.5" y="15.5" width="3" height="5" rx="1" fill="#BDBDBD" />
      {/* The Apple, embossed in gray. */}
      <path
        d="M21.3 12.4c-1.1 0-2 .7-2.8.7-.8 0-1.7-.7-2.8-.7-1.9 0-3.4 1.6-3.4 4.2 0 2.8 1.9 5.8 3.3 5.8.8 0 1.3-.5 2.8-.5 1.5 0 2 .5 2.8.5 1.4 0 2.8-2.3 3.2-3.8-1.6-.7-2.1-3.3-.3-4.5-.7-1-1.8-1.7-2.8-1.7zm-.6-2.9c.1 1.1-.8 2.3-2 2.3-.2-1.1.8-2.2 2-2.3z"
        fill="#6E6E6E"
      />
    </svg>
  );
}

function DisplaysIcon() {
  return (
    <svg width={32} height={32} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="mosx-bezel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4F4F4" />
          <stop offset="1" stopColor="#C4C4C4" />
        </linearGradient>
        <linearGradient id="mosx-screen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1E4FB4" />
          <stop offset="0.55" stopColor="#4E8EE0" />
          <stop offset="1" stopColor="#8DC2FA" />
        </linearGradient>
      </defs>
      <path d="M11 23.5 8.5 29.5M21 23.5l2.5 6" stroke="#8C8C8C" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="1.5" y="2.5" width="29" height="21" rx="2.5" fill="url(#mosx-bezel)" stroke="#7C7C7C" />
      <rect x="4.5" y="5.5" width="23" height="15" fill="url(#mosx-screen)" stroke="#34507E" />
      <path d="M5 6h22v4C19 9 12 11 5 13z" fill="#FFFFFF" opacity="0.18" />
    </svg>
  );
}

function SoundIcon() {
  return (
    <svg width={32} height={32} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="mosx-cone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6A6A6A" />
          <stop offset="0.5" stopColor="#2C2C2C" />
          <stop offset="1" stopColor="#111111" />
        </linearGradient>
        <radialGradient id="mosx-rim" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#9A9A9A" />
          <stop offset="1" stopColor="#1E1E1E" />
        </radialGradient>
      </defs>
      <path d="M8 11.5h4.5L21 3.5v25l-8.5-8H8z" fill="url(#mosx-cone)" stroke="#0E0E0E" strokeLinejoin="round" />
      <ellipse cx="21" cy="16" rx="3.4" ry="12.4" fill="url(#mosx-rim)" stroke="#0E0E0E" />
      <ellipse cx="20.2" cy="10" rx="0.9" ry="3.2" fill="#FFFFFF" opacity="0.55" />
      <rect x="5.5" y="12.5" width="3" height="7" rx="1" fill="#4A4A4A" stroke="#0E0E0E" />
    </svg>
  );
}

function NetworkIcon() {
  return (
    <svg width={32} height={32} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <radialGradient id="mosx-globe" cx="0.36" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#A9C4FF" />
          <stop offset="0.45" stopColor="#3C63D6" />
          <stop offset="1" stopColor="#0A1C62" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="13.5" fill="url(#mosx-globe)" stroke="#0B1A55" />
      <g fill="none" stroke="#CFE0FF" strokeWidth="0.7" opacity="0.85">
        <ellipse cx="16" cy="16" rx="5.5" ry="13.3" />
        <path d="M16 2.7v26.6M3.3 12h25.4M3.3 20h25.4M6 7.5c6 3 14 3 20 0M6 24.5c6-3 14-3 20 0" />
      </g>
      {[
        [10.5, 12],
        [21.5, 12],
        [16, 7.5],
        [10.5, 20],
        [21.5, 20],
        [16, 24.5],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={1.1} fill="#FFFFFF" />
      ))}
    </svg>
  );
}

function StartupDiskIcon() {
  return (
    <svg width={32} height={32} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="mosx-drive" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F2F2F2" />
          <stop offset="1" stopColor="#9E9E9E" />
        </linearGradient>
      </defs>
      <rect x="3.5" y="6.5" width="25" height="21" rx="2.5" fill="url(#mosx-drive)" stroke="#666666" />
      <path d="M4 11.5h24" stroke="#8A8A8A" />
      <rect x="11.5" y="13.5" width="9" height="11" rx="1.5" fill="#8B8B8B" stroke="#6A6A6A" />
      <path
        d="M14.2 17.2c0-1.2.8-1.9 1.9-1.9s1.8.7 1.8 1.6c0 1.3-1.7 1.4-1.7 2.8M16.2 21.8v.3"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

const TOOLBAR: readonly { label: string; center: number; Icon: () => ReactNode }[] = [
  { label: "Show All", center: 45, Icon: ShowAllIcon },
  { label: "Displays", center: 135, Icon: DisplaysIcon },
  { label: "Sound", center: 214, Icon: SoundIcon },
  { label: "Network", center: 297, Icon: NetworkIcon },
  { label: "Startup Disk", center: 381, Icon: StartupDiskIcon },
];

/* ─── The pop-up button ───────────────────────────────────────────────────── */

/** Window coordinates of the button: 208 × 21, the last 21 columns the cap. */
const POP = { left: 234, top: 95, width: 208, height: 21 } as const;
const CAP_W = 21;
const BODY_W = POP.width - CAP_W;
/** The value's baseline, 15px below the button's top. */
const POP_BASELINE = 15;

/** Menu: covers the body from 2px in, stops at the cap; 4px padding, 18px rows. */
const MENU = { left: POP.left + 2, width: BODY_W - 2, padding: 4, row: 18, rowBaseline: 14 } as const;
const menuTop = (current: number) =>
  POP.top + POP_BASELINE - MENU.rowBaseline - MENU.padding - current * MENU.row;
const MENU_H = MENU.padding * 2 + APPEARANCES.length * MENU.row;

function Swatch({ appearance, left, top }: { appearance: Appearance; left: number; top: number }) {
  const { fill, edge } = THEMES[appearance].swatch;
  return (
    <span
      aria-hidden
      className="absolute"
      style={{
        left,
        top,
        width: 24,
        height: 12,
        background: `${edge} left top / 1px 12px no-repeat, ${edge} right top / 1px 12px no-repeat, ${fill}`,
      }}
    />
  );
}

function PopUpButton({ appearance }: { appearance: Appearance }) {
  const theme = THEMES[appearance];
  const label = APPEARANCES.find((a) => a.id === appearance)?.label ?? "";
  return (
    <span
      aria-hidden
      className="absolute overflow-hidden"
      style={{
        left: 0,
        top: 0,
        width: POP.width,
        height: POP.height,
        borderRadius: 5,
        boxShadow: "0 1px 1.2px rgba(0,0,0,0.28)",
      }}
    >
      {/* Body: its left end shades toward the rounded edge. */}
      <span
        className="absolute"
        style={{
          left: 0,
          top: 0,
          width: BODY_W,
          height: POP.height,
          background: `linear-gradient(to right, rgba(0,0,0,0.3) 0 1px, rgba(0,0,0,0.19) 1px 2px, rgba(0,0,0,0.08) 2px 3px, rgba(0,0,0,0.03) 3px 4px, rgba(0,0,0,0) 4px), ${rows(BODY_ROWS)}`,
        }}
      />
      {/* Cap: a dark divider on the left, deepening toward the right edge. */}
      <span
        className="absolute"
        style={{
          left: BODY_W,
          top: 0,
          width: CAP_W,
          height: POP.height,
          background: `linear-gradient(to right, rgba(${theme.capEdge},0.35) 0 1px, rgba(${theme.capEdge},0) 1px), linear-gradient(to left, rgba(${theme.capEdge},0.65) 0 1px, rgba(${theme.capEdge},0.45) 1px 2px, rgba(${theme.capEdge},0.22) 2px 3px, rgba(${theme.capEdge},0.1) 3px 4px, rgba(${theme.capEdge},0) 4px), ${theme.cap}`,
        }}
      >
        {/* Black arrows, one up, one down (black in 2000; still near-black in 2002). */}
        <svg className="absolute" width={CAP_W} height={POP.height} viewBox={`0 0 ${CAP_W} ${POP.height}`} style={{ left: 0, top: 0 }}>
          <path d="M7 9h5L9.5 4.2zM7 11h5l-2.5 4.8z" fill="#000000" />
        </svg>
      </span>
      <Swatch appearance={appearance} left={7} top={4} />
      <span
        className="absolute"
        style={{ left: 37, top: POP_BASELINE - 13, fontFamily: FONT, fontSize: 13, lineHeight: "16px", whiteSpace: "pre", color: "#000000" }}
      >
        {label}
      </span>
    </span>
  );
}

/* ─── Radio buttons ───────────────────────────────────────────────────────── */

function Radio({ on, theme }: { on: boolean; theme: Theme }) {
  return (
    <span
      aria-hidden
      className="absolute rounded-full"
      style={{
        left: 0,
        top: 0,
        width: 14,
        height: 14,
        background: `radial-gradient(ellipse 4.2px 2.2px at 50% 2.7px, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.35) 60%, rgba(255,255,255,0) 100%), ${
          on
            ? theme.radio
            : "linear-gradient(to bottom, #8C8C8C 0%, #A8A8A8 20%, #CFCFCF 45%, #C4C4C4 55%, #E4E4E4 75%, #FFFFFF 100%)"
        }`,
        boxShadow: `inset 0 0 0 1px ${on ? theme.radioRing : "rgba(0,0,0,0.5)"}, 0 1px 1px rgba(0,0,0,0.28)`,
      }}
    >
      {on && <span className="absolute rounded-full" style={{ left: 4.5, top: 4, width: 5, height: 5, background: "#000000" }} />}
    </span>
  );
}

const SCROLL_CHOICES = ["Jump to next page", "Scroll to here"] as const;

/* ─── Scene ───────────────────────────────────────────────────────────────── */

export function MacOsXScene() {
  const [appearance, setAppearance] = useState<Appearance>("blue");
  const [scrollTo, setScrollTo] = useState(0);
  /** The menu fades as it was drawn: its colors and check don't update mid-fade. */
  const [drawnAs, setDrawnAs] = useState<Appearance>("blue");

  const current = APPEARANCES.findIndex((a) => a.id === appearance);

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps } = useMenuTracking<HTMLDivElement>({
    sticky: true,
    keyboard: true,
    blinks: 1,
    blinkInterval: 70,
    fadeOut: 200,
    itemCount: () => APPEARANCES.length,
    typeahead: () => LABELS,
    initialHighlight: () => current,
    onOpenChange: (menu) => {
      if (menu) setDrawnAs(appearance);
    },
    onChoose: (_, index) => setAppearance(APPEARANCES[index].id),
  });

  const open = state.menu === MENU_ID;

  // Arrow keys belong to the open menu; keep ←/→ from leaving the era.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const theme = THEMES[appearance];
  const menuTheme = THEMES[drawnAs];
  const checked = APPEARANCES.findIndex((a) => a.id === drawnAs);

  return (
    <div
      ref={rootRef}
      className="relative select-none"
      style={{ width: MAC_OS_X_SIZE.width, height: MAC_OS_X_SIZE.height, fontFamily: FONT, cursor: "default" }}
    >
      <div
        className="absolute overflow-hidden"
        style={{
          left: WIN.left,
          top: WIN.top,
          width: WIN.width,
          height: WIN.height,
          borderRadius: "5px 5px 0 0",
          boxShadow: "0 10px 16px rgba(0,0,0,0.62), 0 0 0 0.5px rgba(0,0,0,0.12)",
          background: stripes(WINDOW_STRIPES),
        }}
      >
        {/* Title bar */}
        <div className="absolute inset-x-0 top-0" style={{ height: TITLE_ROWS.length, background: rows(TITLE_ROWS) }} />
        <Bead left={9} fill={theme.close} ring={theme.closeRing} />
        <Bead left={31} fill={theme.minimize} ring={theme.minimizeRing} />
        {/* Zoom is dimmed in System Preferences. */}
        <Bead
          left={53}
          fill="radial-gradient(circle at 50% 100%, #FFFFFF 0%, #F4F4F4 38%, #DCDCDC 70%, #C2C2C2 100%)"
          ring="rgba(0,0,0,0.3)"
        />
        <span
          className="absolute inset-x-0 text-center"
          style={{ top: 16 - 13, fontSize: 13, lineHeight: "16px", whiteSpace: "pre", color: "#000000" }}
        >
          General
        </span>

        {/* Toolbar: Show All, then the favorite panes */}
        <div className="absolute inset-x-0" style={{ top: 23, height: 55, background: stripes(TOOLBAR_STRIPES) }} />
        <div className="absolute inset-x-0" style={{ top: 78, height: 1, background: "#A3A3A3" }} />
        <div
          className="absolute"
          style={{
            left: 85,
            top: 26,
            width: 1,
            height: 49,
            background: "repeating-linear-gradient(to bottom, #808080 0 1px, transparent 1px 3px)",
          }}
        />
        {TOOLBAR.map(({ label, center, Icon }) => (
          <div key={label}>
            <div className="absolute" style={{ left: center - 16, top: 29, width: 32, height: 32 }}>
              <Icon />
            </div>
            <span
              className="absolute text-center"
              style={{ left: center - 40, width: 80, top: 73 - 11, fontSize: 11, lineHeight: "14px", whiteSpace: "pre", color: "#000000" }}
            >
              {label}
            </span>
          </div>
        ))}

        {/* Appearance */}
        <Text right={227} baseline={110}>
          Appearance:
        </Text>
        <div
          {...triggerProps(MENU_ID)}
          aria-label="Appearance"
          className="absolute touch-none"
          style={{ left: POP.left, top: POP.top, width: POP.width, height: POP.height }}
        >
          <PopUpButton appearance={appearance} />
        </div>
        <Text x={236} baseline={132} size={11}>
          for the overall look of buttons, menus and windows
        </Text>

        <div className="absolute" style={{ left: 12, top: 153, width: 570, height: 1, background: "#949494" }} />

        {/* Scroll bar behavior: two Aqua radio buttons */}
        <Text right={227} baseline={184}>
          Click in the scroll bar to:
        </Text>
        <div role="radiogroup" aria-label="Click in the scroll bar to">
          {SCROLL_CHOICES.map((choice, i) => (
            <button
              key={choice}
              type="button"
              role="radio"
              aria-checked={scrollTo === i}
              className="absolute outline-none"
              style={{ left: 235, top: 173 + i * 21, width: 150, height: 16, padding: 0, background: "none", border: 0, textAlign: "left", cursor: "default" }}
              onClick={() => setScrollTo(i)}
            >
              <Radio on={scrollTo === i} theme={theme} />
              <span
                className="absolute"
                style={{ left: 18, top: 11 - 13, fontSize: 13, lineHeight: "16px", whiteSpace: "pre", color: "#000000" }}
              >
                {choice}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* The menu, over the button with the checked row level with it */}
      {open && (
        <div
          {...menuProps(MENU_ID)}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute touch-none"
          style={{
            left: WIN.left + MENU.left,
            top: WIN.top + menuTop(checked),
            width: MENU.width,
            height: MENU_H,
            background: stripes(MENU_STRIPES),
            boxShadow: "0 3px 8px rgba(0,0,0,0.45)",
            opacity: state.phase === "closing" ? 0 : 1,
            transition: state.phase === "closing" ? "opacity 200ms linear" : "none",
          }}
        >
          {APPEARANCES.map((item, i) => {
            const lit = isLit(MENU_ID, i);
            return (
              <div
                key={item.id}
                {...itemProps(i)}
                aria-selected={i === checked}
                className="absolute inset-x-0"
                style={{
                  top: MENU.padding + i * MENU.row,
                  height: MENU.row,
                  background: lit ? menuTheme.selection : undefined,
                  color: lit ? "#FFFFFF" : "#000000",
                  fontSize: 13,
                  lineHeight: "16px",
                  whiteSpace: "pre",
                }}
              >
                {i === checked && (
                  <span className="absolute" style={{ left: 5, top: MENU.rowBaseline - 13 }}>
                    ✓
                  </span>
                )}
                <Swatch appearance={item.id} left={22} top={3} />
                <span className="absolute" style={{ left: 52, top: MENU.rowBaseline - 13 }}>
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
