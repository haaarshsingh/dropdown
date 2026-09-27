import { useId, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion, type Variants } from "motion/react";
import { useMenuTracking } from "../use-menu-tracking";

/*
 * macOS Tahoe (26, September 2025) — a Finder window in Liquid Glass.
 *
 * The toolbar has no background any more: its controls float as glass
 * capsules over the content, and the sidebar is a glass panel inset inside
 * the window. The View control drops a glass menu whose rows now carry
 * icons, one column per section, next to the checkmark and the shortcuts
 * (critics found them cluttered; macOS 27 removed many). Glass doesn't fade
 * in: it bends into place from the button. Choose a view and the folder
 * re-lays itself out — the same menu the 1984 Finder had, forty years on.
 *
 * Measured with AppKit on this Mac (macOS 27, the same menu engine): menus
 * are NSGlassEffectView with a 12pt corner radius; rows 24pt; 5pt top and
 * bottom padding; separators 11pt; the selection is inset 5pt with a ~7pt
 * radius and renders #3478F6; the checkmark's ink sits at x 13.5–22.5 and
 * titles begin at x 30 with a state column; shortcuts are #8C8C8C and end
 * 18pt from the edge. Traffic lights are 14pt, 23pt apart, centered on the
 * 52pt toolbar row. Tahoe added item icons (≈12–14pt) in a column of their
 * own, which this Mac no longer draws; their column is inferred.
 */

const SF = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif';
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const LABEL = "rgba(0, 0, 0, 0.85)"; // labelColor
const SECONDARY = "rgba(0, 0, 0, 0.5)"; // secondaryLabelColor
const SHORTCUT = "rgba(0, 0, 0, 0.45)"; // renders #8C8C8C on white (measured)
const SEPARATOR = "rgba(0, 0, 0, 0.1)";
const ACCENT = "#007AFF"; // controlAccentColor — tints sidebar icons
const MENU_SELECTION = "#3478F6"; // the menu's selection material (measured)
const CONTENT_SELECTION = "#0064E1"; // selectedContentBackgroundColor (measured)
const FOCUS_RING = "rgba(0, 103, 244, 0.5)";

/** 13px SF in a 16px line box puts the baseline 12.9px down. */
const LINE = 16;

export const TAHOE_SIZE = { width: 560, height: 380 };

/* ─── Window geometry (window coordinates) ────────────────────────────────── */

const WIN = { left: 16, top: 14, width: 528, height: 340 };
/** Tahoe rounds windows with toolbars harder; the sidebar is concentric. */
const WIN_RADIUS = 26;
const SIDEBAR = { left: 8, top: 8, width: 172, height: WIN.height - 16, radius: 18 };
/** Toolbar row: 52pt tall, capsules 36pt, everything centered on y = 26. */
const BAR_CENTER = 26;
const CAPSULE_H = 36;
const CAPSULE_TOP = BAR_CENTER - CAPSULE_H / 2;
const NAV = { left: SIDEBAR.left + SIDEBAR.width + 10, width: 72 };
const SEARCH = { left: WIN.width - 10 - CAPSULE_H, width: CAPSULE_H };
const VIEW_BTN = { left: SEARCH.left - 8 - 56, width: 56 };

/** The file area to the right of the sidebar. */
const AREA = { left: 188, top: 58, right: WIN.width - 8, bottom: WIN.height - 8 };
const AREA_W = AREA.right - AREA.left;

/* ─── Files: each release's wallpaper, drawn as abstract art ──────────────── */

type Shape =
  | { d: string; fill: string; opacity?: number }
  | { ellipse: [cx: number, cy: number, rx: number, ry: number, rotate: number]; fill: string; opacity?: number };

interface Art {
  sky: string[];
  glow?: [cx: number, cy: number, r: number, color: string];
  shapes: Shape[];
  streak?: string;
}

interface FileInfo {
  name: string;
  date: string;
  size: string;
  art: Art;
}

// Sorted by name, as Finder lists them. Dates are each release day.
const FILES: FileInfo[] = [
  {
    name: "Big Sur.heic",
    date: "Nov 12, 2020",
    size: "5.9 MB",
    art: {
      sky: ["#FFC38A", "#F7888D", "#B35FB5"],
      glow: [118, 30, 26, "rgba(255, 236, 200, 0.8)"],
      shapes: [
        { d: "M0 58C28 44 58 62 88 52C112 44 136 36 160 40V100H0Z", fill: "#7B4FC9" },
        { d: "M0 70C34 58 70 80 104 66C126 58 144 60 160 56V100H0Z", fill: "#3A4FC4" },
        { d: "M0 84C40 74 78 96 118 82C136 76 150 78 160 76V100H0Z", fill: "#1D2A78" },
      ],
    },
  },
  {
    name: "Monterey.heic",
    date: "Oct 25, 2021",
    size: "7.3 MB",
    art: {
      sky: ["#3A2BD6", "#7A36D8", "#C247B5"],
      shapes: [
        { d: "M0 38C30 26 64 48 96 36C124 26 144 30 160 22V46C140 56 116 50 92 60C60 72 30 54 0 64Z", fill: "#FF8A5B", opacity: 0.9 },
        { d: "M0 66C36 54 72 76 110 62C132 54 148 56 160 50V100H0Z", fill: "#E4509D" },
        { d: "M0 82C44 70 84 92 124 80C140 76 152 76 160 74V100H0Z", fill: "#3B2AA8" },
      ],
    },
  },
  {
    name: "Sequoia.heic",
    date: "Sep 16, 2024",
    size: "6.4 MB",
    art: {
      sky: ["#0B3D4C", "#0F5E62", "#0A2F45"],
      shapes: [
        { d: "M0 30C40 10 80 50 120 30C136 22 150 20 160 24V52C136 44 112 62 80 56C48 50 24 66 0 60Z", fill: "#2BB395", opacity: 0.85 },
        { d: "M0 62C30 50 66 74 100 60C124 50 146 56 160 50V76C132 84 104 70 76 80C48 90 24 78 0 86Z", fill: "#7FE3C6", opacity: 0.8 },
        { d: "M0 90C40 80 80 100 120 88C140 82 152 84 160 82V100H0Z", fill: "#155A86" },
      ],
    },
  },
  {
    name: "Sonoma.heic",
    date: "Sep 26, 2023",
    size: "4.8 MB",
    art: {
      sky: ["#AFDDF6", "#E7F1EA", "#F7E9C8"],
      shapes: [
        { d: "M0 60C30 46 60 52 90 48C118 44 140 50 160 44V100H0Z", fill: "#A9D17A" },
        { d: "M0 72C26 62 56 70 84 64C112 58 138 66 160 60V100H0Z", fill: "#69AD5E" },
        { d: "M0 86C34 76 70 88 104 80C128 74 146 80 160 78V100H0Z", fill: "#2F7548" },
      ],
    },
  },
  {
    name: "Tahoe.heic",
    date: "Sep 15, 2025",
    size: "9.2 MB",
    art: {
      sky: ["#061B4E", "#0C4FB8", "#2E8CF0"],
      glow: [40, 70, 50, "rgba(120, 200, 255, 0.35)"],
      shapes: [
        { d: "M0 52C34 36 70 60 106 44C128 34 146 38 160 32V58C136 66 110 56 84 66C54 78 26 62 0 72Z", fill: "#6FC4FF", opacity: 0.75 },
        { d: "M0 74C36 62 74 84 112 70C134 62 150 64 160 60V100H0Z", fill: "#1463D6" },
        { d: "M0 88C40 80 82 98 122 86C140 80 152 82 160 80V100H0Z", fill: "#0A3A8F" },
      ],
      streak: "M0 70C30 60 64 76 98 64",
    },
  },
  {
    name: "Ventura.heic",
    date: "Oct 24, 2022",
    size: "8.1 MB",
    art: {
      sky: ["#FFE0BF", "#FFA066", "#F2572B"],
      shapes: [
        { ellipse: [100, 54, 46, 22, -24], fill: "#FF7A3A", opacity: 0.9 },
        { ellipse: [112, 60, 40, 16, 18], fill: "#E8401C", opacity: 0.85 },
        { ellipse: [86, 64, 34, 12, -8], fill: "#FFC08A", opacity: 0.8 },
      ],
    },
  },
];

function Wallpaper({ art }: { art: Art }) {
  // Gradient ids end up inside url(#…), so keep them to plain characters.
  const id = `wp${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const sky = `${id}-sky`;
  const glow = `${id}-glow`;
  return (
    <svg aria-hidden viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" className="block size-full">
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          {art.sky.map((color, i) => (
            <stop key={color} offset={i / (art.sky.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
        {art.glow && (
          <radialGradient id={glow}>
            <stop offset="0" stopColor={art.glow[3]} />
            <stop offset="1" stopColor={art.glow[3]} stopOpacity="0" />
          </radialGradient>
        )}
      </defs>
      <rect width="160" height="100" fill={`url(#${sky})`} />
      {art.glow && <circle cx={art.glow[0]} cy={art.glow[1]} r={art.glow[2]} fill={`url(#${glow})`} />}
      {art.shapes.map((shape, i) =>
        "d" in shape ? (
          <path key={i} d={shape.d} fill={shape.fill} opacity={shape.opacity} />
        ) : (
          <ellipse
            key={i}
            cx={shape.ellipse[0]}
            cy={shape.ellipse[1]}
            rx={shape.ellipse[2]}
            ry={shape.ellipse[3]}
            transform={`rotate(${shape.ellipse[4]} ${shape.ellipse[0]} ${shape.ellipse[1]})`}
            fill={shape.fill}
            opacity={shape.opacity}
          />
        ),
      )}
      {art.streak && <path d={art.streak} fill="none" stroke="rgba(255, 255, 255, 0.5)" strokeWidth={1.5} />}
    </svg>
  );
}

/* ─── The four views and where each file sits in them ────────────────────── */

type ViewId = "icons" | "list" | "columns" | "gallery";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

// Icons: 64pt icons, the 16:10 image fitted inside, three to a row.
const ICON_CELL = AREA_W / 3;
const ICON_ROW = 110;
const iconBox = (i: number) => ({
  cx: AREA.left + ICON_CELL * (i % 3) + ICON_CELL / 2,
  top: AREA.top + 8 + ICON_ROW * Math.floor(i / 3),
});

// List & Columns: 24pt rows with a 16pt icon.
const ROW = 24;
const LIST_TOP = AREA.top + 24; // under the column headers
const COLUMNS_TOP = AREA.top + 4;
const COLUMN_1_RIGHT = AREA.left + 162;

// Gallery: a big preview over a strip of thumbnails.
const STRIP_W = 48;
const STRIP_H = 30;
const STRIP_GAP = 6;
const STRIP_LEFT = AREA.left + (AREA_W - (FILES.length * STRIP_W + (FILES.length - 1) * STRIP_GAP)) / 2;
const STRIP_TOP = AREA.bottom - 12 - STRIP_H - 18;
const GALLERY_PREVIEW: Rect = { x: AREA.left + (AREA_W - 296) / 2, y: AREA.top + 6, w: 296, h: 185, r: 4 };
const COLUMN_PREVIEW: Rect = {
  x: COLUMN_1_RIGHT + 1 + (AREA.right - COLUMN_1_RIGHT - 1 - 144) / 2,
  y: AREA.top + 18,
  w: 144,
  h: 90,
  r: 3,
};

function tileRect(view: ViewId, i: number): Rect {
  if (view === "icons") {
    const { cx, top } = iconBox(i);
    return { x: cx - 32, y: top + 12, w: 64, h: 40, r: 2 };
  }
  if (view === "list") return { x: AREA.left + 8, y: LIST_TOP + ROW * i + 7, w: 16, h: 10, r: 1 };
  if (view === "columns") return { x: AREA.left + 8, y: COLUMNS_TOP + ROW * i + 7, w: 16, h: 10, r: 1 };
  return { x: STRIP_LEFT + i * (STRIP_W + STRIP_GAP), y: STRIP_TOP, w: STRIP_W, h: STRIP_H, r: 3 };
}

/* ─── SF-Symbol-style glyphs (drawn, 14pt box) ────────────────────────────── */

function Glyph({ size = 14, children, style }: { size?: number; children: ReactNode; style?: CSSProperties }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "block", ...style }}
    >
      {children}
    </svg>
  );
}

/** square.grid.2x2 */
const IconsGlyph = () => (
  <>
    <rect x="1.6" y="1.6" width="4.6" height="4.6" rx="1.2" />
    <rect x="7.8" y="1.6" width="4.6" height="4.6" rx="1.2" />
    <rect x="1.6" y="7.8" width="4.6" height="4.6" rx="1.2" />
    <rect x="7.8" y="7.8" width="4.6" height="4.6" rx="1.2" />
  </>
);
/** list.bullet */
const ListGlyph = () => (
  <>
    <path d="M5.2 3.2h7.3M5.2 7h7.3M5.2 10.8h7.3" />
    <circle cx="2" cy="3.2" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="2" cy="7" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="2" cy="10.8" r="0.9" fill="currentColor" stroke="none" />
  </>
);
/** rectangle.split.3x1 */
const ColumnsGlyph = () => (
  <>
    <rect x="1" y="2" width="12" height="10" rx="2" />
    <path d="M5 2v10M9 2v10" />
  </>
);
/** rectangle.bottomthird.inset.filled — a big picture over a strip */
const GalleryGlyph = () => (
  <>
    <rect x="1" y="1.6" width="12" height="7.4" rx="1.6" />
    <rect x="1" y="10.4" width="3.2" height="2.4" rx="0.7" fill="currentColor" stroke="none" />
    <rect x="5.4" y="10.4" width="3.2" height="2.4" rx="0.7" fill="currentColor" stroke="none" />
    <rect x="9.8" y="10.4" width="3.2" height="2.4" rx="0.7" fill="currentColor" stroke="none" />
  </>
);

const VIEWS: { id: ViewId; label: string; key: string; Icon: () => ReactNode }[] = [
  { id: "icons", label: "as Icons", key: "1", Icon: IconsGlyph },
  { id: "list", label: "as List", key: "2", Icon: ListGlyph },
  { id: "columns", label: "as Columns", key: "3", Icon: ColumnsGlyph },
  { id: "gallery", label: "as Gallery", key: "4", Icon: GalleryGlyph },
];

/* ─── Menu metrics (measured on macOS 27's NSMenu) ────────────────────────── */

const MENU_RADIUS = 12;
const MENU_PAD_Y = 5;
const MENU_ROW = 24;
const SELECTION_INSET = 5;
const SELECTION_RADIUS = 7;
const CHECK_X = 13; // ink 13.5–22.5
const ICON_X = 28; // Tahoe's icon column (inferred): after the state column…
const TITLE_X = 52; // …and 8pt before the title
const SHORTCUT_RIGHT = 17.5; // ink ends 18pt from the edge
// Title column + widest title (as Columns, 70.43) + gap + ⌘1 (17.82) + margin.
const MENU_W = Math.ceil(TITLE_X + 70.43 + 26 + 17.82 + 18);
const MENU_H = MENU_PAD_Y * 2 + VIEWS.length * MENU_ROW;
/** A pull-down drops just under its toolbar button, shifted to stay on screen. */
const MENU_GAP = 6;
const MENU_EDGE = 6;
const VIEW_BTN_SCENE_LEFT = WIN.left + VIEW_BTN.left;
const MENU_LEFT = Math.min(VIEW_BTN_SCENE_LEFT, TAHOE_SIZE.width - MENU_EDGE - MENU_W);
const MENU_TOP = WIN.top + CAPSULE_TOP + CAPSULE_H + MENU_GAP;
/** The glass grows out of the button: origin at the button's center. */
const MENU_ORIGIN = `${VIEW_BTN_SCENE_LEFT + VIEW_BTN.width / 2 - MENU_LEFT}px ${-MENU_GAP - CAPSULE_H / 2}px`;

/* ─── Glass ───────────────────────────────────────────────────────────────── */

/**
 * Liquid Glass, approximated: a thin, bright, saturated blur of what's behind,
 * a specular rim that catches light along the top edge, a faint refraction
 * band inside the lower edge and a soft shadow. (With transparency reduced,
 * AppKit draws the same glass as #FBFBFB with a hairline — the base tint.)
 */
function glass(tint: string, blur: number): CSSProperties {
  return {
    backgroundColor: tint,
    backgroundImage:
      "linear-gradient(to bottom, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0) 34%), linear-gradient(to top, rgba(255, 255, 255, 0.28), rgba(255, 255, 255, 0) 22%)",
    backdropFilter: `blur(${blur}px) saturate(1.7) brightness(1.04)`,
    WebkitBackdropFilter: `blur(${blur}px) saturate(1.7) brightness(1.04)`,
    boxShadow: [
      "0 0 0 0.5px rgba(0, 0, 0, 0.09)",
      "inset 0 1px 0.5px rgba(255, 255, 255, 0.95)",
      "inset 0 0 0 1px rgba(255, 255, 255, 0.35)",
      "inset 0 -1px 1.5px rgba(0, 0, 0, 0.04)",
      "0 2px 6px rgba(0, 0, 0, 0.05)",
      "0 10px 24px rgba(0, 0, 0, 0.07)",
    ].join(", "),
  };
}

function Capsule({
  left,
  width,
  pressed,
  children,
  style,
}: {
  left: number;
  width: number;
  pressed?: boolean;
  children?: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      className="absolute"
      style={{
        left,
        top: CAPSULE_TOP,
        width,
        height: CAPSULE_H,
        borderRadius: CAPSULE_H / 2,
        // Over white content the glass reads as a faint gray pill.
        ...glass("rgba(242, 242, 244, 0.7)", 10),
        ...style,
      }}
    >
      {/* Held open, the glass darkens a touch. */}
      {pressed && <div className="absolute inset-0" style={{ borderRadius: CAPSULE_H / 2, background: "rgba(0, 0, 0, 0.07)" }} />}
      {children}
    </div>
  );
}

/* ─── Window chrome ───────────────────────────────────────────────────────── */

/** 14pt circles, 23pt apart (NSWindow standard buttons on this Mac). */
function TrafficLights() {
  const lights = [
    ["#FF5F57", "#FF8A84", "#E0443E"],
    ["#FEBC2E", "#FFD36E", "#DEA123"],
    ["#28C840", "#63DB74", "#1AAB29"],
  ];
  return (
    <>
      {lights.map(([base, light, rim], i) => (
        <span
          key={base}
          aria-hidden
          className="absolute rounded-full"
          style={{
            left: 19 + i * 23,
            top: BAR_CENTER - 7,
            width: 14,
            height: 14,
            background: `radial-gradient(circle at 50% 68%, ${light}, ${base} 72%)`,
            boxShadow: `inset 0 0 0 0.5px ${rim}`,
          }}
        />
      ))}
    </>
  );
}

const SIDEBAR_ITEMS: { label: string; icon: ReactNode }[] = [
  { label: "Recents", icon: <><circle cx="7" cy="7" r="5.6" /><path d="M7 3.8V7l2.2 1.4" /></> },
  { label: "Applications", icon: <><path d="M3 12 7 2l4 10" /><path d="M4.6 8.4h4.8" /></> },
  { label: "Desktop", icon: <><rect x="1.2" y="2" width="11.6" height="7.8" rx="1.4" /><path d="M5 12.4h4M7 9.8v2.6" /></> },
  { label: "Documents", icon: <><path d="M3.2 1.4h4.9l2.7 2.7v8.5H3.2Z" /><path d="M8 1.6v2.6h2.6M5 7.4h4M5 9.6h4" /></> },
  { label: "Downloads", icon: <><circle cx="7" cy="7" r="5.6" /><path d="M7 4v5.4M4.8 7.4 7 9.6l2.2-2.2" /></> },
  { label: "Pictures", icon: <><rect x="1.2" y="2.2" width="11.6" height="9.6" rx="1.8" /><path d="m2.4 10.4 3.2-3.2 2.4 2.4 1.6-1.6 2.2 2.2" /><circle cx="9.4" cy="5.2" r="1" /></> },
];

function Sidebar() {
  const rowsTop = 76;
  return (
    <div
      className="absolute"
      style={{
        left: SIDEBAR.left,
        top: SIDEBAR.top,
        width: SIDEBAR.width,
        height: SIDEBAR.height,
        borderRadius: SIDEBAR.radius,
        ...glass("rgba(240, 242, 246, 0.82)", 16),
      }}
    >
      <span
        className="absolute block"
        style={{ left: 12, top: rowsTop - 24, fontSize: 11, lineHeight: "13px", fontWeight: 600, color: SECONDARY }}
      >
        Favorites
      </span>
      {SIDEBAR_ITEMS.map((item, i) => {
        const selected = item.label === "Pictures";
        return (
          <div key={item.label} className="absolute" style={{ left: 6, right: 6, top: rowsTop + i * 28, height: 28 }}>
            {/* The window's focus is in the file list, so the sidebar selection is gray. */}
            {selected && <div className="absolute inset-0" style={{ borderRadius: 9, background: "rgba(0, 0, 0, 0.08)" }} />}
            <Glyph size={16} style={{ position: "absolute", left: 8, top: 6, color: ACCENT }}>
              {item.icon}
            </Glyph>
            <span
              className="absolute block"
              style={{ left: 32, top: (28 - LINE) / 2, fontSize: 13, lineHeight: `${LINE}px`, color: LABEL, whiteSpace: "pre" }}
            >
              {item.label}
            </span>
          </div>
        );
      })}
      <span
        className="absolute block"
        style={{ left: 12, top: rowsTop + 6 * 28 + 14, fontSize: 11, lineHeight: "13px", fontWeight: 600, color: SECONDARY }}
      >
        iCloud
      </span>
      <div className="absolute" style={{ left: 6, right: 6, top: rowsTop + 6 * 28 + 32, height: 28 }}>
        <Glyph size={16} style={{ position: "absolute", left: 8, top: 6, color: ACCENT }}>
          <path d="M4 11.2h6.4a2.6 2.6 0 0 0 .3-5.2A3.6 3.6 0 0 0 3.8 5.4 2.9 2.9 0 0 0 4 11.2Z" />
        </Glyph>
        <span
          className="absolute block"
          style={{ left: 32, top: (28 - LINE) / 2, fontSize: 13, lineHeight: `${LINE}px`, color: LABEL, whiteSpace: "pre" }}
        >
          iCloud Drive
        </span>
      </div>
    </div>
  );
}

/* ─── The file area, per view ─────────────────────────────────────────────── */

/** A view's own furniture: in when it's the active view, out otherwise. */
function Layer({ active, reduce, children }: { active: boolean; reduce: boolean; children: ReactNode }) {
  return (
    <div
      aria-hidden={!active}
      className="absolute inset-0"
      style={{
        opacity: active ? 1 : 0,
        filter: reduce || active ? undefined : "blur(3px)",
        pointerEvents: active ? undefined : "none",
        transition: reduce
          ? "opacity 120ms linear"
          : `opacity ${active ? 260 : 140}ms ${EASE} ${active ? 140 : 0}ms, filter ${active ? 260 : 140}ms ${EASE} ${active ? 140 : 0}ms`,
      }}
    >
      {children}
    </div>
  );
}

function Label({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span className="absolute block" style={{ fontSize: 13, lineHeight: `${LINE}px`, whiteSpace: "pre", color: LABEL, ...style }}>
      {children}
    </span>
  );
}

function IconsView({ selected, onSelect }: { selected: number; onSelect: (i: number) => void }) {
  return (
    <>
      {FILES.map((file, i) => {
        const { cx, top } = iconBox(i);
        const isSelected = i === selected;
        const labelW = 100;
        return (
          <div key={file.name}>
            {/* Selected: a gray rounded plate behind the image… */}
            {isSelected && (
              <div className="absolute" style={{ left: cx - 37, top: top + 7, width: 74, height: 50, borderRadius: 6, background: "rgba(0, 0, 0, 0.09)" }} />
            )}
            {/* …and the name in a blue capsule. */}
            <div
              className="absolute flex justify-center"
              style={{ left: cx - labelW / 2, top: top + 68, width: labelW }}
              data-sound="press"
              onPointerDown={(e) => {
                if (e.button === 0) onSelect(i);
              }}
            >
              <span
                className="block"
                style={{
                  fontSize: 12,
                  lineHeight: "15px",
                  padding: "0 5px",
                  borderRadius: 4,
                  whiteSpace: "pre",
                  color: isSelected ? "#fff" : LABEL,
                  background: isSelected ? CONTENT_SELECTION : undefined,
                }}
              >
                {file.name}
              </span>
            </div>
          </div>
        );
      })}
    </>
  );
}

const LIST_COLUMNS = { name: AREA.left + 32, date: AREA.left + 160, sizeRight: AREA.right - 12 };

function ListUnder({ selected }: { selected: number }) {
  return (
    <>
      {/* Column headers: the sorted column is bold, with its (ascending) chevron. */}
      <div className="absolute" style={{ left: AREA.left, width: AREA_W, top: AREA.top, height: 24, boxShadow: `inset 0 -1px 0 ${SEPARATOR}` }} />
      <Label style={{ left: LIST_COLUMNS.name - 24, top: AREA.top + 4, fontSize: 11, fontWeight: 600, color: SECONDARY }}>Name</Label>
      <Glyph size={9} style={{ position: "absolute", left: LIST_COLUMNS.date - 22, top: AREA.top + 7.5, color: SECONDARY }}>
        <path d="m3 9 4-4 4 4" strokeWidth={1.8} />
      </Glyph>
      <div className="absolute" style={{ left: LIST_COLUMNS.date - 8, top: AREA.top + 5, width: 1, height: 14, background: SEPARATOR }} />
      <Label style={{ left: LIST_COLUMNS.date, top: AREA.top + 4, fontSize: 11, color: SECONDARY }}>Date Modified</Label>
      <div className="absolute" style={{ left: LIST_COLUMNS.sizeRight - 56, top: AREA.top + 5, width: 1, height: 14, background: SEPARATOR }} />
      <Label style={{ right: WIN.width - LIST_COLUMNS.sizeRight, top: AREA.top + 4, fontSize: 11, color: SECONDARY, textAlign: "right" }}>Size</Label>
      {/* Alternating rows, and the selection. */}
      {FILES.map((file, i) => (
        <div
          key={file.name}
          className="absolute"
          style={{
            left: AREA.left + 4,
            width: AREA_W - 8,
            top: LIST_TOP + ROW * i,
            height: ROW,
            borderRadius: 6,
            background: i === selected ? CONTENT_SELECTION : i % 2 === 1 ? "rgba(0, 0, 0, 0.035)" : undefined,
          }}
        />
      ))}
    </>
  );
}

function ListOver({ selected, onSelect }: { selected: number; onSelect: (i: number) => void }) {
  return (
    <>
      {FILES.map((file, i) => {
        const on = i === selected;
        const top = LIST_TOP + ROW * i;
        return (
          <div
            key={file.name}
            className="absolute"
            style={{ left: AREA.left, width: AREA_W, top, height: ROW }}
            data-sound="press"
            onPointerDown={(e) => {
              if (e.button === 0) onSelect(i);
            }}
          >
            <Label style={{ left: LIST_COLUMNS.name - AREA.left, top: 4, color: on ? "#fff" : LABEL }}>{file.name}</Label>
            <Label style={{ left: LIST_COLUMNS.date - AREA.left, top: 4, color: on ? "#fff" : SECONDARY }}>{file.date}</Label>
            <Label style={{ right: AREA.right - LIST_COLUMNS.sizeRight, top: 4, color: on ? "#fff" : SECONDARY, textAlign: "right" }}>
              {file.size}
            </Label>
          </div>
        );
      })}
    </>
  );
}

function ColumnsUnder({ selected }: { selected: number }) {
  const file = FILES[selected];
  return (
    <>
      <div
        className="absolute"
        style={{ left: AREA.left + 4, width: COLUMN_1_RIGHT - AREA.left - 8, top: COLUMNS_TOP + ROW * selected, height: ROW, borderRadius: 6, background: CONTENT_SELECTION }}
      />
      <div className="absolute" style={{ left: COLUMN_1_RIGHT, top: AREA.top - 4, width: 1, bottom: 0, background: SEPARATOR }} />
      {/* The preview column: the picture, its name, its kind and size. */}
      <div
        className="absolute overflow-hidden"
        style={{
          left: COLUMN_PREVIEW.x,
          top: COLUMN_PREVIEW.y,
          width: COLUMN_PREVIEW.w,
          height: COLUMN_PREVIEW.h,
          borderRadius: COLUMN_PREVIEW.r,
          boxShadow: "0 0 0 0.5px rgba(0, 0, 0, 0.14), 0 2px 6px rgba(0, 0, 0, 0.12)",
        }}
      >
        <Wallpaper art={file.art} />
      </div>
      <div className="absolute text-center" style={{ left: COLUMN_1_RIGHT + 1, right: WIN.width - AREA.right, top: COLUMN_PREVIEW.y + COLUMN_PREVIEW.h + 14 }}>
        <span className="block" style={{ fontSize: 13, lineHeight: "16px", fontWeight: 600, color: LABEL }}>
          {file.name}
        </span>
        <span className="block" style={{ fontSize: 11, lineHeight: "14px", color: SECONDARY, marginTop: 2 }}>
          HEIF Image – {file.size}
        </span>
      </div>
    </>
  );
}

function ColumnsOver({ selected, onSelect }: { selected: number; onSelect: (i: number) => void }) {
  return (
    <>
      {FILES.map((file, i) => (
        <div
          key={file.name}
          className="absolute"
          style={{ left: AREA.left, width: COLUMN_1_RIGHT - AREA.left, top: COLUMNS_TOP + ROW * i, height: ROW }}
          data-sound="press"
          onPointerDown={(e) => {
            if (e.button === 0) onSelect(i);
          }}
        >
          <Label style={{ left: 32, top: 4, color: i === selected ? "#fff" : LABEL }}>{file.name}</Label>
        </div>
      ))}
    </>
  );
}

function GalleryUnder({ selected }: { selected: number }) {
  const file = FILES[selected];
  return (
    <>
      <div
        className="absolute overflow-hidden"
        style={{
          left: GALLERY_PREVIEW.x,
          top: GALLERY_PREVIEW.y,
          width: GALLERY_PREVIEW.w,
          height: GALLERY_PREVIEW.h,
          borderRadius: GALLERY_PREVIEW.r,
          boxShadow: "0 0 0 0.5px rgba(0, 0, 0, 0.14), 0 4px 14px rgba(0, 0, 0, 0.14)",
        }}
      >
        <Wallpaper art={file.art} />
      </div>
      <Label style={{ left: AREA.left, width: AREA_W, top: STRIP_TOP + STRIP_H + 8, fontSize: 11, lineHeight: "13px", color: SECONDARY, textAlign: "center" }}>
        {file.name}
      </Label>
    </>
  );
}

/* ─── The View menu ───────────────────────────────────────────────────────── */

type Tracking = ReturnType<typeof useMenuTracking<HTMLDivElement>>;

/** Check mark: 9×9 of ink, like the menu's own. */
function Check() {
  return (
    <svg aria-hidden width={10} height={10} viewBox="0 0 10 10" fill="none" className="absolute" style={{ left: CHECK_X, top: 7.5 }}>
      <path d="M1.3 5.3 3.9 8.1 8.7 1.7" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ViewMenu({
  current,
  reduce,
  isLit,
  menuProps,
  itemProps,
}: {
  current: number;
  reduce: boolean;
  isLit: Tracking["isLit"];
  menuProps: Tracking["menuProps"];
  itemProps: Tracking["itemProps"];
}) {
  const isPresent = useIsPresent();
  // The glass bends in from the button: scale up from its center while the
  // contents come into focus. Transforms only on the outer layer, opacity on
  // the glass itself, blur on the contents — so the backdrop blur never
  // loses sight of what's behind it.
  const outer: Variants = {
    closed: reduce ? { scale: 1 } : { scale: 0.86, transition: { duration: 0.16, ease: "easeIn" } },
    open: { scale: 1, transition: { duration: 0.24, ease: EASE_OUT } },
  };
  const surface: Variants = {
    closed: { opacity: 0, transition: { duration: reduce ? 0.12 : 0.16 } },
    open: { opacity: 1, transition: { duration: reduce ? 0.12 : 0.2 } },
  };
  const contents: Variants = {
    closed: reduce ? { opacity: 0, transition: { duration: 0.12 } } : { opacity: 0, filter: "blur(6px)", transition: { duration: 0.14 } },
    open: reduce ? { opacity: 1, transition: { duration: 0.12 } } : { opacity: 1, filter: "blur(0px)", transition: { duration: 0.24, ease: EASE_OUT } },
  };
  return (
    <motion.div
      {...(isPresent ? menuProps("view") : {})}
      variants={outer}
      initial="closed"
      animate="open"
      exit="closed"
      // Write a composite `transform` so transform-origin (the button) holds.
      transformTemplate={(_, generated) => generated}
      onMouseDown={(e) => e.preventDefault()}
      className="absolute z-30 touch-none"
      style={{
        left: MENU_LEFT,
        top: MENU_TOP,
        width: MENU_W,
        height: MENU_H,
        transformOrigin: MENU_ORIGIN,
        pointerEvents: isPresent ? undefined : "none",
      }}
    >
      <motion.div
        variants={surface}
        className="absolute inset-0"
        style={{
          borderRadius: MENU_RADIUS,
          ...glass("rgba(250, 250, 251, 0.74)", 18),
          boxShadow: [
            "0 0 0 0.5px rgba(0, 0, 0, 0.1)",
            "inset 0 1px 0.5px rgba(255, 255, 255, 0.95)",
            "inset 0 0 0 1px rgba(255, 255, 255, 0.4)",
            "inset 0 -1px 1.5px rgba(0, 0, 0, 0.035)",
            "0 3px 8px rgba(0, 0, 0, 0.08)",
            "0 14px 34px rgba(0, 0, 0, 0.16)",
          ].join(", "),
        }}
      />
      <motion.div variants={contents} className="relative" style={{ paddingTop: MENU_PAD_Y }}>
        {VIEWS.map((view, i) => {
          const lit = isLit("view", i);
          return (
            <div
              key={view.id}
              {...itemProps(i)}
              aria-selected={i === current}
              className="relative"
              style={{ height: MENU_ROW, color: lit ? "#fff" : LABEL }}
            >
              {lit && (
                <div
                  className="absolute"
                  style={{ left: SELECTION_INSET, right: SELECTION_INSET, top: 0, bottom: 0, borderRadius: SELECTION_RADIUS, background: MENU_SELECTION }}
                />
              )}
              {i === current && <Check />}
              <Glyph style={{ position: "absolute", left: ICON_X + 1, top: (MENU_ROW - 14) / 2 }}>
                <view.Icon />
              </Glyph>
              <span
                className="absolute block"
                style={{ left: TITLE_X, top: (MENU_ROW - LINE) / 2, fontSize: 13, lineHeight: `${LINE}px`, whiteSpace: "pre" }}
              >
                {view.label}
              </span>
              <span
                className="absolute block"
                style={{
                  right: SHORTCUT_RIGHT,
                  top: (MENU_ROW - LINE) / 2,
                  fontSize: 13,
                  lineHeight: `${LINE}px`,
                  whiteSpace: "pre",
                  color: lit ? "#fff" : SHORTCUT,
                }}
              >
                ⌘{view.key}
              </span>
            </div>
          );
        })}
      </motion.div>
    </motion.div>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

export function TahoeScene() {
  const reduce = useReducedMotion() ?? false;
  const [view, setView] = useState<ViewId>("icons");
  const [selected, setSelected] = useState(FILES.findIndex((f) => f.name === "Tahoe.heic"));
  const viewIndex = VIEWS.findIndex((v) => v.id === view);

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps, openMenu } = useMenuTracking<HTMLDivElement>({
    sticky: true,
    keyboard: true,
    // The chosen row still blinks once before the glass lets go.
    blinks: 1,
    blinkInterval: 60,
    itemCount: () => VIEWS.length,
    typeahead: () => VIEWS.map((v) => v.label),
    // A pull-down opens with nothing highlighted until the pointer arrives.
    initialHighlight: () => null,
    onChoose: (_, index) => setView(VIEWS[index].id),
  });

  const open = state.menu === "view";
  const trigger = triggerProps("view");
  const [ring, setRing] = useState(false);
  const CurrentIcon = VIEWS[viewIndex].Icon;

  const onTriggerKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (open) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
      return;
    }
    if (e.key === " " || e.key === "Enter" || e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openMenu("view", viewIndex);
    }
  };

  const tileTransition = (i: number) =>
    reduce
      ? "none"
      : ["left", "top", "width", "height", "border-radius"].map((p) => `${p} 520ms ${EASE} ${i * 22}ms`).join(", ");

  return (
    <div
      ref={rootRef}
      className="relative select-none"
      style={{ width: TAHOE_SIZE.width, height: TAHOE_SIZE.height, fontFamily: SF, cursor: "default" }}
    >
      <div
        className="absolute overflow-hidden bg-white"
        style={{
          ...WIN,
          borderRadius: WIN_RADIUS,
          boxShadow: "0 0 0 0.5px rgba(0, 0, 0, 0.16), inset 0 0 0 1px rgba(255, 255, 255, 0.6), 0 4px 12px rgba(0, 0, 0, 0.07), 0 16px 40px rgba(0, 0, 0, 0.18)",
        }}
      >
        {/* File area: each view's furniture under the images, its text above. */}
        <Layer active={view === "list"} reduce={reduce}>
          <ListUnder selected={selected} />
        </Layer>
        <Layer active={view === "columns"} reduce={reduce}>
          <ColumnsUnder selected={selected} />
        </Layer>
        <Layer active={view === "gallery"} reduce={reduce}>
          <GalleryUnder selected={selected} />
        </Layer>
        <Layer active={view === "icons"} reduce={reduce}>
          <IconsView selected={selected} onSelect={setSelected} />
        </Layer>

        {/* One image per file, gliding between its places in the four views. */}
        {FILES.map((file, i) => {
          const rect = tileRect(view, i);
          const galleryPick = view === "gallery" && i === selected;
          return (
            <div
              key={file.name}
              className="absolute overflow-hidden"
              style={{
                left: rect.x,
                top: rect.y,
                width: rect.w,
                height: rect.h,
                borderRadius: rect.r,
                boxShadow: galleryPick
                  ? `0 0 0 2px #fff, 0 0 0 4px ${CONTENT_SELECTION}`
                  : "0 0 0 0.5px rgba(0, 0, 0, 0.14), 0 1px 2px rgba(0, 0, 0, 0.1)",
                transition: tileTransition(i),
              }}
              data-sound="press"
              onPointerDown={(e) => {
                if (e.button === 0) setSelected(i);
              }}
            >
              <Wallpaper art={file.art} />
            </div>
          );
        })}

        <Layer active={view === "list"} reduce={reduce}>
          <ListOver selected={selected} onSelect={setSelected} />
        </Layer>
        <Layer active={view === "columns"} reduce={reduce}>
          <ColumnsOver selected={selected} onSelect={setSelected} />
        </Layer>

        <Sidebar />
        <TrafficLights />

        {/* Toolbar: glass capsules floating over the content. */}
        <Capsule left={NAV.left} width={NAV.width}>
          <Glyph size={16} style={{ position: "absolute", left: 11, top: 10, color: LABEL }}>
            <path d="M8.6 2.6 4.2 7l4.4 4.4" strokeWidth={1.6} />
          </Glyph>
          <Glyph size={16} style={{ position: "absolute", right: 11, top: 10, color: "rgba(0, 0, 0, 0.25)" }}>
            <path d="M5.4 2.6 9.8 7l-4.4 4.4" strokeWidth={1.6} />
          </Glyph>
        </Capsule>
        <span
          className="absolute block"
          style={{ left: NAV.left + NAV.width + 12, top: BAR_CENTER + 5.3 - 14.67, fontSize: 15, lineHeight: "18px", fontWeight: 700, color: LABEL, whiteSpace: "pre" }}
        >
          Pictures
        </span>

        <div
          {...trigger}
          role="button"
          tabIndex={0}
          aria-label="View"
          aria-expanded={open}
          className="absolute touch-none rounded-full outline-none"
          style={{ left: VIEW_BTN.left, top: CAPSULE_TOP, width: VIEW_BTN.width, height: CAPSULE_H, boxShadow: ring ? `0 0 0 3px ${FOCUS_RING}` : undefined }}
          onFocus={(e) => setRing(e.currentTarget.matches(":focus-visible"))}
          onBlur={() => setRing(false)}
          onKeyDown={onTriggerKey}
        >
          <Capsule left={0} width={VIEW_BTN.width} pressed={open} style={{ top: 0 }}>
            <Glyph size={17} style={{ position: "absolute", left: 12, top: (CAPSULE_H - 17) / 2, color: LABEL }}>
              <CurrentIcon />
            </Glyph>
            <Glyph size={10} style={{ position: "absolute", left: 35, top: (CAPSULE_H - 10) / 2 + 0.5, color: SECONDARY }}>
              <path d="m3 5 4 4 4-4" strokeWidth={2} />
            </Glyph>
          </Capsule>
        </div>

        <Capsule left={SEARCH.left} width={SEARCH.width}>
          <Glyph size={16} style={{ position: "absolute", left: 10, top: 10, color: LABEL }}>
            <circle cx="6" cy="6" r="4.3" strokeWidth={1.5} />
            <path d="m9.2 9.2 3.3 3.3" strokeWidth={1.7} />
          </Glyph>
        </Capsule>
      </div>

      <AnimatePresence>
        {open && (
          <ViewMenu
            key="view"
            current={viewIndex}
            reduce={reduce}
            isLit={isLit}
            menuProps={menuProps}
            itemProps={itemProps}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
