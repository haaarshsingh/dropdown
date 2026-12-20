import { useState, type CSSProperties } from "react";
import { DITHER_50, PixelArt, cursors, type Bitmap } from "../pixel";
import { useMenuTracking } from "../use-menu-tracking";
import { LISA_CHECK, LISA_GLYPHS, LISA_KEY_DIGITS, LISA_SPACE, lisaTextWidth } from "./lisa-font";
import type { SceneProps } from "./types";

/*
 * Apple Lisa, 1983 — the first pull-down menus, in Lisa Office System 1.0's
 * Calculator. Everything is measured from a native capture of that screen:
 * a 15-row white menu bar over a black rule; titles at x = 20, 116, 166, 237;
 * the pressed title inverts rows 1–14 with 10px of black either side; 15px
 * rows, text 14px in; 2px frame sides, 1px top/bottom; and the Lisa's shadow —
 * a band of 50% gray outlined in black (2 + 3 + 2px on the right, 1 + 2 + 1 on
 * the bottom). The Lisa's pixels were half again as tall as they were wide, so
 * the whole screen is drawn 1.5× taller than its pixel grid.
 */

const SCREEN_W = 448;
const SCREEN_H = 176;
/** Lisa pixels: 2 wide by 3 tall. */
const PIXEL_ASPECT = 1.5;
const BEZEL = 8;
export const LISA_1983_SIZE = {
  width: SCREEN_W + BEZEL * 2,
  height: Math.round(SCREEN_H * PIXEL_ASPECT) + BEZEL * 2,
};

const BAR_H = 16; // 15 white rows + the rule
const ROW_H = 15;
const TEXT_X = 14; // from the menu's inner left edge
const RIGHT_MARGIN = 5;
const SIDE = 2; // vertical frame sides

/* ─── Type ────────────────────────────────────────────────────────────────── */

/** Lisa system font text. The box is 11 rows: accent row, 8 cap rows, 2 descender rows. */
function LisaText({ text, style }: { text: string; style?: CSSProperties }) {
  const rects: { x: number; y: number; w: number }[] = [];
  let pen = 0;
  for (const ch of text) {
    if (ch === " ") {
      pen += LISA_SPACE;
      continue;
    }
    const g = LISA_GLYPHS[ch];
    if (!g) {
      pen += LISA_SPACE;
      continue;
    }
    g.rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        if (row[x] !== "#") {
          x++;
          continue;
        }
        let w = 1;
        while (row[x + w] === "#") w++;
        rects.push({ x: pen + x, y, w });
        x += w;
      }
    });
    pen += g.advance;
  }
  return (
    <svg
      aria-label={text}
      width={Math.max(pen, 1)}
      height={11}
      viewBox={`0 0 ${Math.max(pen, 1)} 11`}
      shapeRendering="crispEdges"
      style={{ display: "block", position: "absolute", ...style }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}

const dimmed: CSSProperties = {
  maskImage: DITHER_50,
  WebkitMaskImage: DITHER_50,
  maskSize: "2px 2px",
  WebkitMaskSize: "2px 2px",
};

/* ─── The Calculator ──────────────────────────────────────────────────────── */

type Mode = "rpn" | "four" | "adding";

interface Calc {
  mode: Mode;
  tape: boolean;
  registers: boolean;
  /** Digits after the decimal point; null = Floating Decimal. */
  places: number | null;
  display: number;
  pending: { op: string; value: number } | null;
  entering: string | null;
  tapeLines: string[];
  clipboard: number | null;
  undo: Omit<Calc, "undo"> | null;
}

function format(value: number, places: number | null) {
  const s =
    places === null
      ? String(Math.round(value * 1e6) / 1e6)
      : places === 0
        ? `${value.toFixed(0)}.`
        : value.toFixed(places);
  // An overflow locks the Lisa calculator with an error until CE/C.
  return lisaTextWidth(s) > DISPLAY_TEXT_W || !Number.isFinite(value) ? "Error" : s;
}

function snapshot(c: Calc): Omit<Calc, "undo"> {
  const copy: Partial<Calc> = { ...c };
  delete copy.undo;
  return copy as Omit<Calc, "undo">;
}

interface Item {
  label: string;
  enabled?: (c: Calc) => boolean;
  checked?: (c: Calc) => boolean;
  run?: (c: Calc) => Partial<Calc>;
}
type Row = Item | "-";

interface MenuDef {
  id: string;
  x: number;
  title: string;
  rows: Row[];
}

const withUndo = (fn: (c: Calc) => Partial<Calc>) => (c: Calc) => ({ ...fn(c), undo: snapshot(c) });

const FORMATS: Row[] = [null, 0, 1, 2, 3, 4].map((places) => ({
  label: places === null ? "Floating Decimal" : places === 0 ? "0." : `0.${"0".repeat(places)}`,
  checked: (c: Calc) => c.places === places,
  run: () => ({ places }),
}));

// Menus from the 1983 Lisa Owner's Guide (Calculator section) and the capture
// of its Customize menu.
const MENUS: MenuDef[] = [
  {
    id: "file",
    x: 20,
    title: "File/Print",
    rows: [{ label: "Set Aside Everything" }, { label: "Set Aside \"Calculator\"" }],
  },
  {
    id: "edit",
    x: 116,
    title: "Edit",
    rows: [
      {
        label: "Undo Last Change",
        enabled: (c) => c.undo !== null,
        run: (c) => ({ ...c.undo!, undo: snapshot(c) }),
      },
      "-",
      { label: "Cut", run: withUndo((c) => ({ clipboard: c.display, display: 0, entering: null })) },
      { label: "Copy", run: (c) => ({ clipboard: c.display }) },
      {
        label: "Paste",
        enabled: (c) => c.clipboard !== null,
        run: withUndo((c) => ({ display: c.clipboard ?? 0, entering: null })),
      },
      "-",
      { label: "Clear All", run: withUndo(() => ({ display: 0, pending: null, entering: null })) },
      { label: "Clear Tape", enabled: (c) => c.tape, run: withUndo(() => ({ tapeLines: [] })) },
    ],
  },
  { id: "format", x: 166, title: "Format", rows: FORMATS },
  {
    id: "customize",
    x: 237,
    title: "Customize",
    rows: [
      { label: "Reverse Polish", checked: (c) => c.mode === "rpn", run: () => ({ mode: "rpn" }) },
      { label: "Four Function", checked: (c) => c.mode === "four", run: () => ({ mode: "four" }) },
      { label: "Adding Machine", checked: (c) => c.mode === "adding", run: () => ({ mode: "adding" }) },
      "-",
      { label: "Show Tape", checked: (c) => c.tape, run: () => ({ tape: true }) },
      { label: "Hide Tape", checked: (c) => !c.tape, run: () => ({ tape: false }) },
      {
        label: "Advance Tape",
        enabled: (c) => c.tape,
        run: (c) => ({ tapeLines: [...c.tapeLines, ""].slice(-7) }),
      },
      "-",
      { label: "Show Registers", checked: (c) => c.registers, run: () => ({ registers: true }) },
      { label: "Hide Registers", checked: (c) => !c.registers, run: () => ({ registers: false }) },
    ],
  },
];

const byId = new Map(MENUS.map((m) => [m.id, m]));

function titleRect(def: MenuDef) {
  return { left: def.x - 10, width: 10 + lisaTextWidth(def.title) + 7 };
}

function innerWidth(def: MenuDef) {
  return TEXT_X + Math.max(...def.rows.map((r) => (r === "-" ? 0 : lisaTextWidth(r.label)))) + RIGHT_MARGIN;
}

function isEnabled(row: Row, c: Calc) {
  return row !== "-" && (row.enabled ? row.enabled(c) : true);
}

/* ─── Screen furniture ────────────────────────────────────────────────────── */

/** The Lisa's screen corners, measured: 9/6/4/3/2/1 px. */
const CORNER: Bitmap = ["#########", "######...", "####.....", "###......", "##.......", "#........"];

function Corners() {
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

const OPS: Record<string, Bitmap> = {
  "+": ["..##..", "..##..", "######", "######", "..##..", "..##.."],
  "-": ["......", "......", "######", "######", "......", "......"],
  x: ["##..##", ".####.", "..##..", ".####.", "##..##"],
  "/": ["..##..", "......", "######", "......", "..##.."],
  "=": ["######", "......", "......", "######"],
  "%": ["##...#", "##..#.", "...#..", "..#...", ".#..##", "#...##"],
  ".": ["##", "##"],
};

const KEYS: { label: string; col: number; row: number; span?: number }[] = [
  { label: "C", col: 0, row: 0 },
  { label: "-", col: 1, row: 0 },
  { label: "+", col: 2, row: 0 },
  { label: "x", col: 3, row: 0 },
  { label: "7", col: 0, row: 1 },
  { label: "8", col: 1, row: 1 },
  { label: "9", col: 2, row: 1 },
  { label: "/", col: 3, row: 1 },
  { label: "4", col: 0, row: 2 },
  { label: "5", col: 1, row: 2 },
  { label: "6", col: 2, row: 2 },
  { label: "%", col: 3, row: 2 },
  { label: "1", col: 0, row: 3 },
  { label: "2", col: 1, row: 3 },
  { label: "3", col: 2, row: 3 },
  { label: "=", col: 3, row: 3 },
  { label: "0", col: 0, row: 4, span: 2 },
  { label: ".", col: 2, row: 4 },
];

function KeyLegend({ label }: { label: string }) {
  if (label === "C") return <LisaText text="C" style={{ left: 0, top: -1 }} />;
  const bitmap = LISA_KEY_DIGITS[label] ?? OPS[label];
  return <PixelArt rows={bitmap} />;
}

const WIN = { left: 300, top: 32, width: 136, height: 132 };
/** The display well: 124px wide, digits right-aligned 4px from its inner edge. */
const DISPLAY = { left: 6, width: 124 };
const DISPLAY_TEXT_W = DISPLAY.width - 2 - 4 - 2;

function CalculatorWindow({ calc, onKey }: { calc: Calc; onKey: (label: string) => void }) {
  const [down, setDown] = useState<string | null>(null);
  const shown = calc.entering ?? format(calc.display, calc.places);
  const shownWidth = lisaTextWidth(shown);
  return (
    <div className="absolute" style={WIN}>
      {/* A one-pixel frame with a solid two-pixel drop shadow. */}
      <div className="absolute bg-black" style={{ left: 2, top: 2, right: -2, bottom: -2 }} />
      <div className="absolute inset-0 bg-white" style={{ border: "1px solid #000" }} />
      {/* Active title bar: solid black, the title reversed out of it. */}
      <div className="absolute inset-x-0 top-0 bg-black text-white" style={{ height: 16 }}>
        <div className="absolute bg-white" style={{ left: 6, top: 3, width: 10, height: 10 }}>
          <div className="absolute bg-black" style={{ left: 2, top: 2, width: 6, height: 2 }} />
          <div className="absolute" style={{ left: 2, top: 5, width: 6, height: 3, backgroundImage: DITHER_50, backgroundSize: "2px 2px" }} />
        </div>
        <LisaText text="Calculator" style={{ left: 22, top: 2 }} />
      </div>

      {/* Display. */}
      <div className="absolute" style={{ left: DISPLAY.left, top: 22, width: DISPLAY.width, height: 16, border: "1px solid #000" }}>
        {/* The last glyph's advance carries 2px of trailing space. */}
        <LisaText text={shown} style={{ left: DISPLAY.width - 2 - 4 - shownWidth + 2, top: 2 }} />
      </div>
      {calc.registers && (
        <div
          className="absolute"
          style={{ left: DISPLAY.left, top: 40, width: DISPLAY.width, height: 2, backgroundImage: DITHER_50, backgroundSize: "2px 2px" }}
        />
      )}

      {/* Keys: rounded, with a heavier bottom-right edge; they invert while pressed. */}
      {KEYS.map((k) => {
        const w = k.span ? 26 * k.span + 4 * (k.span - 1) : 26;
        const pressed = down === k.label;
        const legend = k.label === "C" ? 7 : (LISA_KEY_DIGITS[k.label]?.[0].length ?? OPS[k.label][0].length);
        const legendH = k.label === "C" ? 9 : (LISA_KEY_DIGITS[k.label]?.length ?? OPS[k.label].length);
        return (
          <div
            key={k.label}
            role="button"
            className="absolute"
            style={{ left: 8 + k.col * 30, top: 46 + k.row * 17, width: w, height: 14 }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDown(k.label);
            }}
            onPointerUp={() => {
              if (down === k.label) onKey(k.label);
              setDown(null);
            }}
            onPointerCancel={() => setDown(null)}
          >
            <div
              className="absolute inset-0"
              style={{
                borderRadius: 4,
                border: "1px solid #000",
                borderRightWidth: 2,
                borderBottomWidth: 2,
                background: pressed ? "#000" : "#fff",
                color: pressed ? "#fff" : "#000",
              }}
            >
              <div
                className="absolute"
                style={{ left: Math.floor((w - 3 - legend) / 2), top: Math.floor((14 - 3 - legendH) / 2) }}
              >
                <KeyLegend label={k.label} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The transaction tape, when Customize › Show Tape is on. */
function Tape({ lines }: { lines: string[] }) {
  return (
    <div className="absolute" style={{ left: 214, top: 44, width: 78, height: 110 }}>
      <div className="absolute bg-black" style={{ left: 2, top: 2, right: -2, bottom: -2 }} />
      <div className="absolute inset-0 overflow-hidden bg-white" style={{ border: "1px solid #000" }}>
        {lines.slice(-7).map((line, i) => (
          <LisaText key={i} text={line} style={{ left: 76 - 6 - lisaTextWidth(line), top: 4 + i * 15 }} />
        ))}
      </div>
    </div>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

const START: Calc = {
  mode: "four",
  tape: false,
  registers: false,
  places: null,
  display: 8008153,
  pending: null,
  entering: null,
  tapeLines: ["8008153"],
  clipboard: null,
  undo: null,
};

function press(c: Calc, label: string): Calc {
  const current = c.entering !== null ? Number(c.entering) : c.display;
  if (/^[0-9]$/.test(label) || label === ".") {
    const base = c.entering ?? "";
    if (label === "." && base.includes(".")) return c;
    const next = (base === "0" && label !== "." ? "" : base) + label;
    return next.length > 11 ? c : { ...c, entering: next === "." ? "0." : next };
  }
  if (label === "C") {
    return c.entering !== null ? { ...c, entering: null, display: 0 } : { ...c, display: 0, pending: null };
  }
  const apply = (a: number, op: string, b: number) =>
    op === "+" ? a + b : op === "-" ? a - b : op === "x" ? a * b : op === "/" ? (b === 0 ? a : a / b) : b;
  const settled = c.pending && c.entering !== null ? apply(c.pending.value, c.pending.op, current) : current;
  const line = format(settled, c.places);
  if (label === "=" || label === "%") {
    const result = label === "%" && c.pending ? apply(c.pending.value, c.pending.op, (c.pending.value * current) / 100) : settled;
    return { ...c, display: result, pending: null, entering: null, tapeLines: [...c.tapeLines, format(result, c.places)].slice(-12) };
  }
  return { ...c, display: settled, pending: { op: label, value: settled }, entering: null, tapeLines: [...c.tapeLines, line].slice(-12) };
}

export function Lisa1983Scene({ onHint }: SceneProps) {
  const [calc, setCalc] = useState<Calc>(START);
  const rowAt = (menu: string, index: number) => byId.get(menu)!.rows[index];

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps } = useMenuTracking<HTMLDivElement>({
    sticky: false,
    titleHold: 100,
    isEnabled: (menu, index) => isEnabled(rowAt(menu, index), calc),
    onChoose: (menu, index) => {
      const row = rowAt(menu, index);
      if (row === "-" || !row.run) return;
      setCalc((c) => ({ ...c, ...row.run!(c) }));
    },
    onQuickRelease: () => onHint("Hold the button down. Click-to-stay came in Mac OS 8."),
  });

  const inverted = state.menu ?? state.heldTitle;

  return (
    <div
      className="relative bg-black select-none"
      style={{ ...LISA_1983_SIZE, padding: BEZEL, borderRadius: 12, cursor: cursors.mac }}
    >
      {/* The pixel grid, then stretched to the Lisa's tall pixels. */}
      <div style={{ width: SCREEN_W, height: Math.round(SCREEN_H * PIXEL_ASPECT) }}>
        <div
          ref={rootRef}
          className="relative overflow-hidden"
          style={{
            width: SCREEN_W,
            height: SCREEN_H,
            transform: `scaleY(${PIXEL_ASPECT})`,
            transformOrigin: "0 0",
            backgroundColor: "#fff",
            backgroundImage: DITHER_50,
            backgroundSize: "2px 2px",
          }}
        >
          {calc.tape && <Tape lines={calc.tapeLines} />}
          <CalculatorWindow calc={calc} onKey={(label) => setCalc((c) => press(c, label))} />

          {/* Menu bar. */}
          <div className="absolute inset-x-0 top-0 z-10 bg-white" style={{ height: BAR_H - 1 }}>
            {MENUS.map((def) => {
              const rect = titleRect(def);
              const on = inverted === def.id;
              return (
                <div
                  key={def.id}
                  {...triggerProps(def.id)}
                  className="absolute top-0 touch-none"
                  style={{ left: rect.left, width: rect.width, height: BAR_H - 1, color: on ? "#fff" : "#000" }}
                >
                  {on && <div className="absolute inset-x-0 bg-black" style={{ top: 1, height: 14 }} />}
                  <LisaText text={def.title} style={{ left: 10, top: 3 }} />
                </div>
              );
            })}
          </div>
          <div className="absolute inset-x-0 z-10 bg-black" style={{ top: BAR_H - 1, height: 1 }} />

          {state.menu && (
            <LisaMenu def={byId.get(state.menu)!} calc={calc} menuProps={menuProps} itemProps={itemProps} isLit={isLit} />
          )}

          <Corners />
        </div>
      </div>
    </div>
  );
}

type Tracking = ReturnType<typeof useMenuTracking<HTMLDivElement>>;

function LisaMenu({
  def,
  calc,
  menuProps,
  itemProps,
  isLit,
}: {
  def: MenuDef;
  calc: Calc;
  menuProps: Tracking["menuProps"];
  itemProps: Tracking["itemProps"];
  isLit: Tracking["isLit"];
}) {
  const inner = innerWidth(def);
  const left = titleRect(def).left;
  const height = def.rows.length * ROW_H;
  const frameW = inner + SIDE * 2;
  const dither = { backgroundColor: "#fff", backgroundImage: DITHER_50, backgroundSize: "2px 2px" };
  return (
    <div
      {...menuProps(def.id)}
      onMouseDown={(e) => e.preventDefault()}
      className="absolute z-20 touch-none"
      style={{ left, top: BAR_H, width: frameW + 5, height: height + 4 }}
    >
      {/* Shadow band: 50% gray outlined in black, 3px + 2px on the right, 2 + 1 rows below. */}
      <div className="absolute" style={{ left: frameW, top: 0, width: 3, height: height + 3, ...dither }} />
      <div className="absolute bg-black" style={{ left: frameW + 3, top: 0, width: 2, height: height + 4 }} />
      <div className="absolute" style={{ left: 7, top: height + 1, width: frameW - 7, height: 2, ...dither }} />
      <div className="absolute bg-black" style={{ left: 5, top: height + 1, width: 2, height: 2 }} />
      <div className="absolute bg-black" style={{ left: 5, top: height + 3, width: frameW, height: 1 }} />

      {/* The menu itself: 2px sides, 1px bottom; the bar's rule is its top. */}
      <div
        className="absolute bg-white"
        style={{ left: 0, top: 0, width: frameW, height: height + 1, borderLeft: "2px solid #000", borderRight: "2px solid #000", borderBottom: "1px solid #000" }}
      >
        {def.rows.map((row, i) => {
          if (row === "-") {
            return (
              <div key={i} {...itemProps(i, true)} className="absolute inset-x-0" style={{ top: i * ROW_H, height: ROW_H }}>
                <div
                  className="absolute inset-x-0"
                  style={{ top: 7, height: 1, backgroundImage: "repeating-linear-gradient(to right, transparent 0 1px, #000 1px 2px)" }}
                />
              </div>
            );
          }
          const enabled = isEnabled(row, calc);
          const lit = isLit(def.id, i);
          return (
            <div
              key={i}
              {...itemProps(i, !enabled)}
              className="absolute inset-x-0"
              style={{ top: i * ROW_H, height: ROW_H, background: lit ? "#000" : undefined, color: lit ? "#fff" : "#000" }}
            >
              <div className="absolute inset-0" style={enabled ? undefined : dimmed}>
                {row.checked?.(calc) && <PixelArt rows={LISA_CHECK} style={{ position: "absolute", left: 1, top: 3 }} />}
                <LisaText text={row.label} style={{ left: TEXT_X, top: 2 }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
