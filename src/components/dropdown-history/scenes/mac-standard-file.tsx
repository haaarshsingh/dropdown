import { useState, type CSSProperties, type ReactNode } from "react";
import { textWidth } from "../font-metrics";
import { DITHER_50, PixelArt, cursors, type Bitmap } from "../pixel";
import { useMenuTracking } from "../use-menu-tracking";
import type { SceneProps } from "./types";

/*
 * The Standard File "Open" dialog, twice.
 *
 * 1987 (System 4.2): the pop-up menu arrives as a control. The folder pop-up
 * above the file list is just a box with a one-pixel shadow — nothing says
 * it's a menu. Press it and the menu opens right where the box is, the current
 * folder under the pointer, so a plain click changes nothing.
 *
 * 1991 (System 7.0): the same control gains a downward triangle, the shadow
 * steps in 3px like a menu's, and the path gains a "Desktop" level.
 *
 * Every rectangle below is measured from native captures of both dialogs.
 */

type Variant = "1987" | "1991";

/* ─── Type & bitmaps ──────────────────────────────────────────────────────── */

const pixelType: CSSProperties = {
  WebkitFontSmoothing: "none",
  fontKerning: "none",
  fontVariantLigatures: "none",
  letterSpacing: 0,
  whiteSpace: "pre",
};

/** Chicago 12 with its baseline 12px below `top`. */
function Chicago({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      style={{
        ...pixelType,
        fontFamily: "var(--font-chicago)",
        fontSize: 16,
        lineHeight: "15px",
        display: "block",
        position: "absolute",
        ...style,
      }}
    >
      {children}
    </span>
  );
}

const dimmed: CSSProperties = {
  maskImage: DITHER_50,
  WebkitMaskImage: DITHER_50,
  maskSize: "2px 2px",
  WebkitMaskSize: "2px 2px",
};

// Small icons (SICNs), lifted from the captures.
const FOLDER: Bitmap = [
  ".####......",
  "#....#####.",
  "#.........#",
  "#.........#",
  "#.........#",
  "#.........#",
  "#.........#",
  "#.........#",
  "###########",
];
/** 1987's folder pop-up shows the open folder. */
const OPEN_FOLDER: Bitmap = [
  "...####........",
  "..#....#######.",
  "..#...........#",
  "###########...#",
  "#..........#..#",
  ".#.........#..#",
  ".#..........#.#",
  "..#.........#.#",
  "..#..........##",
  "...############",
];
const DOCUMENT: Bitmap = [
  "######..",
  "#....##.",
  "#....###",
  "#......#",
  "#......#",
  "#......#",
  "#......#",
  "#......#",
  "#......#",
  "########",
];
const FLOPPY: Bitmap = [
  "##########.",
  "#..#...#.##",
  "#..#...#..#",
  "#..#.....#.",
  "#...#####..",
  "#.........#",
  "#..#####..#",
  "#.#.....#.#",
  "#.#.....#.#",
  "#.#.....#.#",
  "###########",
];
const HARD_DISK: Bitmap = [
  ".##############.",
  "#..............#",
  "#..............#",
  "#.#............#",
  "#..............#",
  ".##############.",
];
const DESKTOP: Bitmap = [
  "#############",
  "#...........#",
  "#.#########.#",
  "#.#.......#.#",
  "#.#.......#.#",
  "#.#########.#",
  "#...........#",
  "#############",
  "....#####....",
];
const TRIANGLE: Bitmap = ["###########", ".#########.", "..#######..", "...#####...", "....###....", ".....#....."];

const ICONS = {
  folder: FOLDER,
  openFolder: OPEN_FOLDER,
  doc: DOCUMENT,
  floppy: FLOPPY,
  disk: HARD_DISK,
  desktop: DESKTOP,
} as const;
type IconName = keyof typeof ICONS;

/** Center a small icon inside a 16px row. */
function RowIcon({ name, left, rowTop, invert }: { name: IconName; left: number; rowTop: number; invert?: boolean }) {
  const bmp = ICONS[name];
  return (
    <PixelArt
      rows={bmp}
      style={{ position: "absolute", left, top: rowTop + Math.floor((16 - bmp.length) / 2), color: invert ? "#fff" : "#000" }}
    />
  );
}

/** Classic push button frame: two-step corners on a 1px outline. */
function buttonFrame(w: number, h: number): Bitmap {
  const mid = (fill: string) => fill.repeat(w - 2);
  const rows: string[] = [];
  rows.push(".." + "#".repeat(w - 4) + "..");
  rows.push(".#" + ".".repeat(w - 4) + "#.");
  for (let y = 2; y < h - 2; y++) rows.push("#" + mid(".") + "#");
  rows.push(".#" + ".".repeat(w - 4) + "#.");
  rows.push(".." + "#".repeat(w - 4) + "..");
  return rows;
}

/** The default button's 3px ring (System 7), measured corner steps included. */
function defaultRing(w: number, h: number): Bitmap {
  const steps = [3, 1, 0]; // outer corner insets for the first three rows
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    const fromTop = Math.min(y, h - 1 - y);
    const inset = fromTop < 3 ? steps[fromTop] : 0;
    const row = new Array(w).fill(".");
    for (let x = inset; x < w - inset; x++) {
      const fromSide = Math.min(x, w - 1 - x);
      if (fromTop < 3 || fromSide < 3 + (fromTop < 5 && fromSide < 5 ? 1 : 0)) row[x] = "#";
    }
    rows.push(row.join(""));
  }
  return rows;
}

function PushButton({
  label,
  left,
  top,
  width,
  height,
  disabled,
  gray,
  isDefault,
  onClick,
}: {
  label: string;
  left: number;
  top: number;
  width: number;
  height: number;
  disabled?: boolean;
  /** System 7 dims with gray ink rather than a dither. */
  gray?: boolean;
  isDefault?: boolean;
  onClick?: () => void;
}) {
  const [down, setDown] = useState(false);
  const labelW = textWidth(label, "chicago") - 1;
  const ink = disabled && gray ? "#bbbbbb" : "#000";
  return (
    <div
      role="button"
      aria-disabled={disabled || undefined}
      className="absolute"
      style={{ left, top, width, height }}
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
      {isDefault && (
        <PixelArt rows={defaultRing(width + 8, height + 8)} style={{ position: "absolute", left: -4, top: -4 }} />
      )}
      {down && (
        <div className="absolute bg-black" style={{ left: 1, top: 1, right: 1, bottom: 1, borderRadius: 3 }} />
      )}
      <PixelArt rows={buttonFrame(width, height)} style={{ position: "absolute", inset: 0, color: ink }} />
      <div className="absolute inset-0" style={disabled && !gray ? dimmed : undefined}>
        <Chicago
          style={{
            left: Math.floor((width - labelW) / 2) - 1,
            top: Math.floor((height - 15) / 2) + 1,
            color: down ? "#fff" : ink,
          }}
        >
          {label}
        </Chicago>
      </div>
    </div>
  );
}

/* ─── The file system ─────────────────────────────────────────────────────── */

interface Entry {
  name: string;
  kind: "folder" | "doc" | "disk";
}

const TREE_1987: Record<string, Entry[]> = {
  "System Tools": [
    { name: "Empty Folder", kind: "folder" },
    { name: "System Folder", kind: "folder" },
    { name: "Update Folder", kind: "folder" },
  ],
  "System Tools/Update Folder": [{ name: "Read Me", kind: "doc" }],
  "System Tools/Empty Folder": [],
  "System Tools/System Folder": [
    { name: "Clipboard File", kind: "doc" },
    { name: "Finder", kind: "doc" },
    { name: "Imagewriter", kind: "doc" },
    { name: "Note Pad File", kind: "doc" },
    { name: "Scrapbook File", kind: "doc" },
    { name: "System", kind: "doc" },
  ],
};

const TREE_1991: Record<string, Entry[]> = {
  Desktop: [
    { name: "Mac OS 7.0", kind: "disk" },
    { name: "Trash", kind: "folder" },
  ],
  "Desktop/Trash": [],
  "Desktop/Mac OS 7.0": [
    { name: "Read Me", kind: "doc" },
    { name: "System Folder", kind: "folder" },
  ],
  "Desktop/Mac OS 7.0/System Folder": [
    { name: "Apple Menu Items", kind: "folder" },
    { name: "Clipboard", kind: "doc" },
    { name: "Control Panels", kind: "folder" },
    { name: "Extensions", kind: "folder" },
    { name: "Finder", kind: "doc" },
    { name: "Preferences", kind: "folder" },
    { name: "Scrapbook File", kind: "doc" },
    { name: "Startup Items", kind: "folder" },
    { name: "System", kind: "doc" },
  ],
  "Desktop/Mac OS 7.0/System Folder/Apple Menu Items": [
    { name: "Alarm Clock", kind: "doc" },
    { name: "Calculator", kind: "doc" },
    { name: "Chooser", kind: "doc" },
    { name: "Key Caps", kind: "doc" },
    { name: "Note Pad", kind: "doc" },
    { name: "Puzzle", kind: "doc" },
    { name: "Scrapbook", kind: "doc" },
  ],
  "Desktop/Mac OS 7.0/System Folder/Control Panels": [
    { name: "Color", kind: "doc" },
    { name: "General Controls", kind: "doc" },
    { name: "Keyboard", kind: "doc" },
    { name: "Labels", kind: "doc" },
    { name: "Monitors", kind: "doc" },
    { name: "Mouse", kind: "doc" },
    { name: "Sound", kind: "doc" },
    { name: "Views", kind: "doc" },
  ],
  "Desktop/Mac OS 7.0/System Folder/Extensions": [],
  "Desktop/Mac OS 7.0/System Folder/Preferences": [{ name: "Finder Prefs", kind: "doc" }],
  "Desktop/Mac OS 7.0/System Folder/Startup Items": [],
};

/* ─── Layout (measured) ───────────────────────────────────────────────────── */

const LAYOUT = {
  "1987": {
    w: 364,
    h: 216,
    popTop: 25,
    shadowInset: 1,
    list: { left: 20, top: 47, right: 237, bottom: 192 },
    diskTop: 48,
    buttons: { left: 264, width: 80, height: 18 },
    rows: [
      { label: "Eject", top: 76 },
      { label: "Drive", top: 101, disabled: true },
      { label: "Open", top: 146 },
      { label: "Cancel", top: 171 },
    ],
    separator: { top: 132, left: 254, right: 343 },
  },
  "1991": {
    w: 360,
    h: 198,
    popTop: 14,
    shadowInset: 3,
    list: { left: 20, top: 37, right: 237, bottom: 182 },
    diskTop: 42,
    buttons: { left: 261, width: 78, height: 20 },
    rows: [
      { label: "Eject", top: 60, disabled: true },
      { label: "Desktop", top: 86 },
      { label: "Cancel", top: 121 },
      { label: "Open", top: 150, isDefault: true },
    ],
    separator: { top: 112, left: 258, right: 341 },
  },
} as const;

export const MAC_1987_SIZE = { width: LAYOUT["1987"].w, height: LAYOUT["1987"].h };
export const SYSTEM_7_SIZE = { width: LAYOUT["1991"].w, height: LAYOUT["1991"].h };

const ROW_H = 16;

/* ─── Scene ───────────────────────────────────────────────────────────────── */

function StandardFile({ variant, onHint }: { variant: Variant; onHint: SceneProps["onHint"] }) {
  const L = LAYOUT[variant];
  const tree = variant === "1987" ? TREE_1987 : TREE_1991;
  const [path, setPath] = useState<string[]>(variant === "1987" ? ["System Tools", "Update Folder"] : ["Desktop", "Mac OS 7.0"]);
  const [selected, setSelected] = useState(0);

  const here = tree[path.join("/")] ?? [];
  const folderName = path[path.length - 1];
  // The pop-up lists the path from here back up to the top.
  const chain = path.map((name, i) => ({ name, depth: i })).reverse();
  // 1987: the path starts at the disk. 1991: at the Desktop, then the disk.
  const diskDepth = variant === "1987" ? 0 : 1;
  const chainIcon = (depth: number): IconName =>
    depth < diskDepth ? "desktop" : depth === diskDepth ? (variant === "1987" ? "floppy" : "disk") : "folder";

  const go = (next: string[]) => {
    setPath(next);
    setSelected(0);
  };

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps } = useMenuTracking<HTMLDivElement>({
    sticky: false,
    blinks: 3,
    blinkInterval: 50,
    initialHighlight: () => 0,
    // At the top of the path the pop-up has a single row — that's how Standard
    // File worked, but it reads as broken without a word of explanation.
    onOpenChange: (menu) => {
      if (menu && path.length === 1) {
        onHint(
          variant === "1987"
            ? "Top of the disk. Double-click a folder."
            : "Desktop is the top, so this menu has one row. Double-click Mac OS 7.0 to go deeper.",
          true,
        );
      }
    },
    onQuickRelease: () => {
      if (path.length > 1) {
        onHint("Hold the button down. Click-to-stay came in Mac OS 8.");
      }
    },
    // Choosing the folder you're already in (a plain click) changes nothing.
    onChoose: (_, index) => {
      if (index > 0) go(path.slice(0, path.length - index));
    },
  });
  const open = state.menu !== null;

  // Box geometry: sized to its name and centered over the list.
  const boxIcon: IconName = chainIcon(path.length - 1) === "folder" ? "openFolder" : chainIcon(path.length - 1);
  const textX = variant === "1987" ? 25 : 23; // text origin inside the box
  const tail = variant === "1987" ? 8 : 8 + 11 + 6; // right padding (+ triangle)
  const boxW = textX + textWidth(folderName, "chicago") + tail;
  const listCenter = Math.floor((L.list.left + L.list.right + 1) / 2);
  const boxLeft = listCenter - Math.floor(boxW / 2);
  const boxH = 18;
  const inset = L.shadowInset;

  // The menu: current folder first, drawn exactly over the box.
  const menuTextX = textX;
  const menuW = Math.max(boxW, ...chain.map((c) => menuTextX + textWidth(c.name, "chicago") + 14));

  const frameStyles =
    variant === "1987"
      ? { boxShadow: "inset 0 0 0 1px #000, inset 0 0 0 3px #fff, inset 0 0 0 5px #000" }
      : {
          boxShadow:
            "inset 0 0 0 1px #000, inset 0 0 0 2px #ccccff, inset 0 0 0 3px #bbbbbb, inset 0 0 0 4px #7a7a99, inset 0 0 0 5px #000",
        };

  const listRows = Math.floor((L.list.bottom - L.list.top - 1) / ROW_H);
  const track = variant === "1991" ? "#eeeeee" : "#fff";
  const arrowInk = variant === "1991" ? "#808080" : "#000";

  return (
    <div
      ref={rootRef}
      className="relative bg-white select-none"
      style={{ width: L.w, height: L.h, cursor: cursors.mac, ...frameStyles }}
    >
      {/* The folder pop-up. */}
      <div
        {...triggerProps("path")}
        className="absolute touch-none"
        style={{ left: boxLeft, top: L.popTop, width: boxW + 1, height: boxH + 1 }}
      >
        <div className="absolute bg-white" style={{ left: 0, top: 0, width: boxW, height: boxH, border: "1px solid #000" }} />
        <div className="absolute bg-black" style={{ left: boxW, top: inset, width: 1, height: boxH + 1 - inset }} />
        <div className="absolute bg-black" style={{ left: inset, top: boxH, width: boxW + 1 - inset, height: 1 }} />
        <RowIcon name={boxIcon} left={variant === "1987" ? 3 : 4} rowTop={1} />
        <Chicago style={{ left: textX, top: variant === "1987" ? 1 : 2 }}>{folderName}</Chicago>
        {variant === "1991" && !open && (
          <PixelArt rows={TRIANGLE} style={{ position: "absolute", left: boxW - 1 - 6 - 11, top: 6 }} />
        )}
      </div>

      {/* The popped-up menu. */}
      {open && (
        <div
          {...menuProps("path")}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-20 touch-none bg-white"
          style={{ left: boxLeft, top: L.popTop, width: menuW, height: chain.length * ROW_H + 2, border: "1px solid #000" }}
        >
          <div className="absolute bg-black" style={{ right: -2, top: inset - 1, width: 1, bottom: -2 }} />
          <div className="absolute bg-black" style={{ left: inset - 1, bottom: -2, height: 1, right: -2 }} />
          {chain.map((c, i) => {
            const lit = isLit("path", i);
            const icon: IconName = i === 0 && chainIcon(c.depth) === "folder" ? "openFolder" : chainIcon(c.depth);
            return (
              <div
                key={c.name}
                {...itemProps(i)}
                className="absolute inset-x-0"
                style={{ top: i * ROW_H, height: ROW_H, background: lit ? "#000" : undefined, color: lit ? "#fff" : "#000" }}
              >
                <RowIcon name={icon} left={variant === "1987" ? 2 : 3} rowTop={0} invert={lit} />
                <Chicago style={{ left: menuTextX - 1, top: 0 }}>{c.name}</Chicago>
              </div>
            );
          })}
        </div>
      )}

      {/* File list with its scroll bar. */}
      <div
        className="absolute"
        style={{ left: L.list.left, top: L.list.top, width: L.list.right - L.list.left + 1, height: L.list.bottom - L.list.top + 1, border: "1px solid #000" }}
      >
        {here.slice(0, listRows).map((entry, i) => {
          const sel = i === selected;
          return (
            <div
              key={entry.name}
              className="absolute"
              style={{ left: 0, top: i * ROW_H, width: 201, height: ROW_H, background: sel ? "#000" : undefined, color: sel ? "#fff" : "#000" }}
              data-sound="press"
              onPointerDown={() => setSelected(i)}
              onDoubleClick={() => entry.kind !== "doc" && go([...path, entry.name])}
            >
              <RowIcon name={entry.kind === "disk" ? "disk" : entry.kind} left={entry.kind === "doc" ? 7 : 4} rowTop={0} invert={sel} />
              <Chicago style={{ left: 22, top: 0 }}>{entry.name}</Chicago>
            </div>
          );
        })}
        <div
          className="absolute"
          style={{ right: 0, top: 0, bottom: 0, width: 15, borderLeft: "1px solid #000", background: track }}
        >
          <ScrollArrow ink={arrowInk} flip={false} />
          <ScrollArrow ink={arrowInk} flip />
        </div>
      </div>

      {/* Current disk. */}
      <div className="absolute" style={{ left: L.list.right + 4, top: L.diskTop, width: L.w - L.list.right - 12, height: ROW_H }}>
        <RowIcon name={variant === "1987" ? "floppy" : "disk"} left={variant === "1987" ? 1 : 3} rowTop={0} />
        <Chicago style={{ left: variant === "1987" ? 17 : 22, top: 0 }}>{variant === "1987" ? "System Tools" : "Mac OS 7.0"}</Chicago>
      </div>

      {L.rows.map((b) => (
        <PushButton
          key={b.label}
          label={b.label}
          left={L.buttons.left}
          top={b.top}
          width={L.buttons.width}
          height={L.buttons.height}
          disabled={"disabled" in b ? b.disabled : false}
          gray={variant === "1991"}
          isDefault={"isDefault" in b ? b.isDefault : false}
          onClick={() => {
            const entry = here[selected];
            if (b.label === "Open" && entry && entry.kind !== "doc") go([...path, entry.name]);
            if (b.label === "Desktop") go(["Desktop"]);
          }}
        />
      ))}
      <div
        className="absolute"
        style={{
          left: L.separator.left,
          top: L.separator.top,
          width: L.separator.right - L.separator.left + 1,
          height: 1,
          backgroundImage:
            variant === "1987" ? "repeating-linear-gradient(to right, #000 0 1px, transparent 1px 2px)" : undefined,
          background: variant === "1991" ? "#808080" : undefined,
        }}
      />
    </div>
  );
}

function ScrollArrow({ ink, flip }: { ink: string; flip: boolean }) {
  return (
    <div
      className="absolute inset-x-0"
      style={{ top: flip ? undefined : 0, bottom: flip ? 0 : undefined, height: 16, background: "#fff", borderTop: flip ? "1px solid #000" : undefined, borderBottom: flip ? undefined : "1px solid #000" }}
    >
      <svg width={15} height={15} viewBox="0 0 15 15" shapeRendering="crispEdges" style={{ transform: flip ? "scaleY(-1)" : undefined }}>
        <path d="M7.5 2.5l5 5h-3v4h-4v-4h-3z" fill="#fff" stroke={ink} />
      </svg>
    </div>
  );
}

export function Mac1987Scene({ onHint }: SceneProps) {
  return <StandardFile variant="1987" onHint={onHint} />;
}

export function System7Scene({ onHint }: SceneProps) {
  return <StandardFile variant="1991" onHint={onHint} />;
}
