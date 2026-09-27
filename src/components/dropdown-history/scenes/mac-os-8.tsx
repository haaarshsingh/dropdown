import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { textWidth } from "../font-metrics";
import { CHECK_MARK, PixelArt, cursors, type Bitmap } from "../pixel";
import { useMenuTracking } from "../use-menu-tracking";
import type { SceneProps } from "./types";

/*
 * Mac OS 8.0, July 1997 — the Desktop Pictures control panel, Picture pane.
 *
 * Geometry comes from a 1:1 capture of the 8.0 panel (GUIdebook) and Apple's
 * Mac OS 8 Human Interface Guidelines (Sept 1997): the Platinum frame with its
 * ridged title bar, 54×40 bevel buttons, a mini desktop drawn at a third of a
 * 640×480 screen, and the 19px pop-up menu button — gray face, black outline,
 * white/#AAA bevel and a raised box holding an up and a down arrow, because
 * the list can open above the button as well as below it.
 *
 * The menu is the Platinum MDEF: #DDD face, black frame, white/#999 inner
 * bevel, a hard #222 shadow, and a #333399 highlight that tints the bevel
 * #6666CC/#000088 where it crosses it. Rows with icons are 18px, text rows 16.
 * The positions, their order and (redrawn) icons follow Macworld, Dec 1997.
 *
 * New in Mac OS 8: sticky menus. A click shorter than the double-click
 * interval leaves the menu open (it gives up after 15 seconds); press, drag
 * and release still works. Choosing blinks the item, then the menu vanishes,
 * and the mini desktop re-lays out the picture.
 */

const WIN_W = 442; // outer frame including the 1px outline; +1 for the shadow
const WIN_H = 368;

/* ─── Palette ─────────────────────────────────────────────────────────────── */

const BLACK = "#000000";
const WHITE = "#FFFFFF";
const FRAME = "#CCCCCC";
const FACE = "#DDDDDD";
const PLACARD_SHADOW = "#ADADAD";
const PLACARD_CORNER = "#DEDEDE";
/** Menu highlight for the default Lavender accent, and the bevel it tints. */
const HILITE = "#333399";
const HILITE_LIGHT = "#6666CC";
const HILITE_DARK = "#000088";

/* ─── Type ────────────────────────────────────────────────────────────────── */

const pixelType: CSSProperties = {
  WebkitFontSmoothing: "none",
  fontKerning: "none",
  fontVariantLigatures: "none",
  letterSpacing: 0,
  whiteSpace: "pre",
};

/**
 * Chicago 12 (standing in for Charcoal, which 8.0 used by default; Chicago was
 * the other System Font choice). A 15px line box puts the baseline 12px down.
 */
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
        position: "absolute",
        ...style,
      }}
    >
      {children}
    </span>
  );
}

/* ─── Crisp rectangles ────────────────────────────────────────────────────── */

type Rect = readonly [x: number, y: number, w: number, h: number, fill: string];

function Rects({
  rects,
  width,
  height,
  style,
}: {
  rects: readonly Rect[];
  width: number;
  height: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      aria-hidden
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      style={{ position: "absolute", left: 0, top: 0, display: "block", ...style }}
    >
      {rects.map(([x, y, w, h, fill], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
      ))}
    </svg>
  );
}

/* ─── Bitmaps transcribed 1:1 from the 8.0 capture ───────────────────────── */

const CLOSE_BOX: Bitmap = [
  "aaaaaaaaaaaab",
  "accccccccccco",
  "acobbbbbbbbco",
  "acbddeeffbaco",
  "acbdeeffbbaco",
  "acbeeffbbgaco",
  "acbeffbbggaco",
  "acbffbbgghaco",
  "acbfbbgghhaco",
  "acbbbgghhoaco",
  "acbaaaaaaaaco",
  "accccccccccco",
  "boooooooooooo",
];
const CLOSE_BOX_COLORS = { a: "#888888", b: "#CCCCCC", c: "#222222", d: "#999999", e: "#AAAAAA", f: "#BBBBBB", g: "#DDDDDD", h: "#EEEEEE" };

const ZOOM_BOX: Bitmap = [
  "aaaaaaaaaaaab",
  "accccccccccco",
  "acobbbbcbbbco",
  "acbddeecfbaco",
  "acbdeefcbbaco",
  "acbeeffcbgaco",
  "acbeffbcggaco",
  "acccccccghaco",
  "acbfbbgghhaco",
  "acbbbgghhoaco",
  "acbaaaaaaaaco",
  "accccccccccco",
  "boooooooooooo",
];
const ZOOM_BOX_COLORS = { a: "#888888", b: "#CCCCCC", c: "#222222", d: "#999999", e: "#AAAAAA", f: "#BBBBBB", g: "#DDDDDD", h: "#EEEEEE" };

const COLLAPSE_BOX: Bitmap = [
  "aaaaaaaaaaaab",
  "accccccccccco",
  "acobbbbbbbbco",
  "acbddeeffbaco",
  "acbdeeffbbaco",
  "accccccccccco",
  "acbeffbbggaco",
  "accccccccccco",
  "acbfbbgghhaco",
  "acbbbgghhoaco",
  "acbaaaaaaaaco",
  "accccccccccco",
  "boooooooooooo",
];
const COLLAPSE_BOX_COLORS = { a: "#888888", b: "#CCCCCC", c: "#222222", d: "#999999", e: "#AAAAAA", f: "#BBBBBB", g: "#DDDDDD", h: "#EEEEEE" };

const HELP_BUTTON: Bitmap = [
  "aaaaaaaaaaaaaaaaaaaab",
  "accccccccccccccccccde",
  "acoooooooooooooooocfe",
  "acocghiiiiiiiiihgcjfe",
  "acoghihklm##lghihgjfe",
  "aconihd#phm##lghinjfe",
  "aconik###gol##phinjfe",
  "aconihf#lool##phinjfe",
  "aconihhgoog##lhhinjfe",
  "acoghihhonm#lghihgjfe",
  "acokghihhc#fghihgkjfe",
  "acockghihklghihgkcjfe",
  "acocckghicdhihgkccjfe",
  "acoccckdfl#lfdkcccjfe",
  "acocccckcgngckccccjfe",
  "acocccccfm#mfcccccjfe",
  "acoccccccl#lccccccjfe",
  "accjjjjjjjjjjjjjjjjfe",
  "adffffffffffffffffffe",
  "beeeeeeeeeeeeeeeeeeee",
];
const HELP_BUTTON_COLORS = { a: "#666666", b: "#555555", c: "#CCCCCC", d: "#AAAAAA", e: "#333333", f: "#777777", g: "#DDDDDD", h: "#FFFFCC", i: "#FFFF00", j: "#999999", k: "#BBBBBB", l: "#444444", m: "#222222", n: "#EEEEEE", p: "#888888" };

const GROW_BOX: Bitmap = [
  "################oaa",
  "#ooooooooooooooooaa",
  "#oaaaaaaaaaaaaaaaaa",
  "#oaaaaaaaaaaaaaaaaa",
  "#oaaaaaaaooaaaaaaaa",
  "#oaaaaaaoabaaaaaaaa",
  "#oaaaaaoabaooaaaaaa",
  "#oaaaaoabaoabaaaaaa",
  "#oaaaoabaoabaooaaaa",
  "#oaaoabaoabaoabaaaa",
  "#oaacbaoabaoabaaaaa",
  "#oaaaaoabaoabaaaaaa",
  "#oaaaacbaoabaaaaaaa",
  "#oaaaaaaoabaaaaaaaa",
  "#oaaaaaacbaaaaaaaaa",
  "#oaaaaaaaaaaaaaaaaa",
  "ooaaaaaaaaaaaaaaaaa",
  "aaaaaaaaaaaaaaaaaaa",
  "aaaaaaaaaaaaaaaaaaa",
];
const GROW_BOX_COLORS = { a: "#CCCCCC", b: "#777777", c: "#AAAAAA" };

const PATTERN_ICON: Bitmap = [
  "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaab",
  "a#############################c",
  "a#deddeddeddeddeddeddeddeddef#c",
  "a#ddgddgddgddgddgddgddgddgddg#c",
  "a#ehiehiehiehiehiehiehiehiehi#c",
  "a#deddeddeddeddeddeddeddeddef#c",
  "a#ddgddgddgddgddgddgddgddgddg#c",
  "a#ehiehiehiehiehiehiehiehiehi#c",
  "a#deddeddeddeddeddeddeddeddef#c",
  "a#ddgddgddgddgddgddgddgddgddg#c",
  "a#ehiehiehiehiehiehiehiehiehi#c",
  "a#deddeddeddeddeddeddeddeddef#c",
  "a#ddgddgddgddgddgddgddgddgddg#c",
  "a#ehiehiehiehiehiehiehiehiehi#c",
  "a#deddeddeddeddeddeddeddeddef#c",
  "a#ddgddgddgddgddgddgddgddgddg#c",
  "a#ehiehiehiehiehiehiehiehiehi#c",
  "a#deddeddeddeddeddeddeddeddef#c",
  "a#ddgddgddgddgddgddgddgddgddg#c",
  "a#ehiehiehiehiehiehiehiehiehi#c",
  "a#deddeddeddeddeddeddeddeddef#c",
  "a#ddgddgddgddgddgddgddgddgddg#c",
  "a#############################c",
  "bcccccccccccccccccccccccccccccc",
];
const PATTERN_ICON_COLORS = { a: "#444444", b: "#555555", c: "#888888", d: "#6666CC", e: "#003366", f: "#6666FF", g: "#330099", h: "#66FFFF", i: "#9999FF" };

const PICTURE_ICON: Bitmap = [
  "################################",
  "#abbbbbbbbcaabbbbbbabaaaaaaaaaa#",
  "#aaaaaaaaabbbaaaaaabdbdddeedfgg#",
  "#eeheefffiijkehfeffflfmfnfninnn#",
  "#epdeqfdheffgffffqfnrsjfqftfngf#",
  "#ddebabbcbkuffhfqffiegsfnfnnini#",
  "#bdvdddddbdeqkinfwnikvxhfiqniif#",
  "#bdcbdbdudubenkqijskqefpfskjiyh#",
  "#bdbdbbzddxdepeAnBgpCfqfnkifyff#",
  "#bdbdzbbudAeyehfnqfnwnnnwffmffq#",
  "#bbdbbddddudepflffwnBDBBnwnnwnf#",
  "#cbbdbdAdpeflfnkwBkkkEFkkkkkkkk#",
  "#bdGdbzdAefqffwBkkkEjHIFkkkkkBk#",
  "#bdcacbbdbbvdyeqnBkEIIIJEkkDkBk#",
  "#GvdeyepelffwnnnDkBEJIHjkkkkBKB#",
  "#aabpfqfnnwnnnEfGkkkFJEmLaqkkkk#",
  "#ab#anf###bhGbp#aGhfylpvbaaaun##",
  "#aba#eLaaaaab#aabaa#adbbbbb#a#a#",
  "################################",
  "#cddddddddMMMMMeMMeeMeeeeeeeMeM#",
  "#MMMMMMMeeNeNNONONOfPkPgQRQgQNg#",
  "################################",
];
const PICTURE_ICON_COLORS = { A: "#550000", B: "#FF3333", C: "#990033", D: "#FF3300", E: "#FF6600", F: "#FF9900", G: "#220000", H: "#FFFF33", I: "#FFFF99", J: "#FFCC66", K: "#CC6600", L: "#110000", M: "#333333", N: "#666633", O: "#222222", P: "#CC6666", Q: "#2A2A2A", R: "#996666", a: "#000011", b: "#080808", c: "#000022", d: "#111111", e: "#663333", f: "#993333", g: "#996633", h: "#663300", i: "#CC6633", j: "#FF9933", k: "#7F190C", l: "#880000", m: "#AA0000", n: "#CC3333", p: "#770000", q: "#993300", r: "#CC9933", s: "#FFCC33", t: "#996600", u: "#440000", v: "#330000", w: "#CC3300", x: "#660033", y: "#660000", z: "#330033" };

const LOGO_EMBOSS: Bitmap = [
  "..............................................................L...........................................",
  "............................................................LL............................................",
  "...........................................................LL.DDD.........................................",
  "..........................................................LLLDDD..........................................",
  ".........................................................LLLDDD...........................................",
  "........................................................LLLDDD............................................",
  "........................................................LL.DD.............................................",
  ".......................................................LLLDDD.............................................",
  "........................LLLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLL.DDLLLLLLLL..L.LLLLLL.LLL........................",
  "........................LL.LLL.LLL.LLLLLLLLLLLLLLLLLLLLL.DD..LLLLLLLL.LL.LLLLL.LL.D.......................",
  "........................LL............................L.DDD......................DD.......................",
  "........................LL...........................LLDDD.......................DD.......................",
  "........................LL..........................LL.DD........................DD.......................",
  "........................LL..........................LLDDD........................DD.......................",
  "........................LL............LLLDD........LL.DD......LLLDD..............DD.......................",
  "........................LL............LL.DD.......LLLDDD......LL.DD..............DD.......................",
  "........................LL............LL.DD.......LL.DD.......LL.DD..............DD.......................",
  "........................LL............LL.DD.......L.DDD.......LL.DD..............DD.......................",
  "........................L.............LL.DD......LL.DD........LL.DD..............DD.......................",
  "........................LL............LL.DD.....LL..DD........LL.DD..............DD.......................",
  "........................LL............LL.DD.....LL.DDD........LL.DD..............DD.......................",
  "........................LL............LL.DD.....LL.DD.........LL.DD..............DD.......................",
  "........................LL............LLDDD.....L..DD.........LL.DD..............DD.......................",
  "........................LL.....................LL.DDD............................DD.......................",
  "........................LL.....................LL..D.............................DD.......................",
  "........................LL.....................LLDDD.............................DD.......................",
  "........................LL....................LL.DDD.............................DD.......................",
  "........................LL....................LL.DD..............................DD.......................",
  "........................LL....................LL.DD..............................DD.......................",
  "........................LL....................LLDDD..............................DD.......................",
  "........................LL....................LL.DD..............................DD.......................",
  "........................LL....................LLDDD..............................DD.......................",
  "........................LL....................L..D.LLLLLLL.......................DD.......................",
  "........................LL...................LL.L.LLLLLLLLL.D....................DD.......................",
  "........................LL....................LLDDDDDDDDDDDD.....................DD.......................",
  "........................LL.....................DDDDDDDDDDDDDD....................DD.......................",
  "........................LL..............................L.DDD....................DD.......................",
  "........................L...............................LLDD.....................DD.......................",
  "........................LL........LL....................L.DD.....................DD.......................",
  "........................L........DDLLL..................L.DD..........LL.L.......DD.......................",
  "........................LL........DD.LLL................LDDD........LL..DD.......DD.......................",
  "........................LL.........DDD..LLLL............LDDD....LLLL...DDD.......DD.......................",
  "........................LL...........DDD..LLLLLLLL.....LLDD..LLLL....DDD.........DD.......................",
  "........................L..............DDDDD....LLLLLLLLLDDD...DD.DDDD...........DD.......................",
  "........................LL.................DDDD........LLDDDDDDDDD...............DD.......................",
  "........................LL......................DDDDDDDL.DDDDD...................DD.......................",
  "........................LL.............................LLDDD.....................DD.......................",
  "........................LL.............................LLDDD.....................DD.......................",
  "........................L..............................LLDDD.....................DD.......................",
  "........................LL.............................LLDDD.....................DD.......................",
  "........................L..............................LL.DD.....................DD.......................",
  "........................LL.............................LL.DD.....................DD.......................",
  "........................LL..............................LLDD.....................DD.......................",
  ".........................LDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDLLDDDDDDDDDDDDDDDDDDDDDDDDD.......................",
  "............................DDDDDDDDDDDDDDDDDDDDDDDDDDDD.LLDDDDDDDDDDDDDDDDDDDDDDDD.......................",
  ".........................................................LLDDD............................................",
  ".........................................................LL.DD............................................",
  "..........................................................L.DDD...........................................",
  "..........................................................LL.DD...........................................",
  "...........................................................LLDDD..........................................",
  "...........................................................LL.DD..........................................",
  ".............................................................L.D..........................................",
  "..........................................................................................................",
  "..........................................................................................................",
  "..........................................................................................................",
  "..........................................................................................................",
  "..........................................................................................................",
  "..........................................................................LLLLL.................LLL.......",
  "..LLLL...............LLLL.L.............................................LLLLLLLLL.............LLL.LLLL....",
  ".LLLLDDD............LLL.DDDD...........................................LL..D.DD..DD.........LL.D.DDLLDDD..",
  "....L.DDD...........LLDDDDDD.........................................LL.DDD......LDDD.......L.DD.....LDD..",
  "...LLL.DD..........LL..DDD..........................................LLLDDD........LDD......L.DD......LD...",
  "...LLL.DDD..........LL.DD..........................................LL.DD..........LL.DD...LLDDD.......LDD.",
  "...LLL..DD........LLL..DD.........................................LLLDDD...........L.DD...LLDD........LDD.",
  "...LL.LLDD........LLDL.DDD........................................LL..D............LL.DD..L.DDD...........",
  "...LLDLLDDD.......L.DL.DD.........LL.............LL.LL...........LL..DD.............L..D..LLDDD...........",
  "...LLD.L.DD......LLDDL.DDD......LLLLLL..........LL.DDLL..........LL.DD.............LL..DD..LLDDD..........",
  "...LLD.L.DDD.....L.D.L.DDD.....L.DDDDL.DD.....LL.DDDDDLLD.......LL..DD..............LL.DD..LL.DDD.........",
  "...L.D.LLDDD.....L.DLLLDD....LL.DDD.LLDDDD....L.DDD...LDDDD.....LL..DD..............LL.DDD...LL.D.........",
  "...LLDDL..DD....LLDDLL.DDD..LL.DDD...LLDDD..LLLDDD.....LDDD.....LL..DD..............LL..DD.....L..DD......",
  "...LLDDLL.DDD...L.DDLL.DDD..LLDDD...LLL.DD...LDDD......LDDD.....LL..DD..............LL.DDD.......L..D.....",
  "...L.DD.LLDDD..LL.DDLLLDD..LLLDDD...LLLDDD.LLLDD........DD......LL.DDD..............LL.DDD.........L.DD...",
  "...L.DD.LL.DD..LLDD.LLLDDD...DDD.....LLDDD.LL.DD................LL..DD..............LL.DDD..........L.DD..",
  "...L.DD.LL.DDD.LLDD.LL.DDD..........LLLDDD.LLDDD................LL.DDD..............LL.DDD..........LL.DD.",
  "..L..DD..LLDDDLL.D..LLLDDD.........LLLLDDD.LLDDD................L...DD..............LL..DD...........L.DD.",
  "...L.DD..LL.DDLLDD..LLLDDD........LL.L.DDD.LLDDD................LL..DD..............LL.DDD...........LLDD.",
  "...LDDD...L.DDL.DD..LL.DDD......LL.DDLLDDD.L.DDD.................L...D..............LL.DD............LLDDD",
  "..LLDDD...LLDDL.DD..LLLDDD....LLLDDD.LLDDD.LLDDD.................LL.DD.............LL..DD............LLDDD",
  "...LDDD...LLDDDDD...LLLDDD...LLLDDD.L.LDD.LLLDDD..................L.DD.............LL.DDDL.D.........LL.DD",
  "..LLDDD...LL.DDDD...LLLDD...LL.DD....LLDDD.LLDDD..................L..DD...........LLL.DD.LL.D........LLDDD",
  "..LLDDD....L.DDDD...LLLDDD..LL.DD...LLLDD..LLDDD...................L.DD...........LL.DDD.LLDD........LLDDD",
  "..LLDDD....LL.DD....LLLDDD..LLDDD...LL.DDD..L.DDD..................LL..D..........LL.DD...L.D.......LL.DD.",
  "..LLDDD.....L.DD....LLLDDD.LLLDD...LLL.DDD..LL.DD.......LL...........L.DD.......LLL.DD....L.D.......L..DD.",
  ".LLLDDD.....L.DD..L.LLLDDDL..L.DDLLL.DD.DD.DDLLDDD...LLLLDD...........L.DD......L..DDD....LLDD.....LL.DD..",
  "LLL.DDDDD...LLD..LLL..DDDDDDLL.....DDDL.DDDDD.LLDDLLLL.DDD.............LL..LLLLL.DDDD......LLDDLLLL.DDD...",
  "DDDDDDDDDD.........DDDDDDDDDDL.DDDDDD...DD.D....LDDDDDDDD................D..DDDDDDD.........LDDDDDDDDD....",
  "................................D.D.....DD........DDDD.....................DDDDDD..............DD.D.......",
];

/*
 * The four position icons, redrawn from Macworld's halftone of the menu: a
 * little monitor showing a sunset picture tiled, centered, scaled or stretched.
 * (Not pixel-exact: only a printed halftone of them was at hand.)
 */
function monitorIcon(screen: readonly string[]): Bitmap {
  return [
    ".##############.",
    "#oggggggggggggd#",
    "#g############d#",
    ...screen.map((row) => `#g#${row}#d#`),
    "#g############d#",
    "#dddddddddddddd#",
    ".##############.",
    "......####......",
    "....########....",
  ];
}

const ICON_COLORS = { g: FRAME, d: "#888888", r: "#CC3333", y: "#FFCC33", k: "#663333" };

const TILE_ICON = monitorIcon(["rryr#rryr#", "kkkk#kkkk#", "##########", "rryr#rryr#", "kkkk#kkkk#", "##########"]);
const CENTER_ICON = monitorIcon(["##########", "##########", "###rryr###", "###kkkk###", "##########", "##########"]);
const SCALE_ICON = monitorIcon(["##########", "rrrrrryrrr", "rrrrrrrrrr", "rrrrrrrrrr", "kkkkkkkkkk", "##########"]);
const FILL_ICON = monitorIcon(["rrrrrryyrr", "rrrrrryyrr", "rrrrrrrrrr", "rrrrrrrrrr", "kkkkkkkkkk", "kkkkkkkkkk"]);

/* ─── The positions ───────────────────────────────────────────────────────── */

type Position = "tile" | "center" | "scale" | "fill" | "auto";

const POSITIONS: readonly { id: Position; label: string; icon: Bitmap | null }[] = [
  { id: "tile", label: "Tile on Screen", icon: TILE_ICON },
  { id: "center", label: "Center on Screen", icon: CENTER_ICON },
  { id: "scale", label: "Scale to Screen", icon: SCALE_ICON },
  { id: "fill", label: "Fill Screen", icon: FILL_ICON },
  { id: "auto", label: "Position Automatically", icon: null },
];
/** A newly installed picture is positioned automatically. */
const AUTO = POSITIONS.length - 1;

/* ─── Layout (window coordinates, measured) ───────────────────────────────── */

const MENU_ID = "position";
/** The pop-up menu button: 19px drawn, as in the HIG's own figure. */
const POP = { left: 102, top: 291, width: 182, height: 19 } as const;
/** The arrow box is 21px plus the #AAA line that divides it off. */
const POP_DIVIDER = POP.width - 22;
/** Baseline of the button's text, 13px below its top. */
const POP_BASELINE = 13;

/** Menu rows: 18px with a small icon, 16px for text alone. */
const ROWS = POSITIONS.reduce<{ top: number; height: number; baseline: number }[]>((rows, item) => {
  const top = rows.length ? rows[rows.length - 1].top + rows[rows.length - 1].height : 1;
  const height = item.icon ? 18 : 16;
  return [...rows, { top, height, baseline: top + (item.icon ? 13 : 12) }];
}, []);
/** The menu spans the button (one pixel narrower, so its shadow ends flush). */
const MENU_W = POP.width - 1;
const MENU_H = ROWS[ROWS.length - 1].top + ROWS[ROWS.length - 1].height + 1;
/** The current row opens level with the button: their baselines coincide. */
const menuTop = (current: number) => POP.top + POP_BASELINE - ROWS[current].baseline;

export const MAC_OS_8_SIZE = {
  width: WIN_W + 1,
  height: Math.max(WIN_H + 1, ...ROWS.map((_, i) => menuTop(i) + MENU_H + 1)),
};

/** General Controls › Menu Blinking (Off, 1, 2, 3) is set to 3 in GUIdebook's 8.0 capture. */
const MENU_BLINKS = 3;
const BLINK_MS = 50;
/**
 * Mac OS 8 used the user's double-click interval (Mouse control panel): a press
 * shorter than it makes the menu stick. About half a second here.
 */
const DOUBLE_CLICK_MS = 500;
/** "A sticky menu will also close on its own after fifteen seconds." */
const STICKY_TIMEOUT_MS = 15000;

/* ─── Static chrome ───────────────────────────────────────────────────────── */

const TITLE = "Desktop Pictures";
const TITLE_W = textWidth(TITLE, "chicago");
/** Centered on the window; the ridges (x 21–404) stop short of it. */
const TITLE_X = Math.floor((WIN_W - TITLE_W) / 2);
// Chicago's first and last glyphs each have a 1px side bearing.
const TITLE_INK = { start: TITLE_X + 1, end: TITLE_X + TITLE_W - 2 };

type BevelColors = {
  outer: string;
  outerCorner: string;
  outerShade: string;
  inner: string;
  innerCorner: string;
  innerShade: string;
  lip: string;
  lipCorner: string;
  lipShade: string;
  face: string;
};

/** Large bevel buttons (the control panel's Pattern / Picture switches). */
const BEVEL_UP: BevelColors = {
  outer: "#666666",
  outerCorner: "#555555",
  outerShade: "#333333",
  inner: FRAME,
  innerCorner: "#AAAAAA",
  innerShade: "#777777",
  lip: WHITE,
  lipCorner: FRAME,
  lipShade: "#999999",
  face: FRAME,
};
const BEVEL_DOWN: BevelColors = {
  outer: "#111111",
  outerCorner: "#222222",
  outerShade: "#444444",
  inner: "#444444",
  innerCorner: "#777777",
  innerShade: "#BBBBBB",
  lip: "#666666",
  lipCorner: "#888888",
  lipShade: "#999999",
  face: "#888888",
};

function bevelRects(x0: number, y0: number, w: number, h: number, c: BevelColors): Rect[] {
  const x1 = x0 + w - 1;
  const y1 = y0 + h - 1;
  return [
    [x0 + 1, y0 + 1, w - 2, h - 2, c.face],
    [x0, y0, w - 1, 1, c.outer],
    [x0, y0, 1, h - 1, c.outer],
    [x1, y0, 1, 1, c.outerCorner],
    [x0, y1, 1, 1, c.outerCorner],
    [x1, y0 + 1, 1, h - 1, c.outerShade],
    [x0 + 1, y1, w - 1, 1, c.outerShade],
    [x0 + 1, y0 + 1, w - 3, 1, c.inner],
    [x0 + 1, y0 + 1, 1, h - 3, c.inner],
    [x1 - 1, y0 + 1, 1, 1, c.innerCorner],
    [x0 + 1, y1 - 1, 1, 1, c.innerCorner],
    [x1 - 1, y0 + 2, 1, h - 3, c.innerShade],
    [x0 + 2, y1 - 1, w - 3, 1, c.innerShade],
    [x0 + 2, y0 + 2, w - 5, 1, c.lip],
    [x0 + 2, y0 + 2, 1, h - 5, c.lip],
    [x1 - 2, y0 + 2, 1, 1, c.lipCorner],
    [x0 + 2, y1 - 2, 1, 1, c.lipCorner],
    [x1 - 2, y0 + 3, 1, h - 5, c.lipShade],
    [x0 + 3, y1 - 2, w - 5, 1, c.lipShade],
  ];
}

const PATTERN_BUTTON = { left: 20, top: 36, width: 54, height: 40 } as const;
const PICTURE_BUTTON = { left: 20, top: 106, width: 54, height: 40 } as const;

const FRAME_RECTS: Rect[] = [
  // Outline, face and the frame's own bevel.
  [0, 0, WIN_W, WIN_H, BLACK],
  [1, 1, WIN_W - 2, WIN_H - 2, FRAME],
  [1, 1, WIN_W - 3, 1, WHITE],
  [1, 1, 1, WIN_H - 3, WHITE],
  [WIN_W - 2, 2, 1, WIN_H - 3, "#999999"],
  [2, WIN_H - 2, WIN_W - 3, 1, "#999999"],
  // Platinum windows cast a hard one-pixel shadow.
  [WIN_W, 2, 1, WIN_H - 1, BLACK],
  [2, WIN_H, WIN_W - 1, 1, BLACK],
  // Title bar ridges: white over #777, six pairs, stopping short of the title.
  ...[4, 6, 8, 10, 12, 14].flatMap((y): Rect[] => [
    [21, y, TITLE_INK.start - 6 - 21 + 1, 1, WHITE],
    [TITLE_INK.end + 5, y, 403 - (TITLE_INK.end + 5) + 1, 1, WHITE],
    [22, y + 1, TITLE_INK.start - 5 - 22 + 1, 1, "#777777"],
    [TITLE_INK.end + 6, y + 1, 404 - (TITLE_INK.end + 6) + 1, 1, "#777777"],
  ]),
  // The content well: an etched groove, then a black border.
  [4, 20, 433, 1, "#999999"],
  [4, 21, 1, 342, "#999999"],
  [4, 363, 419, 1, WHITE],
  [437, 21, 1, 327, WHITE],
  [5, 21, 432, 1, BLACK],
  [5, 22, 1, 341, BLACK],
  [436, 22, 1, 326, BLACK],
  [5, 362, 417, 1, BLACK],
  // Left placard (the pane switches) …
  [6, 22, 82, 340, FACE],
  [6, 22, 81, 1, WHITE],
  [87, 22, 1, 1, PLACARD_CORNER],
  [6, 23, 1, 338, WHITE],
  [87, 23, 1, 339, PLACARD_SHADOW],
  [7, 361, 81, 1, PLACARD_SHADOW],
  [6, 361, 1, 1, PLACARD_CORNER],
  [88, 22, 1, 340, BLACK],
  // … and the right one (the grow box bites its corner).
  [89, 22, 347, 340, FACE],
  [89, 22, 346, 1, WHITE],
  [435, 22, 1, 1, PLACARD_CORNER],
  [89, 23, 1, 338, WHITE],
  [435, 23, 1, 324, PLACARD_SHADOW],
  [89, 361, 1, 1, PLACARD_CORNER],
  [90, 361, 331, 1, PLACARD_SHADOW],
  // Etched separator above the controls.
  [106, 278, 312, 1, PLACARD_SHADOW],
  [107, 279, 312, 1, WHITE],
  // Pane switches: Pattern up, Picture down.
  ...bevelRects(PATTERN_BUTTON.left, PATTERN_BUTTON.top, PATTERN_BUTTON.width, PATTERN_BUTTON.height, BEVEL_UP),
  ...bevelRects(PICTURE_BUTTON.left, PICTURE_BUTTON.top, PICTURE_BUTTON.width, PICTURE_BUTTON.height, BEVEL_DOWN),
];

/* ─── The mini desktop ────────────────────────────────────────────────────── */

/** The desktop preview: a 640×480 screen at one third (incl. its menu bar). */
const SCREEN = { left: 155, top: 46, width: 212, height: 158 } as const;
const REAL = { width: 640, height: 480 };

/** Rounded black bezel with a white etch, drawn over the preview's corners. */
const SCREEN_FRAME: Rect[] = [
  [155, 44, 212, 1, WHITE],
  [154, 45, 2, 1, WHITE], [156, 45, 210, 1, BLACK], [366, 45, 2, 1, WHITE],
  [154, 46, 1, 1, WHITE], [155, 46, 2, 1, BLACK], [365, 46, 2, 1, BLACK], [367, 46, 2, 1, WHITE],
  [153, 47, 2, 1, WHITE], [155, 47, 1, 1, BLACK], [366, 47, 2, 1, BLACK], [368, 47, 1, 1, WHITE],
  [153, 48, 1, 1, WHITE], [154, 48, 2, 1, BLACK], [367, 48, 1, 1, BLACK], [368, 48, 1, 1, WHITE],
  [153, 49, 1, 152, WHITE], [154, 49, 1, 152, BLACK], [367, 49, 1, 152, BLACK], [368, 49, 1, 152, WHITE],
  [153, 201, 1, 1, WHITE], [154, 201, 2, 1, BLACK], [367, 201, 1, 1, BLACK], [368, 201, 1, 1, WHITE],
  [153, 202, 2, 1, WHITE], [155, 202, 1, 1, BLACK], [366, 202, 2, 1, BLACK], [368, 202, 1, 1, WHITE],
  [154, 203, 1, 1, WHITE], [155, 203, 2, 1, BLACK], [365, 203, 2, 1, BLACK], [367, 203, 2, 1, WHITE],
  [154, 204, 2, 1, WHITE], [156, 204, 210, 1, BLACK], [366, 204, 2, 1, WHITE],
  [155, 205, 212, 1, WHITE],
];

/**
 * The installed picture: the project's own photo, presented as a 360×240 JPEG
 * (a stand-in size, smaller than the 640×480 screen so that tiling, centering
 * and scaling all look different). The panel lists name, pixel size and file size.
 */
const PICTURE = { name: "Laos", width: 360, height: 240, info: "360 by 240, 44 K" };
// No image optimizer outside Next — the public path is the URL.
const PHOTO_SRC = "/laos.jpg";

type Placement = readonly [x: number, y: number, w: number, h: number];

const PLACEMENTS: Record<Position, readonly Placement[]> = (() => {
  const sx = SCREEN.width / REAL.width;
  const sy = SCREEN.height / REAL.height;
  const w = Math.round(PICTURE.width * sx);
  const h = Math.round(PICTURE.height * sy);
  const tiles: Placement[] = [];
  for (let y = 0; y < SCREEN.height; y += h) {
    for (let x = 0; x < SCREEN.width; x += w) tiles.push([x, y, w, h]);
  }
  const fit = Math.min(REAL.width / PICTURE.width, REAL.height / PICTURE.height);
  const fw = Math.round(PICTURE.width * fit * sx);
  const fh = Math.round(PICTURE.height * fit * sy);
  const scaled: Placement = [Math.floor((SCREEN.width - fw) / 2), Math.floor((SCREEN.height - fh) / 2), fw, fh];
  return {
    tile: tiles,
    center: [[Math.floor((SCREEN.width - w) / 2), Math.floor((SCREEN.height - h) / 2), w, h]],
    scale: [scaled],
    fill: [[0, 0, SCREEN.width, SCREEN.height]],
    // "Uses Scale to Screen or Fill Screen, whichever results in the least
    // distortion" (Macworld Mac Secrets) — scaling never distorts.
    auto: [scaled],
  };
})();

/** Mac OS 8's default pattern, "Embossed Mac OS Logo" (128×128), drawn 1:1. */
const BASE_NOISE: readonly (readonly [string, number])[] = [
  ["#9C9CFF", 29], ["#849CF7", 29], ["#639CCE", 16], ["#9C9CCE", 15],
  ["#948C94", 3], ["#639CD6", 2], ["#9C9CD6", 2], ["#A59CFF", 2],
];
const LIGHT_NOISE: readonly (readonly [string, number])[] = [
  ["#9CCEFF", 27], ["#CECEFF", 21], ["#D6CEFF", 10], ["#B5B5B5", 7],
  ["#9CCED6", 6], ["#C6C6C6", 4], ["#A5CEFF", 4], ["#CE9CFF", 4],
];
const DARK_NOISE: readonly (readonly [string, number])[] = [
  ["#3163CE", 50], ["#6363CE", 29], ["#31639C", 6], ["#63639C", 6], ["#3163D6", 3],
];
/**
 * Where the logo sits in its 128×128 tile. The tile repeats from the preview's
 * top-left pixel; with this offset the logos land exactly where they do in
 * the 8.0 capture.
 */
const LOGO_AT = { x: 11, y: 14 };

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(noise: readonly (readonly [string, number])[], r: number) {
  const total = noise.reduce((sum, [, weight]) => sum + weight, 0);
  let t = r * total;
  for (const [color, weight] of noise) {
    t -= weight;
    if (t < 0) return color;
  }
  return noise[noise.length - 1][0];
}

let patternTile: HTMLCanvasElement | null = null;

/** Built once on the client: a dithered lavender field with the embossed logo. */
function getPatternTile() {
  if (patternTile) return patternTile;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const image = ctx.createImageData(size, size);
  const random = mulberry32(0x0800);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const mark = LOGO_EMBOSS[y - LOGO_AT.y]?.[x - LOGO_AT.x];
      const color = pick(mark === "L" ? LIGHT_NOISE : mark === "D" ? DARK_NOISE : BASE_NOISE, random());
      const i = (y * size + x) * 4;
      image.data[i] = parseInt(color.slice(1, 3), 16);
      image.data[i + 1] = parseInt(color.slice(3, 5), 16);
      image.data[i + 2] = parseInt(color.slice(5, 7), 16);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  patternTile = canvas;
  return canvas;
}

function paintDesktop(ctx: CanvasRenderingContext2D, photo: HTMLImageElement | null, position: Position) {
  const { width, height } = SCREEN;
  const pattern = ctx.createPattern(getPatternTile(), "repeat");
  ctx.fillStyle = pattern ?? "#9C9CFF";
  ctx.fillRect(0, 0, width, height);
  if (photo) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    for (const [x, y, w, h] of PLACEMENTS[position]) ctx.drawImage(photo, x, y, w, h);
  }
  // The miniature menu bar: five gray rows over a black line.
  ctx.fillStyle = FACE;
  ctx.fillRect(0, 0, width, 5);
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 5, width, 1);
}

/**
 * The preview canvas works at the preview's own resolution; the stage's zoom
 * then enlarges its pixels square, the way a 1997 screen showed them.
 */
function MiniDesktop({ position, hasPicture }: { position: Position; hasPicture: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let live = true;
    const image = new Image();
    image.onload = () => {
      if (live) setPhoto(image);
    };
    image.src = PHOTO_SRC;
    return () => {
      live = false;
      image.onload = null;
    };
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) paintDesktop(ctx, hasPicture ? photo : null, position);
  }, [photo, hasPicture, position]);

  return (
    <canvas
      ref={canvasRef}
      width={SCREEN.width}
      height={SCREEN.height}
      style={{
        position: "absolute",
        left: SCREEN.left,
        top: SCREEN.top,
        width: SCREEN.width,
        height: SCREEN.height,
        imageRendering: "pixelated",
      }}
    />
  );
}

/* ─── Controls ────────────────────────────────────────────────────────────── */

/** The pop-up menu button, from the HIG's Figure 2-6 (enabled) and the 8.0 capture (dimmed). */
function popUpRects(enabled: boolean): Rect[] {
  const W = POP.width;
  const D = POP_DIVIDER;
  const arrow = enabled ? BLACK : "#888888";
  const arrows: Rect[] = [
    [W - 12, 4, 1, 1, arrow],
    [W - 13, 5, 3, 1, arrow],
    [W - 14, 6, 5, 1, arrow],
    [W - 15, 7, 7, 1, arrow],
    [W - 15, 10, 7, 1, arrow],
    [W - 14, 11, 5, 1, arrow],
    [W - 13, 12, 3, 1, arrow],
    [W - 12, 13, 1, 1, arrow],
  ];
  if (!enabled) {
    return [
      [1, 1, W - 2, 17, FACE],
      [2, 0, W - 4, 1, "#888888"],
      [1, 1, 1, 1, "#888888"],
      [W - 2, 1, 1, 1, "#888888"],
      [0, 2, 1, 15, "#888888"],
      [W - 1, 2, 1, 15, "#888888"],
      [1, 17, 1, 1, "#888888"],
      [W - 2, 17, 1, 1, "#888888"],
      [2, 18, W - 4, 1, "#888888"],
      [D, 1, 1, 17, "#AAAAAA"],
      ...arrows,
    ];
  }
  return [
    [1, 1, W - 2, 17, FACE],
    // Outline with antialiased corners.
    [2, 0, 1, 1, "#222222"], [3, 0, W - 6, 1, BLACK], [W - 3, 0, 1, 1, "#222222"],
    [1, 1, 1, 1, BLACK], [W - 2, 1, 1, 1, BLACK],
    [0, 2, 1, 1, "#222222"], [W - 1, 2, 1, 1, "#222222"],
    [0, 3, 1, 13, BLACK], [W - 1, 3, 1, 13, BLACK],
    [0, 16, 1, 1, "#222222"], [W - 1, 16, 1, 1, "#222222"],
    [1, 17, 1, 1, BLACK], [W - 2, 17, 1, 1, BLACK],
    [2, 18, 1, 1, "#222222"], [3, 18, W - 6, 1, BLACK], [W - 3, 18, 1, 1, "#222222"],
    // Text part: white top/left, #AAA bottom and the dividing line.
    [2, 1, D - 2, 1, WHITE],
    [1, 2, 1, 15, WHITE],
    [2, 17, D - 1, 1, "#AAAAAA"],
    [D, 2, 1, 15, "#AAAAAA"],
    // Arrow box: a raised button of its own.
    [D + 2, 2, W - 5 - D, 1, WHITE],
    [D + 2, 3, 1, 13, WHITE],
    [W - 3, 1, 1, 1, "#BBBBBB"],
    [W - 3, 2, 1, 1, FACE],
    [W - 2, 2, 1, 1, "#AAAAAA"],
    [W - 3, 3, 1, 13, "#AAAAAA"],
    [W - 2, 3, 1, 13, "#777777"],
    [D + 3, 16, W - 6 - D, 1, "#AAAAAA"],
    [W - 3, 16, 2, 1, "#777777"],
    [D + 1, 17, 1, 1, "#BBBBBB"],
    [D + 2, 17, W - 4 - D, 1, "#777777"],
    ...arrows,
  ];
}

const POP_RECTS = { enabled: popUpRects(true), dimmed: popUpRects(false) };

/** Contents of the button (and of a menu row): an optional small icon, then the name. */
function PopUpFace({ index, enabled }: { index: number; enabled: boolean }) {
  const item = POSITIONS[index];
  return (
    <>
      <Rects rects={enabled ? POP_RECTS.enabled : POP_RECTS.dimmed} width={POP.width} height={POP.height} />
      {item.icon && (
        <PixelArt rows={item.icon} palette={ICON_COLORS} style={{ position: "absolute", left: 8, top: 2, color: BLACK }} />
      )}
      <Chicago style={{ left: item.icon ? 28 : 8, top: POP_BASELINE - 12, color: enabled ? BLACK : "#808080" }}>
        {item.label}
      </Chicago>
    </>
  );
}

/** Platinum push button, 20px: a black rounded outline and a two-step bevel. */
function pushButtonRects(width: number, down: boolean): Rect[] {
  const W = width;
  const H = 20;
  const [outer, inner, face, innerShade, outerShade] = down
    ? ["#444444", "#555555", "#666666", "#777777", "#888888"]
    : [FACE, WHITE, FACE, "#AAAAAA", "#777777"];
  return [
    [1, 1, W - 2, H - 2, face],
    [2, 0, 1, 1, "#222222"], [3, 0, W - 6, 1, BLACK], [W - 3, 0, 1, 1, "#222222"],
    [1, 1, 1, 1, BLACK], [W - 2, 1, 1, 1, BLACK],
    [0, 2, 1, 1, "#222222"], [W - 1, 2, 1, 1, "#222222"],
    [0, 3, 1, H - 6, BLACK], [W - 1, 3, 1, H - 6, BLACK],
    [0, H - 3, 1, 1, "#222222"], [W - 1, H - 3, 1, 1, "#222222"],
    [1, H - 2, 1, 1, BLACK], [W - 2, H - 2, 1, 1, BLACK],
    [2, H - 1, 1, 1, "#222222"], [3, H - 1, W - 6, 1, BLACK], [W - 3, H - 1, 1, 1, "#222222"],
    // Outer bevel ring.
    [3, 1, W - 6, 1, outer],
    [1, 3, 1, H - 6, outer],
    [2, 1, 1, 1, down ? outer : "#BBBBBB"],
    [W - 3, 1, 1, 1, down ? outer : "#BBBBBB"],
    [1, 2, 1, 1, down ? outer : "#BBBBBB"],
    [W - 2, 3, 1, H - 5, outerShade],
    [3, H - 2, W - 6, 1, outerShade],
    [W - 2, 2, 1, 1, down ? innerShade : "#BBBBBB"],
    [1, H - 3, 1, 1, down ? outer : "#BBBBBB"],
    [2, H - 2, 1, 1, down ? innerShade : "#BBBBBB"],
    [W - 3, H - 2, 1, 1, outerShade],
    // Inner ring.
    [2, 2, W - 5, 1, inner],
    [2, 3, 1, H - 6, inner],
    [3, 3, 1, 1, inner],
    [W - 3, 3, 1, H - 6, innerShade],
    [3, H - 3, W - 6, 1, innerShade],
    [W - 4, H - 4, 1, 1, innerShade],
    [W - 3, H - 3, 1, 1, outerShade],
    [2, H - 3, 1, 1, face],
  ];
}

function PushButton({
  left,
  top,
  width,
  label,
  onPress,
}: {
  left: number;
  top: number;
  width: number;
  label: string;
  onPress: () => void;
}) {
  const [lit, setLit] = useState(false);
  const held = useRef(false);
  const inside = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
  };
  return (
    <div
      role="button"
      className="absolute touch-none"
      style={{ left, top, width, height: 20 }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = true;
        setLit(true);
      }}
      onPointerMove={(e) => {
        // The Control Manager tracks the button: it unhighlights when you slide off.
        if (held.current) setLit(inside(e));
      }}
      onPointerUp={(e) => {
        if (!held.current) return;
        held.current = false;
        setLit(false);
        if (inside(e)) onPress();
      }}
      onPointerCancel={() => {
        held.current = false;
        setLit(false);
      }}
    >
      <Rects rects={pushButtonRects(width, lit)} width={width} height={20} />
      <Chicago
        style={{ left: Math.floor((width - textWidth(label, "chicago")) / 2), top: 2, color: lit ? WHITE : BLACK }}
      >
        {label}
      </Chicago>
    </div>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

export function MacOs8Scene({ onHint }: SceneProps) {
  const [position, setPosition] = useState(AUTO);
  const [hasPicture, setHasPicture] = useState(true);

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps, close } =
    useMenuTracking<HTMLDivElement>({
      sticky: true,
      clickMs: DOUBLE_CLICK_MS,
      blinks: MENU_BLINKS,
      blinkInterval: BLINK_MS,
      itemCount: () => POSITIONS.length,
      initialHighlight: () => position,
      onChoose: (_, index) => setPosition(index),
    });

  const open = state.menu === MENU_ID;

  // An open sticky menu gives up after fifteen seconds without a choice.
  useEffect(() => {
    if (!open || state.phase !== "open") return;
    const timer = window.setTimeout(() => {
      close();
      onHint("Sticky menus closed after 15 seconds.");
    }, STICKY_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [open, state.phase, close, onHint]);

  // Arrow keys did nothing to an open menu; keep ←/→ from leaving the era.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const trigger = triggerProps(MENU_ID);
  const shown = hasPicture ? position : AUTO;

  return (
    <div
      ref={rootRef}
      className="relative select-none"
      style={{ width: MAC_OS_8_SIZE.width, height: MAC_OS_8_SIZE.height, cursor: cursors.mac }}
    >
      <Rects rects={FRAME_RECTS} width={WIN_W + 1} height={WIN_H + 1} />

      {/* Title bar */}
      <PixelArt rows={CLOSE_BOX} palette={CLOSE_BOX_COLORS} style={{ position: "absolute", left: 4, top: 4 }} />
      <PixelArt rows={ZOOM_BOX} palette={ZOOM_BOX_COLORS} style={{ position: "absolute", left: 409, top: 4 }} />
      <PixelArt rows={COLLAPSE_BOX} palette={COLLAPSE_BOX_COLORS} style={{ position: "absolute", left: 425, top: 4 }} />
      <Chicago style={{ left: TITLE_X, top: 3 }}>{TITLE}</Chicago>

      {/* Pane switches */}
      <PixelArt rows={PATTERN_ICON} palette={PATTERN_ICON_COLORS} style={{ position: "absolute", left: 31, top: 44 }} />
      <Geneva style={{ left: 30, top: 78 }}>Pattern</Geneva>
      <PixelArt rows={PICTURE_ICON} palette={PICTURE_ICON_COLORS} style={{ position: "absolute", left: 31, top: 115 }} />
      <Geneva style={{ left: 30, top: 148 }}>Picture</Geneva>

      {/* The mini desktop, and the picture's name and size under it */}
      <MiniDesktop position={POSITIONS[shown].id} hasPicture={hasPicture} />
      <Rects rects={SCREEN_FRAME} width={WIN_W + 1} height={WIN_H + 1} style={{ pointerEvents: "none" }} />
      {hasPicture && (
        <>
          <Chicago style={{ left: 106, top: 222 }}>{PICTURE.name}</Chicago>
          <Geneva style={{ left: 106, top: 264 }}>{PICTURE.info}</Geneva>
        </>
      )}

      {/* The pop-up menu button; dimmed while there is no picture to place */}
      {hasPicture ? (
        <div
          {...trigger}
          aria-label="Picture position"
          className="absolute touch-none"
          style={{ left: POP.left, top: POP.top, width: POP.width, height: POP.height }}
        >
          <PopUpFace index={shown} enabled />
        </div>
      ) : (
        <div className="absolute" style={{ left: POP.left, top: POP.top, width: POP.width, height: POP.height }}>
          <PopUpFace index={AUTO} enabled={false} />
        </div>
      )}

      <PushButton
        left={297}
        top={291}
        width={121}
        label={hasPicture ? "Remove Picture" : "Select Picture..."}
        onPress={() => {
          // Remove Picture clears it; Select Picture... stands in for picking it again.
          setHasPicture((has) => !has);
          setPosition(AUTO);
        }}
      />
      <PushButton left={297} top={324} width={121} label="Set Desktop" onPress={() => {}} />

      <PixelArt rows={HELP_BUTTON} palette={HELP_BUTTON_COLORS} style={{ position: "absolute", left: 101, top: 329 }} />
      <PixelArt rows={GROW_BOX} palette={GROW_BOX_COLORS} style={{ position: "absolute", left: 421, top: 347 }} />

      {/* The pop-up menu */}
      {open && (
        <div
          {...menuProps(MENU_ID)}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute touch-none"
          style={{ left: POP.left, top: menuTop(position), width: MENU_W + 1, height: MENU_H + 1 }}
        >
          <div
            className="absolute"
            style={{ left: 0, top: 0, width: MENU_W, height: MENU_H, border: `1px solid ${BLACK}`, background: FACE }}
          />
          {/* The hard shadow, stepped in two pixels at each end. */}
          <div className="absolute" style={{ left: MENU_W, top: 2, width: 1, height: MENU_H - 1, background: "#222222" }} />
          <div className="absolute" style={{ left: 2, top: MENU_H, width: MENU_W - 1, height: 1, background: "#222222" }} />
          {POSITIONS.map((item, i) => {
            const row = ROWS[i];
            const lit = isLit(MENU_ID, i);
            const first = i === 0;
            const last = i === POSITIONS.length - 1;
            const light = lit ? HILITE_LIGHT : WHITE;
            const dark = lit ? HILITE_DARK : "#999999";
            const corner = lit ? HILITE : FACE;
            const inset = [
              `inset 1px 0 0 ${light}`,
              `inset -1px 0 0 ${dark}`,
              first ? `inset 0 1px 0 ${light}` : null,
              last ? `inset 0 -1px 0 ${dark}` : null,
            ]
              .filter(Boolean)
              .join(", ");
            return (
              <div
                key={item.id}
                {...itemProps(i)}
                aria-selected={i === position}
                className="absolute"
                style={{
                  left: 1,
                  top: row.top,
                  width: MENU_W - 2,
                  height: row.height,
                  background: lit ? HILITE : FACE,
                  boxShadow: inset,
                  color: lit ? WHITE : BLACK,
                }}
              >
                {/* The bevel's two mixed corners. */}
                {first && <i className="absolute" style={{ left: MENU_W - 3, top: 0, width: 1, height: 1, background: corner }} />}
                {last && <i className="absolute" style={{ left: 0, top: row.height - 1, width: 1, height: 1, background: corner }} />}
                {i === position && (
                  <PixelArt
                    rows={CHECK_MARK}
                    style={{ position: "absolute", left: 3, top: row.baseline - row.top - CHECK_MARK.length }}
                  />
                )}
                {item.icon && (
                  <PixelArt rows={item.icon} palette={ICON_COLORS} style={{ position: "absolute", left: 17, top: 2, color: BLACK }} />
                )}
                <Chicago style={{ left: item.icon ? 36 : 16, top: row.baseline - row.top - 12 }}>{item.label}</Chicago>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
