import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useMenuTracking } from "../use-menu-tracking";

/*
 * macOS Big Sur (11.0, November 2020) — System Preferences › General.
 *
 * Big Sur redrew the pop-up button as a white 20pt rounded rectangle whose
 * arrows moved into a small accent-colored square, and its menus gained
 * rounded corners, roomier rows and a rounded selection inset from the edges.
 * The menu still opens over the button with the current item's title laid
 * exactly on the button's title; it appears instantly, and choosing lets it
 * go with a quick fade.
 *
 * The Highlight color menu carries the system's own swatches. Pick one and
 * every text selection on the Mac takes it on — here, the words typed into
 * the toolbar's search field (clicking a pop-up never moves the keyboard
 * focus on a Mac, so that selection stays live).
 *
 * Numbers come from AppKit on this Mac (its compatibility mode still draws
 * the Big Sur control design): the bezel, its shadow and the arrow square
 * were read pixel by pixel from an offscreen NSPopUpButton; the swatch colors
 * are NSColor's `_userHighlightColors` list; swatches are 24×12 like the
 * system's NSMulticolorHighlight image; the focus ring is
 * keyboardFocusIndicatorColor. Menu metrics follow the research notes.
 */

const SF = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif';

const LABEL = "rgba(0, 0, 0, 0.85)"; // labelColor
const SECONDARY = "rgba(0, 0, 0, 0.5)"; // secondaryLabelColor
const TERTIARY = "rgba(0, 0, 0, 0.26)"; // tertiaryLabelColor
const SEPARATOR = "rgba(0, 0, 0, 0.1)"; // separatorColor (measured)
const WINDOW_BG = "#ECECEC"; // windowBackgroundColor
const FOCUS_RING = "rgba(0, 103, 244, 0.5)"; // keyboardFocusIndicatorColor #0067F4 @ 0.498
/** Accent fill of the arrow square, top to bottom (measured). */
const ACCENT_FILL = "linear-gradient(#4E92F7, #3579F6)";
/** Checkbox / radio accent fill (measured). */
const ACCENT_FILL_BOX = "linear-gradient(#4A8FF7, #3478F6)";
/** The menu's selection, as AppKit draws its selection material (measured). */
const MENU_SELECTION = "#3478F6";
/** Bezel hairline + soft 1.5pt shadow, darker at the bottom (measured). */
const BEZEL_SHADOW = "0 0 0 0.5px rgba(0, 0, 0, 0.08), 0 0.5px 1.5px rgba(0, 0, 0, 0.22)";

/** 13px SF in a 16px line box puts the baseline 12.9px down (CoreText metrics). */
const LINE = 16;

/*
 * The Highlight color menu is 241pt tall and opens around the current row,
 * so the scene leaves room above and below the window: every choice from
 * Accent Color to Yellow reopens exactly on the button; the last few shift
 * to stay on "screen", as menus always did at the edge of a real one.
 */
export const BIG_SUR_SIZE = { width: 500, height: 400 };

/* ─── The two pop-ups' menus ──────────────────────────────────────────────── */

type Row = { label: string; swatch?: string } | "-";

/** NSMulticolorHighlight: lavender → pink → yellow (sampled from the asset). */
const MULTICOLOR_SWATCH = "linear-gradient(90deg, #A099DE, #FF9A99 50%, #FFF899)";
/** "Other…" opens the Colors panel; here it lands on one custom color. */
const CUSTOM_HIGHLIGHT = "#C4EEDF";
const OTHER = 10;

/**
 * Highlight color (Big Sur order). `color` is what selected text turns: the
 * named colors are NSColor `_userHighlightColors`; "Accent Color" follows the
 * app's accent — blue here, whose selectedTextBackgroundColor is #B3D7FF.
 */
const HIGHLIGHTS: { label: string; swatch: string; color: string }[] = [
  { label: "Accent Color", swatch: MULTICOLOR_SWATCH, color: "#B3D7FF" },
  { label: "Blue", swatch: "#B2D7FF", color: "#B2D7FF" },
  { label: "Purple", swatch: "#F7D4FF", color: "#F7D4FF" },
  { label: "Pink", swatch: "#FFBFD2", color: "#FFBFD2" },
  { label: "Red", swatch: "#FFBBB8", color: "#FFBBB8" },
  { label: "Orange", swatch: "#FFDFB3", color: "#FFDFB3" },
  { label: "Yellow", swatch: "#FFEFB0", color: "#FFEFB0" },
  { label: "Green", swatch: "#C0F6AD", color: "#C0F6AD" },
  { label: "Graphite", swatch: "#D8D8DC", color: "#D8D8DC" },
];

function highlightRows(hasCustom: boolean): Row[] {
  return [...HIGHLIGHTS, "-", { label: "Other…", swatch: hasCustom ? CUSTOM_HIGHLIGHT : undefined }];
}

const SIDEBAR_ROWS: Row[] = [{ label: "Small" }, { label: "Medium" }, { label: "Large" }];

type MenuId = "highlight" | "sidebar";

/** Widest title in each menu, SF 13 advance widths measured with AppKit. */
const WIDEST_TITLE: Record<MenuId, number> = { highlight: 78.31 /* Accent Color */, sidebar: 48.43 /* Medium */ };

/* ─── Menu metrics ────────────────────────────────────────────────────────── */

const ROW_H = 22; // Big Sur's roomier rows
const SEP_H = 11;
const PAD_Y = 5;
const MENU_RADIUS = 6;
const SELECTION_INSET = 5;
const SELECTION_RADIUS = 4;
/** Title (or image) column; the checkmark lives in the state column before it. */
const ITEM_X = 22;
const SWATCH_W = 24;
const SWATCH_H = 12;
const IMAGE_GAP = 4;
const RIGHT_PAD = 20;
/** Baseline of a row's title: centered 16px line box in a 22px row. */
const ROW_BASELINE = (ROW_H - LINE) / 2 + 12.9;

/* ─── Pop-up button metrics (measured) ────────────────────────────────────── */

const BTN_H = 20;
const BTN_RADIUS = 5;
const BTN_IMAGE_X = 8;
const BTN_TITLE_X = 8;
const BTN_TITLE_X_WITH_IMAGE = BTN_IMAGE_X + SWATCH_W + IMAGE_GAP; // 36
/** Title baseline 14.5pt below the bezel's top edge. */
const BTN_BASELINE = 14.5;

/* ─── Window layout (window coordinates) ──────────────────────────────────── */

const WIN = { left: 20, top: 36, width: 460, height: 312 };
const TOOLBAR_H = 52; // unified toolbar
const LABEL_RIGHT = 168; // labels are right-aligned to this x…
const CONTROL_X = 176; // …and controls start 8pt later
const ACCENT_Y = 74;
const HIGHLIGHT_Y = 122;
const SIDEBAR_Y = 152;
const CHECKBOX_Y = 184;
const RULE_Y = 215;
const SCROLL_Y = 232;
const RADIO_PITCH = 22;

const BUTTONS: Record<MenuId, { left: number; top: number; width: number; image: boolean }> = {
  highlight: { left: WIN.left + CONTROL_X, top: WIN.top + HIGHLIGHT_Y, width: 156, image: true },
  sidebar: { left: WIN.left + CONTROL_X, top: WIN.top + SIDEBAR_Y, width: 96, image: false },
};

const MENU_EDGE = 4; // menus stay this far inside the "screen"

function rowHeight(row: Row) {
  return row === "-" ? SEP_H : ROW_H;
}

/**
 * Where the menu opens: the current row's title sits exactly on the button's
 * title (so the row pokes 1.5pt above the 20pt bezel), shifted to stay on
 * screen near the edges, as the Menu Manager always did.
 */
function menuFrame(id: MenuId, rows: Row[], current: number) {
  const btn = BUTTONS[id];
  const height = PAD_Y * 2 + rows.reduce((sum, row) => sum + rowHeight(row), 0);
  const rowTop = btn.top + BTN_BASELINE - ROW_BASELINE;
  const above = PAD_Y + rows.slice(0, current).reduce((sum, row) => sum + rowHeight(row), 0);
  const top = Math.min(
    Math.max(rowTop - above, MENU_EDGE),
    BIG_SUR_SIZE.height - MENU_EDGE - height,
  );
  // Every Highlight color row reserves the swatch column, even "Other…".
  const hasImages = id === "highlight";
  const titleX = hasImages ? ITEM_X + SWATCH_W + IMAGE_GAP : ITEM_X;
  // The item's first column lands on the button's first column, so the
  // checkmark hangs 14pt left of the bezel; the menu covers the whole button
  // (and its focus ring) with a few points to spare on the right.
  const left = btn.left + BTN_IMAGE_X - ITEM_X;
  const width = Math.max(btn.left + btn.width + 4 - left, Math.ceil(titleX + WIDEST_TITLE[id] + RIGHT_PAD));
  return { left, top, width, height, titleX };
}

/* ─── Glyphs ──────────────────────────────────────────────────────────────── */

/** chevron.up.chevron.down, white, 1.5pt strokes (traced from AppKit). */
function UpDownChevrons() {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" fill="none" aria-hidden style={{ display: "block" }}>
      <path
        d="M5.25 6 8 3.55 10.75 6M5.25 10 8 12.45 10.75 10"
        stroke="#fff"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The menu's state checkmark (9×9 of ink). */
function Checkmark({ style }: { style?: CSSProperties }) {
  return (
    <svg width={10} height={10} viewBox="0 0 10 10" fill="none" aria-hidden style={style}>
      <path
        d="M1.3 5.3 3.9 8.1 8.7 1.7"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Text({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      className="absolute block"
      style={{ fontSize: 13, lineHeight: `${LINE}px`, whiteSpace: "pre", color: LABEL, ...style }}
    >
      {children}
    </span>
  );
}

function Swatch({ fill, style }: { fill: string; style?: CSSProperties }) {
  return (
    <span
      aria-hidden
      className="absolute block"
      style={{
        width: SWATCH_W,
        height: SWATCH_H,
        background: fill,
        boxShadow: "inset 0 0 0 0.5px rgba(0, 0, 0, 0.1)",
        ...style,
      }}
    />
  );
}

/* ─── Window chrome ───────────────────────────────────────────────────────── */

/** 12pt circles, 20pt apart, each with a slightly darker rim. */
function TrafficLights() {
  const lights = [
    ["#FF5F57", "#E0443E"],
    ["#FEBC2E", "#DEA123"],
    ["#28C840", "#1AAB29"],
  ];
  return (
    <>
      {lights.map(([fill, rim], i) => (
        <span
          key={fill}
          aria-hidden
          className="absolute rounded-full"
          style={{ left: 20 + i * 20, top: 20, width: 12, height: 12, background: fill, boxShadow: `inset 0 0 0 0.5px ${rim}` }}
        />
      ))}
    </>
  );
}

function Chevron({ left, flip, dim }: { left: number; flip?: boolean; dim?: boolean }) {
  return (
    <svg
      aria-hidden
      width={10}
      height={16}
      viewBox="0 0 10 16"
      fill="none"
      className="absolute"
      style={{ left, top: 18, transform: flip ? "scaleX(-1)" : undefined }}
    >
      <path
        d="M7 2.5 2 8l5 5.5"
        stroke={dim ? TERTIARY : SECONDARY}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MagnifyingGlass() {
  return (
    <svg aria-hidden width={13} height={13} viewBox="0 0 13 13" fill="none" className="absolute" style={{ left: 6, top: 4.5 }}>
      <circle cx={5.4} cy={5.4} r={4.1} stroke={SECONDARY} strokeWidth={1.4} />
      <path d="m8.4 8.4 3.3 3.3" stroke={SECONDARY} strokeWidth={1.6} strokeLinecap="round" />
    </svg>
  );
}

/** xmark.circle.fill — the search field's clear button. */
function ClearButton() {
  return (
    <svg aria-hidden width={14} height={14} viewBox="0 0 14 14" className="absolute" style={{ right: 5, top: 4 }}>
      <circle cx={7} cy={7} r={7} fill="rgba(0, 0, 0, 0.25)" />
      <path d="m4.6 4.6 4.8 4.8m0-4.8-4.8 4.8" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" />
    </svg>
  );
}

const SEARCH_TEXT = "highlight color";

/**
 * The toolbar's search field, focused, its text selected. Selected text is
 * drawn in the highlight color — this is where the choice shows up.
 */
function SearchField({ selection }: { selection: string }) {
  return (
    <div
      className="absolute"
      style={{
        left: WIN.width - 12 - 168,
        top: 15,
        width: 168,
        height: 22,
        borderRadius: 6,
        background: "#fff",
        boxShadow: `0 0 0 3px ${FOCUS_RING}, ${BEZEL_SHADOW}`,
      }}
    >
      <MagnifyingGlass />
      {/* All of it selected: the highlight color fills behind the glyphs. */}
      <Text style={{ left: 24, top: 3 }}>
        <span style={{ background: selection }}>{SEARCH_TEXT}</span>
      </Text>
      <ClearButton />
    </div>
  );
}

function Toolbar({ selection }: { selection: string }) {
  return (
    <div className="absolute inset-x-0 top-0" style={{ height: TOOLBAR_H, boxShadow: `inset 0 -1px 0 ${SEPARATOR}` }}>
      <TrafficLights />
      <Chevron left={87} />
      <Chevron left={111} flip dim />
      <SearchField selection={selection} />
    </div>
  );
}

/* ─── Pane controls ───────────────────────────────────────────────────────── */

/** Right-aligned row label whose baseline sits `baseline` px below `top`. */
function RowLabel({ children, top, baseline }: { children: string; top: number; baseline: number }) {
  return (
    <Text style={{ right: WIN.width - LABEL_RIGHT, top: top + baseline - 12.9, textAlign: "right" }}>
      {children}
    </Text>
  );
}

/**
 * Accent color: Multicolor (Big Sur's new default) and the eight accents, as
 * 16pt circles (the NSMulticolorAccent asset is 16×16). The conic stops are
 * sampled from that asset.
 */
const ACCENTS: { name: string; fill: string }[] = [
  {
    name: "Multicolor",
    fill: "conic-gradient(#9D37DA, #C934BD, #FD3692, #FD1A40, #FD6E09, #FBB104, #A2B812, #47B97C, #01B7D8, #1D8EDF, #425DE8, #684BE2, #9D37DA)",
  },
  { name: "Blue", fill: "#007AFF" },
  { name: "Purple", fill: "#953D96" },
  { name: "Pink", fill: "#F74F9E" },
  { name: "Red", fill: "#E0383E" },
  { name: "Orange", fill: "#F7821B" },
  { name: "Yellow", fill: "#FFC726" },
  { name: "Green", fill: "#62BA46" },
  { name: "Graphite", fill: "#989898" },
];
const ACCENT_PITCH = 23;

function AccentRow() {
  return (
    <>
      <RowLabel top={ACCENT_Y} baseline={8 + 4.9}>
        Accent color:
      </RowLabel>
      {ACCENTS.map((accent, i) => (
        <span
          key={accent.name}
          aria-hidden
          className="absolute grid place-items-center rounded-full"
          style={{
            left: CONTROL_X + i * ACCENT_PITCH,
            top: ACCENT_Y,
            width: 16,
            height: 16,
            background: accent.fill,
            boxShadow: "inset 0 0 0 0.5px rgba(0, 0, 0, 0.15)",
          }}
        >
          {i === 0 && <span className="block rounded-full bg-white" style={{ width: 6, height: 6 }} />}
        </span>
      ))}
      {/* The selected accent's name, centered under its circle. */}
      <span
        className="absolute block text-center"
        style={{ left: CONTROL_X + 8 - 40, top: ACCENT_Y + 19, width: 80, fontSize: 11, lineHeight: "13px", color: SECONDARY }}
      >
        Multicolor
      </span>
    </>
  );
}

function Checkbox({ checked, onToggle, top, label }: { checked: boolean; onToggle: () => void; top: number; label: string }) {
  return (
    <div
      role="checkbox"
      aria-checked={checked}
      tabIndex={-1}
      className="absolute"
      style={{ left: CONTROL_X, top, height: 14, width: 20 + 207 }}
      onPointerDown={(e) => {
        if (e.button === 0) onToggle();
      }}
    >
      <span
        aria-hidden
        className="absolute block"
        style={{
          left: 0,
          top: 0,
          width: 14,
          height: 14,
          borderRadius: 3.5,
          background: checked ? ACCENT_FILL_BOX : "#fff",
          boxShadow: checked ? "0 0.5px 1.5px rgba(61, 131, 247, 0.3)" : BEZEL_SHADOW,
        }}
      >
        {checked && (
          <svg width={14} height={14} viewBox="0 0 14 14" fill="none" className="absolute inset-0">
            <path d="m3.5 7.3 2.4 2.4 4.6-5.4" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <Text style={{ left: 20, top: 11.4 - 12.9 }}>{label}</Text>
    </div>
  );
}

const SCROLL_BAR_OPTIONS = ["Automatically based on mouse or trackpad", "When scrolling", "Always"];

function Radio({ selected, top, label, onSelect }: { selected: boolean; top: number; label: string; onSelect: () => void }) {
  return (
    <div
      role="radio"
      aria-checked={selected}
      tabIndex={-1}
      className="absolute"
      style={{ left: CONTROL_X, top, height: 14, width: 20 + 260 }}
      onPointerDown={(e) => {
        if (e.button === 0) onSelect();
      }}
    >
      <span
        aria-hidden
        className="absolute grid place-items-center rounded-full"
        style={{
          left: 0,
          top: 0,
          width: 14,
          height: 14,
          background: selected ? ACCENT_FILL_BOX : "#fff",
          boxShadow: selected ? "0 0.5px 1.5px rgba(61, 131, 247, 0.3)" : BEZEL_SHADOW,
        }}
      >
        {selected && <span className="block rounded-full bg-white" style={{ width: 6, height: 6 }} />}
      </span>
      <Text style={{ left: 20, top: 11.4 - 12.9 }}>{label}</Text>
    </div>
  );
}

/* ─── Pop-up button ───────────────────────────────────────────────────────── */

type Tracking = ReturnType<typeof useMenuTracking<HTMLDivElement>>;

function PopUpButton({
  id,
  label,
  title,
  swatch,
  open,
  inert,
  trigger,
  onKeyDown,
}: {
  id: MenuId;
  label: string;
  title: string;
  swatch?: string;
  open: boolean;
  /** Another pop-up's menu is up: this button can't be slid onto. */
  inert: boolean;
  trigger: ReturnType<Tracking["triggerProps"]>;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
}) {
  const btn = BUTTONS[id];
  // A Mac pop-up only shows a focus ring when reached from the keyboard.
  const [ring, setRing] = useState(false);
  return (
    <div
      {...trigger}
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-expanded={open}
      className="absolute touch-none outline-none"
      style={{
        left: btn.left,
        top: btn.top,
        width: btn.width,
        height: BTN_H,
        borderRadius: BTN_RADIUS,
        background: "#fff",
        boxShadow: ring ? `0 0 0 3px ${FOCUS_RING}, ${BEZEL_SHADOW}` : BEZEL_SHADOW,
        pointerEvents: inert ? "none" : undefined,
      }}
      onFocus={(e) => setRing(e.currentTarget.matches(":focus-visible"))}
      onBlur={() => setRing(false)}
      onKeyDown={onKeyDown}
    >
      {swatch && <Swatch fill={swatch} style={{ left: BTN_IMAGE_X, top: (BTN_H - SWATCH_H) / 2 }} />}
      <Text style={{ left: btn.image ? BTN_TITLE_X_WITH_IMAGE : BTN_TITLE_X, top: BTN_BASELINE - 12.9 }}>{title}</Text>
      {/* The accent square: 16pt, inset 2pt, 4pt corners, a soft blue halo. */}
      <span
        aria-hidden
        className="absolute block"
        style={{
          right: 2,
          top: 2,
          width: 16,
          height: 16,
          borderRadius: 4,
          background: ACCENT_FILL,
          boxShadow: "0 0.5px 1.5px rgba(61, 131, 247, 0.3)",
        }}
      >
        <UpDownChevrons />
      </span>
    </div>
  );
}

/* ─── Menu ────────────────────────────────────────────────────────────────── */

/** Opening is instant; closing is only this quick fade. */
const FADE_S = 0.12;

function PopUpMenu({
  id,
  rows,
  current,
  isLit,
  menuProps,
  itemProps,
}: {
  id: MenuId;
  rows: Row[];
  current: number;
  isLit: Tracking["isLit"];
  menuProps: Tracking["menuProps"];
  itemProps: Tracking["itemProps"];
}) {
  // While fading out the menu is only a picture: no hits, no hover.
  const isPresent = useIsPresent();
  const frame = menuFrame(id, rows, current);
  return (
    <motion.div
      {...(isPresent ? menuProps(id) : {})}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: FADE_S, ease: "easeOut" } }}
      onMouseDown={(e) => e.preventDefault()}
      className="absolute z-30 touch-none"
      style={{
        left: frame.left,
        top: frame.top,
        width: frame.width,
        height: frame.height,
        paddingTop: PAD_Y,
        borderRadius: MENU_RADIUS,
        // The light .menu material: ≈#F1F1F1 over light content, blurred.
        background: "rgba(242, 242, 242, 0.8)",
        backdropFilter: "blur(20px) saturate(1.8)",
        WebkitBackdropFilter: "blur(20px) saturate(1.8)",
        boxShadow:
          "0 0 0 0.5px rgba(0, 0, 0, 0.14), inset 0 0.5px 0 rgba(255, 255, 255, 0.6), 0 10px 30px rgba(0, 0, 0, 0.2), 0 2px 8px rgba(0, 0, 0, 0.08)",
        pointerEvents: isPresent ? undefined : "none",
      }}
    >
      {rows.map((row, i) => {
        if (row === "-") {
          return (
            <div key={i} {...itemProps(i, true)} className="relative" style={{ height: SEP_H }}>
              <div className="absolute" style={{ left: 10, right: 10, top: 5, height: 1, background: SEPARATOR }} />
            </div>
          );
        }
        const lit = isLit(id, i);
        return (
          <div
            key={row.label}
            {...itemProps(i)}
            aria-selected={i === current}
            className="relative"
            style={{ height: ROW_H, color: lit ? "#fff" : LABEL }}
          >
            {lit && (
              <div
                className="absolute"
                style={{ left: SELECTION_INSET, right: SELECTION_INSET, top: 0, bottom: 0, borderRadius: SELECTION_RADIUS, background: MENU_SELECTION }}
              />
            )}
            {i === current && <Checkmark style={{ position: "absolute", left: 8, top: 6 }} />}
            {row.swatch && <Swatch fill={row.swatch} style={{ left: ITEM_X, top: (ROW_H - SWATCH_H) / 2 }} />}
            <Text style={{ left: frame.titleX, top: (ROW_H - LINE) / 2, color: "inherit" }}>{row.label}</Text>
          </div>
        );
      })}
    </motion.div>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

export function BigSurScene() {
  const [highlight, setHighlight] = useState(0);
  const [hasCustom, setHasCustom] = useState(false);
  const [sidebarSize, setSidebarSize] = useState(1);
  const [tinting, setTinting] = useState(true);
  const [scrollBars, setScrollBars] = useState(0);

  const rowsFor = (menu: string) => (menu === "highlight" ? highlightRows(hasCustom) : SIDEBAR_ROWS);
  const currentFor = (menu: string) => (menu === "highlight" ? highlight : sidebarSize);

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps, openMenu } = useMenuTracking<HTMLDivElement>({
    sticky: true,
    keyboard: true,
    // Choosing closes straight away; the menu's exit fade (below) is the only
    // motion.
    itemCount: (menu) => rowsFor(menu).length,
    isEnabled: (menu, index) => rowsFor(menu)[index] !== "-",
    typeahead: (menu) => rowsFor(menu).map((row) => (row === "-" ? "" : row.label)),
    initialHighlight: (menu) => currentFor(menu),
    onChoose: (menu, index) => {
      if (menu === "sidebar") {
        setSidebarSize(index);
        return;
      }
      if (index === OTHER) setHasCustom(true);
      setHighlight(index);
    },
  });

  const selection = highlight === OTHER ? CUSTOM_HIGHLIGHT : HIGHLIGHTS[highlight].color;
  const highlightRow = highlightRows(hasCustom)[highlight];
  const highlightTitle = highlightRow === "-" ? "" : highlightRow.label;
  const highlightSwatch = highlightRow === "-" ? undefined : highlightRow.swatch;

  // Space or an arrow key opens a focused pop-up; while a menu is open the
  // engine owns the keys, and ←/→ must not leak out to the timeline.
  const onTriggerKey = (id: MenuId) => (e: KeyboardEvent<HTMLDivElement>) => {
    if (state.menu) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
      return;
    }
    if (e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openMenu(id);
    }
  };

  const openId = state.menu as MenuId | null;

  return (
    <div
      ref={rootRef}
      className="relative select-none"
      style={{ width: BIG_SUR_SIZE.width, height: BIG_SUR_SIZE.height, fontFamily: SF, cursor: "default" }}
    >
      {/* The window: 10pt corners, a hairline and a soft active-window shadow. */}
      <div
        className="absolute overflow-hidden"
        style={{
          ...WIN,
          borderRadius: 10,
          background: WINDOW_BG,
          boxShadow:
            "0 0 0 0.5px rgba(0, 0, 0, 0.22), inset 0 0.5px 0 rgba(255, 255, 255, 0.7), 0 2px 8px rgba(0, 0, 0, 0.1), 0 16px 40px rgba(0, 0, 0, 0.22)",
        }}
      >
        <Toolbar selection={selection} />

        <AccentRow />

        <RowLabel top={HIGHLIGHT_Y} baseline={BTN_BASELINE}>
          Highlight color:
        </RowLabel>
        <RowLabel top={SIDEBAR_Y} baseline={BTN_BASELINE}>
          Sidebar icon size:
        </RowLabel>

        <Checkbox
          checked={tinting}
          onToggle={() => setTinting((t) => !t)}
          top={CHECKBOX_Y}
          label="Allow wallpaper tinting in windows"
        />

        <div className="absolute" style={{ left: 20, right: 20, top: RULE_Y, height: 1, background: SEPARATOR }} />

        <RowLabel top={SCROLL_Y} baseline={11.4}>
          Show scroll bars:
        </RowLabel>
        {SCROLL_BAR_OPTIONS.map((option, i) => (
          <Radio
            key={option}
            selected={scrollBars === i}
            top={SCROLL_Y + i * RADIO_PITCH}
            label={option}
            onSelect={() => setScrollBars(i)}
          />
        ))}
      </div>

      {/* The pop-ups are placed in scene coordinates, over the window. The
          engine slides between triggers like a menu bar; pop-ups don't, so
          the other button goes inert while a menu is up. */}
      <PopUpButton
        id="highlight"
        label="Highlight color"
        title={highlightTitle}
        swatch={highlightSwatch}
        open={openId === "highlight"}
        inert={openId === "sidebar"}
        trigger={triggerProps("highlight")}
        onKeyDown={onTriggerKey("highlight")}
      />
      <PopUpButton
        id="sidebar"
        label="Sidebar icon size"
        title={(SIDEBAR_ROWS[sidebarSize] as { label: string }).label}
        open={openId === "sidebar"}
        inert={openId === "highlight"}
        trigger={triggerProps("sidebar")}
        onKeyDown={onTriggerKey("sidebar")}
      />

      <AnimatePresence>
        {openId && (
          <PopUpMenu
            key={openId}
            id={openId}
            rows={rowsFor(openId)}
            current={currentFor(openId)}
            isLit={isLit}
            menuProps={menuProps}
            itemProps={itemProps}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
