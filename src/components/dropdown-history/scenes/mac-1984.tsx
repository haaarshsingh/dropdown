import { useState, type CSSProperties, type ReactNode } from "react";
import { textWidth } from "../font-metrics";
import {
  APPLE_LOGO,
  CHECK_MARK,
  COMMAND_KEY,
  DITHER_50,
  PixelArt,
  cursors,
  type Bitmap,
} from "../pixel";
import { useMenuTracking } from "../use-menu-tracking";
import type { SceneProps } from "./types";

/*
 * Macintosh, January 1984 — the Finder's pull-down menus.
 *
 * Geometry is measured from captures of the January 1984 Guided Tour disk:
 * a 19px white menu bar over a 1px black rule; title glyphs at x = 19 (Apple),
 * 43, 79, 117, 162; the pressed title inverts rows 1–18 with 10px of black on
 * either side of the glyphs, and the menu hangs from that rectangle's left
 * edge, using the bar's rule as its top border. 16px rows, baseline 12px down,
 * glyphs 14px in from the left rule; ⌘ starts 23px from the right rule; a
 * 1px shadow along the right and bottom, stepped 2px in from the corners;
 * dividers are dotted 6px below the row top; dimmed items knock out every
 * pixel whose x + y is even.
 */

const SCREEN_W = 320;
const SCREEN_H = 208;
const BEZEL = 8;
export const MAC_1984_SIZE = { width: SCREEN_W + BEZEL * 2, height: SCREEN_H + BEZEL * 2 };

const BAR_H = 20;
const ROW_H = 16;
/** Title rectangle = glyphs + 10px each side; Chicago glyphs sit 1px right of their origin. */
const TITLE_PAD = 9;
/** Item text origin, from the menu's inner left edge (glyphs land 14px from the rule). */
const TEXT_X = 12;
const RIGHT_MARGIN = 14;
/** Gap before the ⌘ column, and the column itself (⌘ glyph + letter). */
const CMD_GAP = 13;
const CMD_COLUMN = 23;

type View = "icon" | "name" | "date" | "size" | "kind";

interface Finder {
  view: View;
  windowOpen: boolean;
  diskSelected: boolean;
  diskEjected: boolean;
  trashFull: boolean;
}

interface Item {
  label: string;
  cmd?: string;
  enabled?: (f: Finder) => boolean;
  checked?: (f: Finder) => boolean;
  run?: (f: Finder) => Partial<Finder>;
}

type Row = Item | "-";

interface MenuDef {
  id: string;
  /** Title text origin (glyphs start 1px to its right), from the real menu bar. */
  x: number;
  title: string | Bitmap;
  rows: Row[];
}

const never = () => false;
const hasWindow = (f: Finder) => f.windowOpen;
const diskChosen = (f: Finder) => f.diskSelected;

const VIEW_ROWS: Row[] = (
  [
    ["by Icon", "icon"],
    ["by Name", "name"],
    ["by Date", "date"],
    ["by Size", "size"],
    ["by Kind", "kind"],
  ] as const
).map(([label, view]) => ({
  label,
  enabled: hasWindow,
  checked: (f: Finder) => f.windowOpen && f.view === view,
  run: () => ({ view }),
}));

// Finder 1.0 (System 1.0), per Apple's 1984 manual and the Guided Tour disk.
// Desk accessories are in install order — alphabetical sorting only arrived
// with the 1986 ROM. There is no New Folder (you duplicated "Empty Folder")
// and no Shut Down yet.
const MENUS: MenuDef[] = [
  {
    id: "apple",
    x: 18,
    title: APPLE_LOGO,
    rows: [
      { label: "About the Finder\u2026" },
      "-",
      { label: "Scrapbook" },
      { label: "Alarm Clock" },
      { label: "Note Pad" },
      { label: "Calculator" },
      { label: "Key Caps" },
      { label: "Control Panel" },
      { label: "Puzzle" },
    ],
  },
  {
    id: "file",
    x: 42,
    title: "File",
    rows: [
      {
        label: "Open",
        enabled: diskChosen,
        run: () => ({ windowOpen: true, diskEjected: false }),
      },
      { label: "Duplicate", cmd: "D", enabled: never },
      { label: "Get Info", cmd: "I", enabled: diskChosen },
      { label: "Put Back", enabled: never },
      "-",
      { label: "Close", enabled: hasWindow, run: () => ({ windowOpen: false }) },
      { label: "Close All", enabled: hasWindow, run: () => ({ windowOpen: false }) },
      { label: "Print", enabled: diskChosen },
      "-",
      {
        label: "Eject",
        cmd: "E",
        enabled: (f) => (f.diskSelected || f.windowOpen) && !f.diskEjected,
        run: () => ({ diskEjected: true, windowOpen: false }),
      },
    ],
  },
  {
    id: "edit",
    x: 78,
    title: "Edit",
    rows: [
      { label: "Undo", cmd: "Z", enabled: never },
      "-",
      { label: "Cut", cmd: "X", enabled: never },
      { label: "Copy", cmd: "C", enabled: never },
      { label: "Paste", cmd: "V", enabled: never },
      { label: "Clear", enabled: never },
      { label: "Select All", cmd: "A", enabled: hasWindow },
      "-",
      { label: "Show Clipboard" },
    ],
  },
  { id: "view", x: 116, title: "View", rows: VIEW_ROWS },
  {
    id: "special",
    x: 161,
    title: "Special",
    rows: [
      { label: "Clean Up", enabled: hasWindow },
      { label: "Empty Trash", enabled: (f) => f.trashFull, run: () => ({ trashFull: false }) },
      { label: "Erase Disk", enabled: diskChosen },
    ],
  },
];

const byId = new Map(MENUS.map((m) => [m.id, m]));

/** The Apple title is a Chicago glyph too: 9px wide on an 11px advance. */
function titleWidth(def: MenuDef) {
  return typeof def.title === "string" ? textWidth(def.title, "chicago") : 11;
}

function titleRect(def: MenuDef) {
  return { left: def.x - TITLE_PAD, width: TITLE_PAD + titleWidth(def) + TITLE_PAD };
}

/** The widest row sets the width, exactly as the Menu Manager's MDEF measured it. */
function menuInnerWidth(def: MenuDef) {
  const widths = def.rows.map((row) =>
    row === "-"
      ? 0
      : TEXT_X + textWidth(row.label, "chicago") + (row.cmd ? CMD_GAP + CMD_COLUMN : RIGHT_MARGIN),
  );
  return Math.max(...widths);
}

function isEnabled(row: Row, f: Finder) {
  return row !== "-" && (row.enabled ? row.enabled(f) : true);
}

/* ─── Type ────────────────────────────────────────────────────────────────── */

const pixelType: CSSProperties = {
  WebkitFontSmoothing: "none",
  fontKerning: "none",
  fontVariantLigatures: "none",
  letterSpacing: 0,
  whiteSpace: "pre",
};

/** Chicago 12. A 15px line box puts the baseline exactly 12px down. */
function Chicago({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      style={{
        ...pixelType,
        fontFamily: "var(--font-chicago)",
        fontSize: 16,
        lineHeight: "15px",
        display: "block",
        ...style,
      }}
    >
      {children}
    </span>
  );
}

/** Geneva 9. A 12px line box puts the baseline 10px down. */
function Geneva({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      style={{
        ...pixelType,
        fontFamily: "var(--font-geneva)",
        fontSize: 16,
        lineHeight: "12px",
        display: "block",
        ...style,
      }}
    >
      {children}
    </span>
  );
}

/** QuickDraw "gray" dimming: every other pixel of the ink is erased. */
const dimmed: CSSProperties = {
  maskImage: DITHER_50,
  WebkitMaskImage: DITHER_50,
  maskSize: "2px 2px",
  WebkitMaskSize: "2px 2px",
};

/* ─── Screen furniture ────────────────────────────────────────────────────── */

/** The Mac's screen corners were painted black, 5/3/2/1/1 px deep. */
const CORNER: Bitmap = ["#####", "###..", "##...", "#....", "#...."];

function ScreenCorners() {
  const place: [CSSProperties, CSSProperties][] = [
    [{ left: 0, top: 0 }, {}],
    [{ right: 0, top: 0 }, { transform: "scaleX(-1)" }],
    [{ left: 0, bottom: 0 }, { transform: "scaleY(-1)" }],
    [{ right: 0, bottom: 0 }, { transform: "scale(-1, -1)" }],
  ];
  return (
    <>
      {place.map(([pos, flip], i) => (
        <div key={i} className="absolute z-30 text-black" style={pos}>
          <PixelArt rows={CORNER} style={flip} />
        </div>
      ))}
    </>
  );
}

// Icons are drawn (not copied) as crisp-edged SVG: 1px strokes sit on .5
// coordinates so each lands on exactly one pixel row or column.

function DiskIcon({ selected, ejected }: { selected: boolean; ejected: boolean }) {
  const ink = selected ? "#fff" : "#000";
  const paper = selected ? "#000" : "#fff";
  return (
    <svg width={28} height={28} viewBox="0 0 28 28" shapeRendering="crispEdges" style={ejected ? dimmed : undefined}>
      <rect x={0.5} y={0.5} width={27} height={27} fill={paper} stroke={ink} />
      <rect x={7.5} y={0.5} width={13} height={10} fill={paper} stroke={ink} />
      <rect x={15} y={2} width={3} height={7} fill={ink} />
      <rect x={4.5} y={14.5} width={19} height={13} fill={paper} stroke={ink} />
      <path d="M7 18.5h14M7 21.5h14M7 24.5h10" stroke={ink} />
      <rect x={2} y={23} width={2} height={2} fill={ink} />
    </svg>
  );
}

function TrashIcon({ full }: { full: boolean }) {
  return (
    <svg width={24} height={28} viewBox="0 0 24 28" shapeRendering="crispEdges">
      <rect x={3.5} y={8.5} width={17} height={19} fill="#fff" stroke="#000" />
      <path d="M8.5 11v14M12.5 11v14M16.5 11v14" stroke="#000" />
      {full ? (
        <>
          {/* Crumpled paper lifts the lid. */}
          <path d="M5.5 8.5l2-3h3l1.5 3M12.5 8.5l2-2.5h4l1 2.5" fill="#fff" stroke="#000" />
          <rect x={1.5} y={3.5} width={21} height={3} fill="#fff" stroke="#000" />
          <rect x={8.5} y={1.5} width={7} height={2} fill="#fff" stroke="#000" />
        </>
      ) : (
        <>
          <rect x={1.5} y={5.5} width={21} height={3} fill="#fff" stroke="#000" />
          <rect x={8.5} y={3.5} width={7} height={2} fill="#fff" stroke="#000" />
        </>
      )}
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg width={30} height={22} viewBox="0 0 30 22" shapeRendering="crispEdges">
      <path d="M0.5 21.5v-19l2-2h8l2 2h17v19z" fill="#fff" stroke="#000" />
      <path d="M1 5.5h28" stroke="#000" />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg width={22} height={28} viewBox="0 0 22 28" shapeRendering="crispEdges">
      <path d="M0.5 0.5h15l6 6v21h-21z" fill="#fff" stroke="#000" />
      <path d="M15.5 0.5v6h6" fill="none" stroke="#000" />
      <path d="M3 10.5h13M3 13.5h16M3 16.5h11M3 19.5h15M3 22.5h9" stroke="#000" />
    </svg>
  );
}

/**
 * An icon over its Geneva 9 name, centered on whole pixels (flex centering
 * would park odd widths on half pixels and smear the bitmap font).
 */
function IconWithLabel({
  label,
  icon,
  iconWidth,
  iconHeight,
  inverted,
  boxed,
}: {
  label: string;
  icon: ReactNode;
  iconWidth: number;
  iconHeight: number;
  inverted?: boolean;
  /** Desktop labels sit on a white box; labels inside windows don't need one. */
  boxed?: boolean;
}) {
  const BOX = 60;
  const labelWidth = textWidth(label, "geneva") + 2;
  return (
    <div className="relative" style={{ width: BOX, height: iconHeight + 14 }}>
      <div className="absolute" style={{ left: Math.floor((BOX - iconWidth) / 2), top: 0 }}>
        {icon}
      </div>
      <Geneva
        style={{
          position: "absolute",
          top: iconHeight + 2,
          left: Math.floor((BOX - labelWidth) / 2),
          width: labelWidth,
          paddingLeft: 1,
          background: inverted ? "#000" : boxed ? "#fff" : undefined,
          color: inverted ? "#fff" : "#000",
        }}
      >
        {label}
      </Geneva>
    </div>
  );
}

/* ─── The Finder window ───────────────────────────────────────────────────── */

const FILES = [
  { name: "Empty Folder", size: 0, kind: "folder", date: "Fri, Jan 20, 1984", stamp: 20, icon: "folder" },
  { name: "Read Me", size: 4, kind: "MacWrite document", date: "Tue, Jan 24, 1984", stamp: 24, icon: "doc" },
  { name: "System Folder", size: 183, kind: "folder", date: "Mon, Jan 23, 1984", stamp: 23, icon: "folder" },
] as const;

function sortFiles(view: View) {
  const files = [...FILES];
  if (view === "date") return files.sort((a, b) => b.stamp - a.stamp);
  if (view === "size") return files.sort((a, b) => b.size - a.size);
  if (view === "kind") return files.sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

/** Scroll arrow: an outlined block arrow in a 16px square. */
function ScrollArrow({ rotate }: { rotate: number }) {
  return (
    <svg width={15} height={15} viewBox="0 0 15 15" shapeRendering="crispEdges" style={{ transform: `rotate(${rotate}deg)` }}>
      <path d="M7.5 2.5l5 5h-3v4h-4v-4h-3z" fill="#fff" stroke="#000" />
    </svg>
  );
}

const WIN = { left: 10, top: 30, width: 204, height: 128 };
const WIN_HEADER = 35;
const WIN_TITLE = "System Disk";

function FinderWindow({ finder }: { finder: Finder }) {
  const W = WIN.width;
  const content = sortFiles(finder.view);
  const titleBox = textWidth(WIN_TITLE, "chicago") + 12;
  const info = ["3 items", "187K in disk", "213K available"];
  const infoWidths = info.map((t) => textWidth(t, "geneva"));
  const infoLeft = [6, Math.floor((W - 2 - infoWidths[1]) / 2), W - 2 - 6 - infoWidths[2]];

  return (
    <div
      className="absolute bg-white"
      style={{ ...WIN, border: "1px solid #000", boxShadow: "1px 1px 0 #000" }}
    >
      {/* Title bar: six racing stripes, a white-boxed title, the close box. */}
      <div className="absolute inset-x-0 top-0" style={{ height: 18 }}>
        {[3, 5, 7, 9, 11, 13].map((y) => (
          <div key={y} className="absolute bg-black" style={{ left: 1, right: 1, top: y, height: 1 }} />
        ))}
        <div className="absolute bg-white" style={{ left: 7, top: 2, width: 13, height: 13 }} />
        <div className="absolute bg-white" style={{ left: 8, top: 3, width: 11, height: 11, border: "1px solid #000" }} />
        <div
          className="absolute bg-white"
          style={{ top: 1, left: Math.floor((W - 2 - titleBox) / 2), width: titleBox, paddingLeft: 6 }}
        >
          <Chicago>{WIN_TITLE}</Chicago>
        </div>
      </div>
      <div className="absolute inset-x-0 bg-black" style={{ top: 18, height: 1 }} />

      {/* Info line + double rule. */}
      {info.map((text, i) => (
        <Geneva key={text} style={{ position: "absolute", top: 21, left: infoLeft[i] }}>
          {text}
        </Geneva>
      ))}
      <div className="absolute inset-x-0 bg-black" style={{ top: WIN_HEADER - 3, height: 1 }} />
      <div className="absolute inset-x-0 bg-black" style={{ top: WIN_HEADER - 1, height: 1 }} />

      {/* Contents: "by Icon" is a grid; every other view is a sorted list. */}
      <div className="absolute overflow-hidden" style={{ left: 0, top: WIN_HEADER, right: 16, bottom: 16 }}>
        {finder.view === "icon" ? (
          content.map((file, i) => (
            <div key={file.name} className="absolute" style={{ left: 4 + i * 60, top: 8 }}>
              <IconWithLabel
                label={file.name}
                icon={file.icon === "folder" ? <FolderIcon /> : <DocumentIcon />}
                iconWidth={file.icon === "folder" ? 30 : 22}
                iconHeight={28}
              />
            </div>
          ))
        ) : (
          <div className="absolute" style={{ left: 6, top: 5 }}>
            {content.map((file) => {
              const size = file.kind === "folder" ? "" : `${file.size}K`;
              return (
                <div key={file.name} className="relative" style={{ height: 13, width: 300 }}>
                  <Geneva style={{ position: "absolute", left: 0 }}>{file.name}</Geneva>
                  <Geneva style={{ position: "absolute", left: 96 - textWidth(size, "geneva") }}>{size}</Geneva>
                  <Geneva style={{ position: "absolute", left: 104 }}>{file.kind}</Geneva>
                  <Geneva style={{ position: "absolute", left: 196 }}>{file.date}</Geneva>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Scroll bars. Tracks stay white while everything fits; the list views
          run wider than the window, so the horizontal bar goes gray and grows
          a thumb. */}
      <div className="absolute bg-white" style={{ right: 0, top: WIN_HEADER, width: 16, bottom: 15, borderLeft: "1px solid #000" }}>
        <div className="absolute inset-x-0 top-0" style={{ height: 16, borderBottom: "1px solid #000" }}>
          <ScrollArrow rotate={0} />
        </div>
        <div className="absolute inset-x-0 bottom-0" style={{ height: 16, borderTop: "1px solid #000" }}>
          <ScrollArrow rotate={180} />
        </div>
      </div>
      <div
        className="absolute"
        style={{
          left: 0,
          bottom: 0,
          height: 16,
          right: 15,
          borderTop: "1px solid #000",
          backgroundColor: "#fff",
          backgroundImage: finder.view === "icon" ? undefined : DITHER_50,
          backgroundSize: "2px 2px",
        }}
      >
        <div className="absolute inset-y-0 left-0 bg-white" style={{ width: 16, borderRight: "1px solid #000" }}>
          <ScrollArrow rotate={-90} />
        </div>
        {finder.view !== "icon" && (
          <div className="absolute inset-y-0 bg-white" style={{ left: 15, width: 17, border: "1px solid #000", borderTop: 0, borderBottom: 0 }} />
        )}
        <div className="absolute inset-y-0 right-0 bg-white" style={{ width: 16, borderLeft: "1px solid #000" }}>
          <ScrollArrow rotate={90} />
        </div>
      </div>
      {/* Grow box. */}
      <div className="absolute" style={{ right: 0, bottom: 0, width: 16, height: 16, borderLeft: "1px solid #000", borderTop: "1px solid #000" }}>
        <div className="absolute bg-white" style={{ left: 3, top: 3, width: 7, height: 7, border: "1px solid #000" }} />
        <div className="absolute" style={{ left: 5, top: 5, width: 7, height: 7, border: "1px solid #000", background: "#fff" }} />
      </div>
    </div>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

export function Mac1984Scene({ onHint }: SceneProps) {
  const [finder, setFinder] = useState<Finder>({
    view: "icon",
    windowOpen: true,
    diskSelected: true,
    diskEjected: false,
    trashFull: true,
  });

  const rowAt = (menu: string, index: number) => byId.get(menu)!.rows[index];

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps } = useMenuTracking<HTMLDivElement>({
    sticky: false,
    blinks: 3,
    blinkInterval: 50,
    titleHold: 120,
    isEnabled: (menu, index) => isEnabled(rowAt(menu, index), finder),
    onChoose: (menu, index) => {
      const row = rowAt(menu, index);
      if (row === "-" || !row.run) return;
      setFinder((f) => ({ ...f, ...row.run!(f) }));
    },
    onQuickRelease: () => onHint("Hold the button down. Click-to-stay came in Mac OS 8."),
  });

  const invertedTitle = state.menu ?? state.heldTitle;

  return (
    <div
      className="relative bg-black select-none"
      style={{ width: MAC_1984_SIZE.width, height: MAC_1984_SIZE.height, padding: BEZEL, borderRadius: 10, cursor: cursors.mac }}
    >
      <div
        ref={rootRef}
        className="relative overflow-hidden"
        style={{ width: SCREEN_W, height: SCREEN_H, backgroundColor: "#fff", backgroundImage: DITHER_50, backgroundSize: "2px 2px" }}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) setFinder((f) => ({ ...f, diskSelected: false }));
        }}
      >
        {/* Desktop: click the disk to select it, double-click to open it. */}
        <div
          className="absolute"
          style={{ left: 258, top: 28 }}
          data-sound="press"
          onPointerDown={() => setFinder((f) => ({ ...f, diskSelected: true }))}
          onDoubleClick={() => setFinder((f) => ({ ...f, windowOpen: true, diskEjected: false }))}
        >
          <IconWithLabel
            label="System Disk"
            icon={<DiskIcon selected={finder.diskSelected} ejected={finder.diskEjected} />}
            iconWidth={28}
            iconHeight={28}
            inverted={finder.diskSelected}
            boxed
          />
        </div>
        <div className="pointer-events-none absolute" style={{ left: 258, top: 162 }}>
          <IconWithLabel label="Trash" icon={<TrashIcon full={finder.trashFull} />} iconWidth={24} iconHeight={28} boxed />
        </div>

        {finder.windowOpen && <FinderWindow finder={finder} />}

        {/* Menu bar */}
        <div className="absolute inset-x-0 top-0 z-10 bg-white" style={{ height: BAR_H - 1 }}>
          {MENUS.map((def) => {
            const rect = titleRect(def);
            const on = invertedTitle === def.id;
            return (
              <div
                key={def.id}
                {...triggerProps(def.id)}
                className="absolute top-0 touch-none"
                style={{ left: rect.left, width: rect.width, height: BAR_H - 1, color: on ? "#fff" : "#000" }}
              >
                {on && <div className="absolute inset-x-0 bg-black" style={{ top: 1, height: 18 }} />}
                {typeof def.title === "string" ? (
                  <Chicago style={{ position: "absolute", left: TITLE_PAD, top: 2 }}>{def.title}</Chicago>
                ) : (
                  <PixelArt rows={def.title} style={{ position: "absolute", left: TITLE_PAD + 1, top: 3 }} />
                )}
              </div>
            );
          })}
        </div>
        <div className="absolute inset-x-0 z-10 bg-black" style={{ top: BAR_H - 1, height: 1 }} />

        {/* The pulled-down menu */}
        {state.menu && (
          <MenuPanel
            def={byId.get(state.menu)!}
            finder={finder}
            menuProps={menuProps}
            itemProps={itemProps}
            isLit={isLit}
          />
        )}

        <ScreenCorners />
      </div>
    </div>
  );
}

type Tracking = ReturnType<typeof useMenuTracking<HTMLDivElement>>;

function MenuPanel({
  def,
  finder,
  menuProps,
  itemProps,
  isLit,
}: {
  def: MenuDef;
  finder: Finder;
  menuProps: Tracking["menuProps"];
  itemProps: Tracking["itemProps"];
  isLit: Tracking["isLit"];
}) {
  const inner = menuInnerWidth(def);
  const left = titleRect(def).left;
  // QuickDraw patterns are aligned to the screen, so the dimming phase depends
  // on where the row lands: keep pixels whose x + y is odd.
  const dimPhase = (left + 1) % 2 === 0 ? "1px 0" : "0 0";
  return (
    <div
      {...menuProps(def.id)}
      onMouseDown={(e) => e.preventDefault()}
      className="absolute z-20 touch-none bg-white"
      style={{ left, top: BAR_H - 1, width: inner + 2, border: "1px solid #000" }}
    >
      <div className="absolute bg-black" style={{ right: -2, top: 1, width: 1, bottom: -2 }} />
      <div className="absolute bg-black" style={{ left: 1, bottom: -2, height: 1, right: -2 }} />
      {def.rows.map((row, i) => {
        if (row === "-") {
          return (
            <div key={i} {...itemProps(i, true)} className="relative" style={{ height: ROW_H }}>
              <div
                className="absolute inset-x-0"
                style={{ top: 6, height: 1, backgroundImage: "repeating-linear-gradient(to right, #000 0 1px, transparent 1px 2px)" }}
              />
            </div>
          );
        }
        const enabled = isEnabled(row, finder);
        const lit = isLit(def.id, i);
        return (
          <div
            key={i}
            {...itemProps(i, !enabled)}
            className="relative"
            style={{ height: ROW_H, background: lit ? "#000" : undefined, color: lit ? "#fff" : "#000" }}
          >
            <div
              className="absolute inset-0"
              style={enabled ? undefined : { ...dimmed, maskPosition: dimPhase, WebkitMaskPosition: dimPhase }}
            >
              {row.checked?.(finder) && <PixelArt rows={CHECK_MARK} style={{ position: "absolute", left: 3, top: 4 }} />}
              <Chicago style={{ position: "absolute", left: TEXT_X, top: 0 }}>{row.label}</Chicago>
              {row.cmd && (
                <>
                  {/* ⌘ starts 23px from the right rule; its letter glyph 12px later. */}
                  <PixelArt rows={COMMAND_KEY} style={{ position: "absolute", left: inner - CMD_COLUMN, top: 3 }} />
                  <Chicago style={{ position: "absolute", left: inner - 12, top: 0 }}>{row.cmd}</Chicago>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
