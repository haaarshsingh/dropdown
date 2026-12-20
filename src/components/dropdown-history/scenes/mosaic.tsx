import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type WheelEvent } from "react";
import { DITHER_50, PixelArt, bitmapCursor, type Bitmap } from "../pixel";
import { useMenuTracking } from "../use-menu-tracking";

/*
 * NCSA Mosaic for X 2.0 (November 10, 1993): the web's first <SELECT>.
 *
 * The page is NCSA's own fill-out form example #9, "Your Daily Planner", laid
 * out with the rules of Mosaic's HTML widget (libhtmlw/HTMLformat.c: 20px
 * margins, line height = max ascent + max descent, a blank line of 90% of it
 * for <P>, widgets baseline-aligned 2px inside their slot). A one-line SELECT
 * becomes a real Motif option menu (HTMLwidgets.c: XmCreateOptionMenu with
 * its label blanked): a raised button as wide as the widest option with the
 * little bar glyph on the right. Press it and the pulldown pops up *over* the
 * button with the current item exactly on top of it (RCMenu.c LocatePulldown);
 * the armed item grows a raised 2px bevel, nothing inverts. Click to post,
 * drag to choose, Space to post from the keyboard.
 *
 * Window chrome is Mosaic 2.x's document view (src/gui.c mo_fill_window
 * offsets) inside mwm's default active frame (CadetBlue, "fixed" title font).
 * Colors are Mosaic's fallback resources; bottom shadows are what Motif's
 * Color.c computes for each background. Text is drawn from the X11 bitmap
 * fonts Mosaic asked for, glyph by glyph:
 *   Adobe Helvetica / Times / Courier bitmaps: Copyright 1984-1989, 1994 Adobe
 *   Systems Incorporated; Copyright 1988, 1994 Digital Equipment Corporation.
 *   Permission to use, copy, modify, distribute and sell granted provided the
 *   notices appear (X.org font-adobe-75dpi / -100dpi COPYING).
 *   LucidaTypewriter: (c) Copyright Bigelow & Holmes 1986, 1985 (X.org
 *   font-bh-lucidatypewriter-75dpi). "fixed" 6x13: public domain.
 *
 * Submit really "posts": the globe twirls through Mosaic's progress messages,
 * then the page becomes what NCSA's post-query script sent back.
 */

/* ─── Palette ─────────────────────────────────────────────────────────────── */

const BG = "#bfbfbf"; // *Background
const TS = "#e7e7e7"; // *TopShadowColor
const BS = "#676767"; // Motif's bottom shadow for #BFBFBF (medium-background model)
const ARM = "#a2a2a2"; // Motif's select/arm color for #BFBFBF
const LABEL = "#1d155b"; // *XmLabel*Foreground
const BUTTON = "#5b0000"; // *XmPushButton*Foreground (form buttons and menu items)
const FIELD = "#9c9c9c"; // *XmTextField*Background
const FIELD_BS = "#515151"; // Motif's bottom shadow for #9C9C9C
const TROUGH = "#646464"; // *TroughColor
const ANCHOR = "#0000b0"; // *anchorColor, single underline
// mwm's defaults for an active window: CadetBlue, white "fixed" title.
const MWM = "#5f9ea0";
const MWM_TS = "#b7d3d4";
const MWM_BS = "#304f50";

/* ─── X11 bitmap fonts ────────────────────────────────────────────────────── */

interface Glyph {
  dw: number;
  w: number;
  h: number;
  xo: number;
  yo: number;
  bits: number;
  rows: number[];
}

interface XFont {
  ascent: number;
  descent: number;
  glyphs: Map<string, Glyph>;
}

/**
 * Glyphs as `code.dwidth.w.h.xoff.yoff.hexrows`, straight from the BDF files
 * (only the characters this scene draws). Each row is ceil(w / 4) hex digits.
 */
function xfont(ascent: number, descent: number, packed: string): XFont {
  const glyphs = new Map<string, Glyph>();
  for (const record of packed.split(" ")) {
    const [code, dw, w, h, xo, yo, hex] = record.split(".");
    const width = Number(w);
    const digits = Math.ceil(width / 4);
    const rows: number[] = [];
    for (let r = 0; r < Number(h); r++) rows.push(parseInt(hex.slice(r * digits, (r + 1) * digits), 16));
    glyphs.set(String.fromCharCode(parseInt(code, 16)), {
      dw: Number(dw),
      w: width,
      h: Number(h),
      xo: Number(xo),
      yo: Number(yo),
      bits: digits * 4,
      rows,
    });
  }
  return { ascent, descent, glyphs };
}

const FONTS = {
  fixed13: xfont(
    11,
    2,
    "20.6.0.0.0.0. 3a.6.6.8.0.-1.2070200000207020 41.6.6.9.0.0.2050888888f8888888 " +
    "43.6.6.9.0.0.708880808080808870 44.6.6.9.0.0.f048484848484848f0 4d.6.6.9.0.0.8888d8a8a888888888 " +
    "4e.6.6.9.0.0.88c8c8a8a898988888 53.6.6.9.0.0.708880807008088870 56.6.6.9.0.0.888888885050502020 " +
    "61.6.6.6.0.0.700878889868 63.6.6.6.0.0.708880808870 65.6.6.6.0.0.7088f8808870 " +
    "69.6.6.8.0.0.2000602020202070 6d.6.6.6.0.0.d0a8a8a8a888 6e.6.6.6.0.0.b0c888888888 " +
    "6f.6.6.6.0.0.708888888870 73.6.6.6.0.0.708860108870 74.6.6.8.0.0.4040f04040404830 " +
    "75.6.6.6.0.0.888888889868 77.6.6.6.0.0.8888a8a8a850",
  ),
  helvR14: xfont(
    13,
    3,
    "20.4.0.0.0.0. 2e.3.1.2.1.0.88 41.11.9.11.1.0.0800801401402202204107f0410808808 " +
    "42.9.7.11.1.0.fc86828282fc82828282fc 43.10.8.11.1.0.1c6341808080808041631c " +
    "46.9.7.11.1.0.fe80808080fc8080808080 48.10.8.11.1.0.8181818181ff8181818181 " +
    "4e.10.8.11.1.0.c1c1a19191898985858383 4f.11.9.11.1.0.1c06304108088088088088084106301c0 " +
    "52.9.7.11.1.0.fc86828284f88482828282 53.9.7.11.1.0.38c682806018060282c638 " +
    "57.15.13.11.1.0.82088208850845104510451028a028a028a010401040 61.8.7.8.1.0.78cc047cc484cc76 " +
    "62.8.6.11.1.0.808080b8cc84848484ccb8 63.8.6.8.1.0.78cc80808084cc78 64.8.6.11.1.0.04040474cc84848484cc74 " +
    "65.8.6.8.1.0.78cc84fc8080cc78 68.8.6.11.1.0.808080b8cc848484848484 69.3.1.11.1.0.88088888888 " +
    "6b.7.6.11.1.0.8080808890a0c0a0908884 6c.3.1.11.1.0.88888888888 6d.11.9.8.1.0.b30cc8888888888888888888 " +
    "6e.8.6.8.1.0.b8cc848484848484 6f.8.6.8.1.0.78cc84848484cc78 70.8.6.11.1.-3.b8cc84848484ccb8808080 " +
    "72.5.4.8.1.0.bc888888 73.8.6.8.1.0.788480780c048478 74.4.4.10.0.0.44f4444443 " +
    "75.8.6.8.1.0.848484848484cc74 76.8.6.8.1.0.8484844848483030 77.10.9.8.0.0.888888888490490550220220",
  ),
  helvB14: xfont(
    13,
    3,
    "20.4.0.0.0.0. 2d.5.5.1.0.4.f8 2e.4.2.2.1.0.cc 2f.4.4.11.0.0.332266644cc " +
    "30.8.7.10.0.0.386cc6c6c6c6c6c66c38 31.8.4.10.1.0.3f33333333 32.8.7.10.0.0.7ce6c60e0c3870e0c0fe " +
    "33.8.7.10.0.0.7ccec6063c0606c6ce7c 34.8.8.10.0.0.0e1e3666c6c6ff060606 35.8.7.10.0.0.7e60c0f81c0606c6ec78 " +
    "36.8.7.10.0.0.3c7666c0dcf6c6c66e3c 37.8.7.10.0.0.fe060c0c181830306060 38.8.7.10.0.0.7ceec6c67ceec6c6c67c " +
    "39.8.7.10.0.0.7ceec6c6e67e06c6ce7c 3a.5.2.8.2.0.cc0000cc 3b.5.3.9.1.-1.66000066c " +
    "44.11.9.11.1.0.fc0c70c30c18c18c18c18c18c30c70fc0 47.11.9.11.1.0.1f07b8608c00c00c78c18c186187b81e8 " +
    "48.10.8.11.1.0.c3c3c3c3c3ffc3c3c3c3c3 4c.8.7.11.1.0.c0c0c0c0c0c0c0c0c0c0fe " +
    "4d.13.11.11.1.0.c06c06e0ee0ef1ed16d16db6ca6ce6c46 50.10.8.11.1.0.fec7c3c3c7fec0c0c0c0c0 " +
    "52.11.9.11.1.0.fe0c70c30c30c70fe0c30c30c30c30c18 53.10.8.11.1.0.7ee7c3e0781e0703c3ee7c " +
    "54.8.8.11.0.0.ff18181818181818181818 55.11.9.11.1.0.c18c18c18c18c18c18c18c18c186303e0 " +
    "61.8.7.8.1.0.78cc0c7cccccfc76 62.9.7.11.1.0.c0c0c0f8ecc6c6c6c6ecd8 63.8.6.8.1.0.387cc4c0c0c47c38 " +
    "64.9.7.11.1.0.0606063e6ec6c6c6c66e36 65.8.6.8.1.0.78ccccfcc0c0ec78 66.4.5.11.0.0.386060f060606060606060 " +
    "67.9.7.11.1.-3.3a6ec6c6c6c66e3e06ce7c 68.9.7.11.1.0.c0c0c0dceec6c6c6c6c6c6 69.4.2.11.1.0.cc0cccccccc " +
    "6b.8.6.11.1.0.c0c0c0ccd8f0f0d8d8cccc 6c.4.2.11.1.0.ccccccccccc 6d.12.10.8.1.0.db8eeccccccccccccccccccc " +
    "6e.9.7.8.1.0.dceec6c6c6c6c6c6 6f.9.7.8.1.0.386cc6c6c6c66c38 70.9.7.11.1.-3.d8ecc6c6c6c6ecf8c0c0c0 " +
    "71.9.7.11.1.-3.366ec6c6c6c66e3e060606 72.6.5.8.1.0.d8f8c0c0c0c0c0c0 73.8.6.8.1.0.78ecc0781c0cec78 " +
    "74.5.5.10.0.0.6060f860606060606830 75.9.7.8.1.0.c6c6c6c6c6c6ee76 77.10.10.8.0.0.ccccccccc6d86d8330330330 " +
    "78.7.7.8.0.0.c6c66c38386cc6c6 79.8.8.11.0.-3.c3c36666243c1818183070",
  ),
  helvBO14: xfont(
    13,
    3,
    "20.4.0.0.0.0. 41.9.9.11.0.0.0300700d80d81981983187f8618c18c18 " +
    "42.10.10.11.1.0.1f818c18c30c3183f0618618618c30fe0 43.11.10.11.2.0.0781cc30c600600c00c00c00c186703c0 " +
    "44.11.11.11.1.0.1f818c18630630630660c60c618c70fc0 45.9.10.11.1.0.1fc1801803003003f8600600600c00fe0 " +
    "46.8.10.11.1.0.1fc1801803003003f0600600600c00c00 47.11.10.11.2.0.0781cc30c600600c3cc18c18c306703d0 " +
    "48.10.11.11.1.0.18618618630c30c3fc618618618c30c30 4a.8.9.11.1.0.018018018030030030060c60c60ec0780 " +
    "4d.13.14.11.1.0.180c181c183c3c6834d8349865b067306730c660c660 " +
    "4e.11.12.11.1.0.1831831c33c634636666c66c63cc18c18 4f.12.11.11.2.0.0781cc306606606c06c0cc0cc186703c0 " +
    "52.10.10.11.1.0.1f818c18c30c3183f0618618618c30c30 54.8.8.11.3.0.ff1818303030606060c0c0 " +
    "56.10.9.11.3.0.c18c18c30c30c60c60cc0cc0580700600 " +
    "57.14.13.11.3.0.c618c618c630ce30ce60ca60dac0d2c0738063806300 61.8.8.8.1.0.1e33033e66c6cc76 " +
    "63.8.8.8.1.0.1e336360c0c6cc78 64.9.10.11.1.0.00c00c0181d8338618630c30c30ce0760 " +
    "65.8.8.8.1.0.1e33637ec0c0cc78 66.5.7.11.1.0.0e18187c3030606060c0c0 " +
    "67.9.10.11.0.-3.0ec19c30c3186186186703b0030c607c0 68.9.9.11.1.0.1801803003703b8318630630630c60c60 " +
    "69.4.5.11.1.0.181800303030606060c0c0 6b.8.8.11.1.0.18183033363c786c6ccccc " +
    "6c.4.5.11.1.0.181830303060606060c0c0 6e.9.9.8.1.0.370398318630630630c60c60 6f.8.8.8.1.0.1e336363c6c6cc78 " +
    "70.9.10.11.0.-3.1b81cc38c30c3183187b06e0600c00c00 72.6.7.8.1.0.363e30606060c0c0 " +
    "73.8.8.8.1.0.1e33301c06c6cc78 74.5.6.10.1.0.18187c30306060c0c060 75.9.9.8.1.0.318318618630630c60ce0760 " +
    "76.8.8.8.2.0.c3c3c6cccc587060 79.7.9.11.0.-3.3183183303303603601c0180300600c00",
  ),
  timR17: xfont(
    13,
    4,
    "20.4.0.0.0.0. 27.3.1.3.1.8.888 28.5.4.14.0.-3.12448888884421 29.5.4.14.-1.-3.84221111112248 " +
    "2c.4.2.3.1.-1.448 2d.5.4.1.0.4.f 2e.4.1.2.1.0.88 2f.5.5.13.0.-2.08080810102020204040408080 " +
    "30.8.7.11.0.0.3844448282828282444438 31.8.4.11.1.0.26a22222227 38.8.6.11.0.0.3048848448304884844830 " +
    "3a.4.1.8.1.0.88000088 3b.4.2.9.0.-1.440000448 3f.7.5.11.1.0.7088880810202000002020 " +
    "42.11.8.11.1.0.fc464242447c46414143fe 49.5.3.11.0.0.e444444444e " +
    "54.10.9.11.0.0.ff88888880800800800800800800801c0 " +
    "57.16.15.11.0.0.e70e4204210821081188129012900a500a5004200420 " +
    "59.12.11.11.0.0.e0e4042081101100a00400400400400e0 61.7.7.8.1.0.70888838c8889a6c " +
    "62.8.7.11.0.0.40c0405c64424242426438 63.7.6.8.0.0.3844848080804438 64.8.7.11.0.0.040c04344c848484844e34 " +
    "65.7.6.8.0.0.384484fc80804438 66.6.5.11.1.0.30484040f04040404040f0 " +
    "67.8.7.12.0.-4.364c84844870807c8282c478 68.8.8.11.0.0.40c0405c664242424242e7 69.5.3.11.1.0.4404c44444e " +
    "6b.8.7.11.1.0.40c0405c485060504844ee 6c.5.3.11.1.0.4c44444444e 6d.13.11.8.1.0.598e64444444444444444eee " +
    "6e.8.8.8.0.0.5ce64242424242e7 6f.8.7.8.0.0.3844828282824438 70.8.7.12.0.-4.5ce642424242625c404040e0 " +
    "72.6.5.8.0.0.58e84040404040e0 73.6.5.8.0.0.788880700888c8b0 74.5.4.10.0.0.44f4444452 " +
    "75.8.8.8.0.0.c64242424242473a 76.8.8.8.0.0.e742422424141808 77.12.12.8.0.0.ee7442442224224154088088 " +
    "78.8.7.8.0.0.ee442810282844ee 79.8.8.12.0.-4.f7424224241408081010a0c0",
  ),
  timB18: xfont(
    15,
    4,
    "20.4.0.0.0.0. 44.14.12.13.1.0.ff071c70e70670770770770770770670e71cff0 " +
    "50.11.10.13.1.0.ff073871c71c71c7387f0700700700700700f80 " +
    "59.13.13.13.0.0.fc78783038603c401ec00e800f80070007000700070007001fc0 " +
    "61.9.9.9.0.0.3e0e70e700f0770e70e70ff03b8 65.8.8.9.0.0.3c66e7ffe0e0e0733e " +
    "69.5.5.13.-1.0.70707000f070707070707070f8 6c.6.5.13.0.0.f07070707070707070707070f8 " +
    "6e.11.10.9.0.0.e707f8738738738738738738fbc 6f.9.8.9.0.0.3c66e7e7e7e7e7663c " +
    "72.8.7.9.0.0.ee76707070707070f8 75.11.10.9.0.0.f787387387387387387387f83dc " +
    "79.9.10.13.-1.-4.fbc7187903b03a01e01e00c00c00c0c80d80f00",
  ),
  timB24: xfont(
    20,
    6,
    "20.6.0.0.0.0. 23.13.12.17.0.0.0cc0cc0cc0cc7ff7ff198198198198ffeffe330330330330330 2d.8.6.3.1.5.fcfcfc " +
    "39.12.11.17.0.0.0e03b871c71cf0ef0ef0ef0e70e39e1fe01c03c0380701e0780 " +
    "45.17.15.17.1.0.fffc1e1c1c0c1c041c241c201c601ce01fe01ce01c601c201c221c061c0c1e1cfffc " +
    "46.15.14.17.0.0.fffc381c380c380438243820386038e03fe038e0386038203820380038003800ff00 " +
    "4f.19.16.17.1.0.07e01e78381c781e700ef00fe007e007e007e007e007f00f700e781e381c1e7807e0 " +
    "51.19.17.22.2.-5.07e001e780381c0781e0700e0f00f0e0070e0070e0070e0070e0070f00f0700e0781e0381c01e78007e0003c0001e0001f0000fc0003f8 " +
    "52.18.16.17.1.0.fff01c381c1c1c1c1c1c1c1c1c381c701fc01de01cf01c701c781c3c1c1c1c1eff0f " +
    "61.12.10.12.1.0.3e0670e38e384380f8738e38e38e78ffc718 " +
    "65.11.10.12.1.0.1f0738638e1ce1cffce00e00f007887f01e0 69.7.5.17.1.0.7070700000f070707070707070707070f8 " +
    "6c.7.6.17.0.0.f83838383838383838383838383838387c " +
    "6d.21.19.12.1.0.f3c7877dfc78f1c70e1c70e1c70e1c70e1c70e1c70e1c70e1c70e1cf9f3e " +
    "6f.13.11.12.1.0.1f07bc71ce0ee0ee0ee0ee0ee0e71c7bc1f0 " +
    "70.14.12.17.1.-5.f3877e7ce78770770770770770778e77e738700700700700fc0 " +
    "72.11.10.12.1.0.f7879c73c718700700700700700700700fc0 73.10.8.12.1.0.3e66e2e2f87c3e1f8787c6fc " +
    "74.8.8.16.0.0.08183878ff3838383838383838393e1c 75.14.12.12.1.0.f1e70e70e70e70e70e70e70e70e71e7ef3ce " +
    "78.12.12.12.0.0.fcf7863cc1d81f00f00f01f81bc31c61ef3f " +
    "79.12.12.17.0.-5.fdf78638438c3c81c81d81f00f00f0060060060640ec0f80700",
  ),
  courR17: xfont(
    12,
    3,
    "20.10.0.0.0.0. 2d.10.7.1.1.4.fe 3d.10.8.4.1.3.ff0000ff 41.10.9.10.0.0.7801401402202202203e0410410e38 " +
    "42.10.8.10.1.0.fc4241427c42414142fc 43.10.8.10.1.0.1d63418080808041631c " +
    "44.10.8.10.1.0.f84642414141414246f8 45.10.7.10.1.0.fe4242487848404242fe " +
    "47.10.9.10.1.0.1d06304108008008788104106101e0 49.10.7.10.1.0.fe1010101010101010fe " +
    "4a.10.8.10.1.0.3f040404040484848478 4c.10.8.10.1.0.f82020202020212121ff " +
    "4d.10.9.10.0.0.c18630630550550490490410410e38 4e.10.9.10.0.0.e78610510510490490450450430f30 " +
    "4f.10.8.10.1.0.3c42428181818142423c 50.10.8.10.1.0.fc424141427c404040f8 " +
    "52.10.8.10.1.0.f84442424478444242f3 53.10.7.10.1.0.3a468280700c0282c4b8 " +
    "54.10.7.10.1.0.fe92929210101010107c 56.10.9.10.0.0.e38410410220220220140140080080 " +
    "57.10.9.10.0.0.f78410490490550550550220220220 61.10.7.7.1.0.3844047c84847a 63.10.7.7.1.0.3a46828080423c " +
    "64.10.8.10.1.0.0602023a46828282463b 65.10.7.7.1.0.384482fe80423c 66.10.7.10.2.0.1c2220fc2020202020fc " +
    "67.10.8.10.1.-3.3b46828282463a02023c 68.10.8.10.1.0.c040405c6242424242e7 " +
    "69.10.7.10.1.0.101000701010101010fe 6b.10.8.10.1.0.c040404f4448704844cf " +
    "6c.10.7.10.1.0.701010101010101010fe 6e.10.8.7.1.0.dc6242424242e7 6f.10.7.7.1.0.38448282824438 " +
    "72.10.8.7.1.0.ee3120202020fc 73.10.6.7.2.0.7c8480780484f8 74.10.8.9.0.0.2020fe20202020211e " +
    "75.10.8.7.1.0.c642424242463b 77.10.9.7.0.0.e384104902a02a0360220 " +
    "79.10.9.10.0.-3.e38410220220140140080080100780",
  ),
  lutRS14: xfont(
    13,
    2,
    "20.9.0.0.0.0. 23.9.8.10.0.0.1212127f2424fe484848 2c.9.3.4.3.-2.222c 2d.9.7.1.1.4.fe 2e.9.1.2.4.0.88 " +
    "2f.9.6.12.2.-1.040408081010202040408080 39.9.6.10.1.0.30488484844c34048870 3a.9.1.7.4.0.8800088 " +
    "44.9.6.10.2.0.f08884848484848488f0 45.9.6.10.2.0.fc808080f880808080fc 46.9.6.10.2.0.fc80808080fc80808080 " +
    "47.9.7.10.1.0.3c42808080828282423e 4c.9.6.10.2.0.808080808080808080fc 4d.9.7.10.1.0.c6c6aaaaaaaa92928282 " +
    "4f.9.7.10.1.0.38448282828282824438 52.9.6.10.2.0.f884848488f088888484 53.9.7.10.1.0.7c828080601c0202827c " +
    "55.9.7.10.1.0.82828282828282824438 61.9.8.8.1.0.7804047c84848c73 62.9.7.11.1.0.808080b8c48282828284f8 " +
    "63.9.7.8.1.0.3c4280808080423c 64.9.7.11.1.0.0202023e4282828282463a 65.9.7.8.1.0.3c4282fe8080423c " +
    "66.9.7.11.1.0.1e202020fe202020202020 68.9.7.11.1.0.8080809ca6c28282828282 69.9.4.11.2.0.110f1111111 " +
    "6c.9.4.11.1.0.f1111111111 6d.9.7.8.1.0.a4da929292929292 6e.9.7.8.1.0.9ca6c28282828282 " +
    "6f.9.7.8.1.0.3844828282824438 70.9.7.10.1.-2.98a4c282828284f88080 71.9.7.10.1.-2.3e42828282864a320202 " +
    "72.9.6.8.2.0.8cb4c08080808080 73.9.7.8.1.0.7c8280700c02827c 74.9.7.10.1.0.1010fe1010101010100e " +
    "75.9.7.8.1.0.828282828286ca72 77.9.7.8.1.0.829292aaaa444444 78.9.7.8.1.0.8244281028448282 " +
    "79.9.7.10.1.-2.82824444282810102060",
  ),
};

/** Mosaic 2.x's 25-frame spinning globe (src/pixmaps/icon.*.xpm), cropped to 52×58 and packed side by side. */
const GLOBE_FRAMES =
  "data:image/png;base64," +
  "iVBORw0KGgoAAAANSUhEUgAABRQAAAA6CAMAAAD2piU7AAADAFBMVEUAAAAlJEopJW8qIYsxH7NLUbFRUYxaU1dvdqBxf8p4cGuSntOX" +
  "lqCfh2Kjsde1wNHN4fkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANzfUzAAAAEXRSTlMA/////////////////////xAVQKEAACImSURBVHja7Z2JkuQo" +
  "DobLYAS28+j3f9pF4jCHwODuzqnoLU/sROxufiUQ4rc4/fU18yxCfM0+P8wP88P8MP8osywWmsQcImaL9hk7t5jlH2P+NV//a3Egvm+f" +
  "+2GCr6eof49ZvrGd5cdv/1yb/vS5b64HloIpKtqZYI67jLT/TDCK7MzW55YPlnt2xCfKRo6bZ6br8yFfox39Xct2sz7iA+1zt03FX9eD" +
  "e3aWP+YD6R7BP2hJHaqAOohUgIbUYcYYCWrbXodjRuxI+/vj9f71ixi4ZMjA8QufY1PXjPv9C3//OjYAST5oMxKAfv+m328KJLlNtBgw" +
  "Jvz992uzgLzydfw9GjAK6vYpff16xd/bvy/LJmV98H6/X/R7Pg7Y9nk9DmMMNGOn3aboONmIN2gzrRC1duAGM2Wn2xf+WP+58FuTER9h" +
  "nMbfsAM3fPARhikbioDtpwBKuf/Yf4Vnwx5LhjYbcEvKCGIgcu4x+FiozciKUb7HU+H6dlLgjZKCdvSWdYaMcRzWw0mEFQlfNlUzEcLf" +
  "ew0iUUEfLL2yqaCJXhY30/Nbormoivb3xruuYUcmv/cFcgC2j2EY/L+O5PfmbFJqIK5sr1Bh9+chbyCyUzGhurZl0rBJmapsKLpWpVVo" +
  "GzVQNhRdGRrojIMQo0bFOFi6cZAEqfFlUx0ms+Tbp2VHVmbyNu3ZKbpD9IEaq0+3n0qRMll9Np8g8DHqf184rm1HJlDhA2eH9Rvbpj07" +
  "jlFsHGzt9pGuLkqVfjOMHV+bpoyGlCdNY33JmoAtQJX6dhlKtA6GaRQtqopjKC/r2vGZHPX4kbIB9mlUiRdKBNDrsecDgJDKoUYAdP0m" +
  "/d+Pv3eZZXgNOyavjzLM3+8w8c87SQTJvVEzxv/+jZlrkYk2mXfMREH00oqUeR2k0f14K+pjUEQvQrQsWzN2ajMXscP3hSlmucEI8QcY" +
  "edW5eUaIW3b+fn3EJ+zI4IKl/7hIWDwjLpmyM0g/gdVmDhTFimnbsapo7FCvaaekrCr6LFaN2TEOODWRqCVjTiv2PeTzD+Nelr4vtPwm" +
  "hIkF2vL+k9kBXx+IBqCQRK5s+DI0JNSbgRFBIE0/7Ij7ZQFot1LK+MzyQBP94DnLZsfn9F66DLikPi8nossAEctmp4iofYYgb0dcxmjd" +
  "F8RAXyjrM2xHzNvJGXmDKeL679pxL5m/6oN5RvrQ6U5LFo06zog55vgQo24wif/+qg9u2ykZlNGJstGEwQZmgjk2nC94mWvmLBvJ6GG0" +
  "lOPMQSUT/r+NxaiIb6VxOyLK6ISdceZDdsSHmOUb2/m9sn3518LA8lls05uM+JCdf40RH2Johm+KsZOWmCROMTTcNmaK8dnrXNlsatnv" +
  "CXz73GHEd2XEHTvi+9bng8wixjYVpL7+CPOdyyZ+/Ibr4UrNMQcuKz3mGFzK2cwcg0UTyxwDpImTPhDfmLlTnxEJ+RN2vrPfBE7Aj+7/" +
  "CZOQIP4tRn5jO/fKtnyiPhIX7+YYO+C2yyxzDK0tPeaYh01hYZlkAKctb/jt+zI36iNv2JGfsvMRxiYVMH3kjxLSjzDwIUb+Y3Y+xVgR" +
  "mWRo3WeSQVE8Jpnj/Zq2c5jrIXr5yG/dPt+5b3/fvmCno+XyIUZ8X0Z8qj7f2W/zZZuP6y+Y10Qccb9mmfe8juJyDvzE9Xeuz2cYysrr" +
  "yKXNjZPMbp9JZqfnh/k/YiQXWH0GDzodkwyNuCcZux2JEez9iU8z8QUuWX52GcH6rc/I/5QBuMP0lu14xu10/K8Z3OIrKnWzldFuq+wo" +
  "s++kiaCmGG0Rra25GQYh+vc44582A7UPtDO0j9uxHtCAu2D2cTv0IqHdMzN+wwai3d8zjC3cPGNAts9GM4zzmYI5xlJPqpRojrhrRvs2" +
  "Fa3k8leLabWP3bj+YmO0o4t4UION0Y72NOJa9+ywsaNj6YbjmqKTnuGy0e7YSWbfJW6pnWMw2CxmHTFhB5zAwTiDcyRu+7fev8YcZ/sO" +
  "1cWKomjIYmVoj+Gm5DBzRqitmBi1s58Sp4fLpoECrtUdKgbwvSDxaJSjhvzmlIoePWhnj22KTTTqaxc84VjPIBO0t80Aw1hTa/s4fmXH" +
  "ydtzN/50zhBDcWD7tQ28xpKfgWJUGxlsHcVKaSVwCdNqUzwzysTbM0Icsx1bEdd7wrByxcSbj+spJsrbY28xUDHq7ECjjFy9vLUkjok3" +
  "Cmt3hhMGmdh7MLkYZgIk9Lgdm8AptXpbI0oaMiSjQmcdYRJ5G2YSfSMBGmGcj32I2oOmA4x3G+zt3lAycPpa6oaSVnZcJcIDeojZwWeJ" +
  "M74GK1TnyS0YbZ/YoDwjGeZpU/94OHDQDjqZKH7RvLajfYPiAeFV8mXbZGknKhXuRgQuu8zFKsnemm/HV5FdZkwjdl7H62D6wqOnpHaT" +
  "PLD69ng0VbH0NZ4R3S+UtGKsdx2EIoeFG7HjTibvOJ8GvJLWfc73BGgrac3oGJ8uFRlhXPLmn7F+qkPK540NZC9x0GjOBIZhTM6c8uZt" +
  "iWs7ECMupD6XDLhj4D4I8CzsAANBQEhOd26ao2BIEU+hsk2rYcCOFKm8SXnJ7D4dTR5x6WufV18wha9pcKoSbIShyExEkWO2miGd8q9U" +
  "MVS2VN5G65M8hs0vTb6eo3OIZiAq5pGLIvWFx7OvinhWPB9j5PLG9W7IpwOEY0yqv1c+sIMY49TNEMeqfMXQHQqaLltwonjJaBc0wkbQ" +
  "87k/xxgdozpmMAO6AyRU6xq7+EiMJskbGRvUN1gTipuITN/Cp76lw7qaSTuqFiHgsI2g0etk1oE0XfWxR3Ujf8BF2c5LOJ4uHVHAMXnZ" +
  "UqUCfNUxqpiXLYwx00dfMFpDxVyVLXNyM1cs7OC0gUp/vzJqZe3IUhO1So0JcWnHydSGwwzhr10cYRCzfX6VzTjI2ieVqhDg4jJGC3nj" +
  "6pMPuXWe8z2pM1XM43gfZf851e1Jswn97DLkFH0lhS3NLoUTRa9uj4dBxeLiDVIG597oYhlDevVsxLXMGJpGS+YQns/LPidzdWMVrow3" +
  "9/5dU2y/6j/apy8UOIafXK2ZZPxDqeIIo4uOB5pbslYy0bfdT74Z1empQqWM1YwY1Ub5xBT6dtw9Prt/1Vt5W1lG5UxsIkVTIzYk5H7J" +
  "5FpFA/AeIzhRvPKB1gzRr8/ulmVmGTfzliHiiqGWyUSRY6BgnLqp9RRScWknqKJq56QZk+tbEMWqbEvO5JrjjPV9UOV8T8O9UdP0MpuD" +
  "9MWzIWcYVYyTl0siio/HTiNcbgl2SxicAdHgsjdnxxZsr5fD0vSSTrU7JQ3q9rSUZNoUinu9IJ8PAMUwItE3p1NrjjG+FomvY+uv0J5b" +
  "LRidhKdQg4wtf9YVdkZ9a6ZMRrTujYHwFjI/AFIbTkWujVwxZSwkfWybFdt2XVdORTJm8U3kxM2OHOx0kq4XoQs7p/BYG/6et2ruLqvP" +
  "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" +
  "smAAAAAASUVORK5CYII=";

type FontKey = keyof typeof FONTS;

function glyphOf(font: XFont, ch: string) {
  return font.glyphs.get(ch) ?? (font.glyphs.get(" ") as Glyph);
}

function measure(text: string, key: FontKey) {
  const font = FONTS[key];
  let w = 0;
  for (const ch of text) w += glyphOf(font, ch).dw;
  return w;
}

const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;

/** One SVG path for a whole string: a 1px-tall rectangle per run of ink. */
function glyphPath(text: string, key: FontKey) {
  const font = FONTS[key];
  const parts: string[] = [];
  let x = 0;
  for (const ch of text) {
    const g = glyphOf(font, ch);
    const top = font.ascent - (g.yo + g.h);
    g.rows.forEach((row, r) => {
      const on = (k: number) => (row >> (g.bits - 1 - k)) & 1;
      let k = 0;
      while (k < g.w) {
        if (!on(k)) {
          k++;
          continue;
        }
        let end = k;
        while (end < g.w && on(end)) end++;
        parts.push(rect(x + g.xo + k, top + r, end - k, 1));
        k = end;
      }
    });
    x += g.dw;
  }
  return parts.join("");
}

/** Motif's insensitive text: a 50% stipple over the ink. */
const STIPPLE: CSSProperties = {
  maskImage: DITHER_50,
  WebkitMaskImage: DITHER_50,
  maskSize: "2px 2px",
  WebkitMaskSize: "2px 2px",
};

/** Bitmap text with its baseline at `baseline` (glyphs may overhang the box). */
function XText({
  text,
  font,
  x,
  baseline,
  color = "#000",
  dim,
}: {
  text: string;
  font: FontKey;
  x: number;
  baseline: number;
  color?: string;
  dim?: boolean;
}) {
  const f = FONTS[font];
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute"
      width={Math.max(measure(text, font), 1)}
      height={f.ascent + f.descent}
      shapeRendering="crispEdges"
      style={{ left: x, top: baseline - f.ascent, overflow: "visible", ...(dim ? STIPPLE : null) }}
    >
      <path d={glyphPath(text, font)} fill={color} />
    </svg>
  );
}

/* ─── Motif shadows ───────────────────────────────────────────────────────── */

/**
 * XmeDrawShadows: `t` rings; the top-left color owns the top-right and
 * bottom-left corner pixels, the bottom-right color is drawn last.
 */
function Bevel({
  w,
  h,
  t = 2,
  tl,
  br,
  x = 0,
  y = 0,
}: {
  w: number;
  h: number;
  t?: number;
  tl: string;
  br: string;
  x?: number;
  y?: number;
}) {
  let light = "";
  let dark = "";
  for (let i = 0; i < t; i++) {
    light += rect(0, i, w - i, 1) + rect(i, 0, 1, h - i);
    dark += rect(i + 1, h - 1 - i, w - i - 1, 1) + rect(w - 1 - i, i + 1, 1, h - i - 1);
  }
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute"
      width={w}
      height={h}
      shapeRendering="crispEdges"
      style={{ left: x, top: y }}
    >
      <path d={light} fill={tl} />
      <path d={dark} fill={br} />
    </svg>
  );
}

/* ─── Cursors (X11 cursor font, with their masks, drawn 1:1) ──────────────── */

const X_LEFT_PTR: Bitmap = [
  "oo........",
  "o#o.......",
  "o##o......",
  "o###o.....",
  "o####o....",
  "o#####o...",
  "o######o..",
  "o#######o.",
  "o########o",
  "o#####oooo",
  "o##o##o...",
  "o#o.o##o..",
  "oo..o##o..",
  ".....o##o.",
  ".....o##o.",
  "......oo..",
];

/** XC_hand2: Mosaic's cursor over anchors. */
const X_HAND2: Bitmap = [
  ".oooooooo.......",
  "o########o......",
  "#oooooooo#o.....",
  "o######ooo#o....",
  ".oo#ooooooo#o...",
  "...o###oooo#o...",
  "..o#ooooooo#o...",
  "...o###ooo#o#o..",
  "..o#ooooo#ooo#o.",
  "...o##oo#ooooo#o",
  "....oo##ooooo#o.",
  ".....o#oo#oo#o..",
  "......o#ooo#o...",
  ".......o#o#o....",
  "........o#o.....",
  ".........o......",
];

/** XC_watch: Mosaic's busy cursor. */
const X_WATCH: Bitmap = [
  "..o########o....",
  "..o########o....",
  "..o########o....",
  ".o##########o...",
  "o##oooo#ooo##o..",
  "##ooooo#oooo##oo",
  "#oooooo#ooooo###",
  "#ooooo###oooo###",
  "#ooooo###oooo###",
  "#oooo#ooooooo###",
  "##oo#ooooooo##oo",
  "o##oooooooo##o..",
  ".o##########o...",
  "..o########o....",
  "..o########o....",
  "..o########o....",
];

const CURSOR = {
  arrow: bitmapCursor(X_LEFT_PTR, [1, 1], 1),
  hand: bitmapCursor(X_HAND2, [0, 1], 1, "pointer"),
  watch: bitmapCursor(X_WATCH, [15, 9], 1, "wait"),
};

/* ─── Geometry ────────────────────────────────────────────────────────────── */

const SCENE_W = 490;
// Trimmed 40px from a full window so it stays at 1× on laptop screens.
const SCENE_H = 460;
export const MOSAIC_SIZE = { width: SCENE_W, height: SCENE_H };

const R = 7; // mwm resize border
const TITLE_H = 17; // "fixed" 6x13 + 4
const CORNER = R + TITLE_H; // resize handles end level with the title bar

/** The Mosaic form (mwm's client window), in scene coordinates. */
const FORM = { left: R, top: R + TITLE_H, width: SCENE_W - 2 * R, height: SCENE_H - 2 * R - TITLE_H };

// Inside the form (gui.c: title label 13/10, text field 9/9/8, URL label 16,
// URL field 12/8/8, logo 8/7, HTML view 7 all round, bottom form 10/2).
const MENUBAR_H = 26;
const FIELD_LEFT = 132;
const FIELD_W = 257;
const FIELD_H = 29;
const LOGO = { left: 397, top: 34, size: 72 };
const HTML = { left: 7, top: 113, width: 462, height: 261 };
const VBAR_W = 22; // *Vbar*width
const VIEW_H = HTML.height - 4;
const BOTTOM = 376;

/** The document view's origin in scene coordinates (inside the 2px frame). */
const VIEW_LEFT = FORM.left + HTML.left + 2;
const VIEW_TOP = FORM.top + HTML.top + 2;

const MARGIN = 20; // HTML widget margins
const SCROLL_STEP = 18; // DEFAULT_INCREMENT

const ROW_H = 24; // menu items and option button: 2 + 2 + 16 + 2 + 2

/* ─── The page ────────────────────────────────────────────────────────────── */

const DOCS = "http://www.ncsa.uiuc.edu/SDG/Software/Mosaic/Docs/fill-out-forms/";
const FORM_URL = `${DOCS}example-9.html`;
const POST_HOST = "hoohoo.ncsa.uiuc.edu";
const POST_URL = `http://${POST_HOST}/htbin-post/post-query`;

const WHAT = ["Drink Coffee", "Read A Book", "Take A Walk", "Buy A Bagel", "Watch TV"] as const;
const WHO = ["Marc", "Eric", "George", "Aleks", "Jon", "Chouck"] as const;
const WHAT_DEFAULT = 1; // <OPTION SELECTED> Read A Book
const WHO_DEFAULT = 3; // <OPTION SELECTED> Aleks

interface Run {
  font: FontKey;
  x: number;
  /** Baseline. */
  y: number;
  text: string;
  href?: string;
}

interface Doc {
  runs: Run[];
  /** Tops of <HR> lines (each 19px tall). */
  rules: number[];
  /** Tops of <LI> lines. */
  bullets: number[];
  height: number;
}

// Laid out for a 436px view with HTMLformat.c's rules (see the header).
const FORM_DOC: Doc = {
  runs: [
    { font: "timB24", x: 20, y: 42, text: "Fill-Out Form Example #9" },
    { font: "timR17", x: 20, y: 80, text: "This is another fill-out form example, with option menus." },
    { font: "timB18", x: 20, y: 154, text: "Your Daily Planner" },
    { font: "timR17", x: 20, y: 194, text: "What would you like to do today?" },
    { font: "timR17", x: 20, y: 235, text: "Who would you like to do it with?" },
    { font: "timR17", x: 20, y: 320, text: "To submit your choices, press this button:" },
    { font: "timR17", x: 408, y: 320, text: "." },
    { font: "timR17", x: 20, y: 365, text: "To reset the form, press this button:" },
    { font: "timR17", x: 306, y: 365, text: "." },
    { font: "timR17", x: 20, y: 442, text: "Things you may want to note:" },
    { font: "timR17", x: 68, y: 478, text: "Whitespace is cleaned (supposedly)." },
    { font: "timR17", x: 68, y: 497, text: "If you don't specify any of the" },
    { font: "courR17", x: 267, y: 497, text: "OPTION" },
    { font: "timR17", x: 327, y: 497, text: "s as" },
    { font: "courR17", x: 68, y: 516, text: "SELECTED" },
    { font: "timR17", x: 148, y: 516, text: ", the first option will be the default." },
    { font: "timR17", x: 20, y: 552, text: "Back to example 8", href: `${DOCS}example-8.html` },
    { font: "timR17", x: 141, y: 552, text: ";" },
    { font: "timR17", x: 149, y: 552, text: "forward to example 10", href: `${DOCS}example-10.html` },
    { font: "timR17", x: 298, y: 552, text: "." },
  ],
  rules: [101, 391],
  bullets: [463, 482],
  height: 593,
};

/** Widgets on the form page (document coordinates of the Motif widgets). */
const WIDGETS = {
  what: { x: 255, y: 177 }, // option menu row column at 248; label gadget 4px + spacing 3
  who: { x: 77, y: 258 }, // inside <DL><DD>, indented 3 × Times' widest glyph
  submit: { x: 298, y: 303 },
  reset: { x: 259, y: 348 },
};

/** NCSA httpd's cgi-src/post-query.c, answering the POST. */
function resultsDoc(what: string, who: string): Doc {
  return {
    runs: [
      { font: "timB24", x: 20, y: 42, text: "Query Results" },
      { font: "timR17", x: 20, y: 80, text: "You submitted the following name/value pairs:" },
      { font: "courR17", x: 68, y: 116, text: `what-to-do = ${what}` },
      { font: "courR17", x: 68, y: 135, text: `who-to-do-it-with = ${who}` },
    ],
    rules: [],
    bullets: [101, 120],
    height: 176,
  };
}

function responseBytes(what: string, who: string) {
  const body =
    "<H1>Query Results</H1>You submitted the following name/value pairs:<p>\n<ul>\n" +
    `<li> <code>what-to-do = ${what}</code>\n<li> <code>who-to-do-it-with = ${who}</code>\n</ul>\n`;
  return "HTTP/1.0 200 OK\r\nContent-type: text/html\r\n\r\n".length + body.length;
}

/** XFillArc of an 8×8 box: Times' bullet (max lbearing + rbearing = 17, halved). */
const BULLET: Bitmap = ["..####..", ".######.", "########", "########", "########", "########", ".######.", "..####.."];

/* ─── mwm frame ───────────────────────────────────────────────────────────── */

function mwmFrame() {
  const light: string[] = [];
  const dark: string[] = [];
  const L = (x: number, y: number, w: number, h: number) => light.push(rect(x, y, w, h));
  const D = (x: number, y: number, w: number, h: number) => dark.push(rect(x, y, w, h));
  /** BevelRectangle with per-side widths (top/left light, bottom/right dark). */
  const bevel = (x: number, y: number, w: number, h: number, top: number, right: number, bottom: number, left: number) => {
    for (let i = 0; i < top; i++) L(x, y + i, w - i, 1);
    for (let i = 0; i < left; i++) L(x + i, y, 1, h - i);
    for (let i = 0; i < bottom; i++) D(x + i + 1, y + h - 1 - i, w - i - 1, 1);
    for (let i = 0; i < right; i++) D(x + w - 1 - i, y + i + 1, 1, h - i - 1);
  };
  const W = SCENE_W;
  const H = SCENE_H;
  const C = CORNER;

  // Resize handles (WmGraphics.c StretcherCorner, recessed style).
  L(0, 0, C, 1); // NW
  L(1, 1, C - 2, 1);
  L(0, 1, 1, C - 1);
  L(1, 2, 1, C - 3);
  D(1, C - 1, R - 1, 1);
  D(R - 1, R - 1, 1, C - R);
  D(R, R - 1, C - R, 1);
  D(C - 1, 1, 1, R - 2);
  let x = W - C; // NE
  L(x, 0, C, 1);
  L(x + 1, 1, C - 2, 1);
  L(x, 1, 1, R - 1);
  L(x + C - R, R, 1, C - R);
  D(x + C - R + 1, C - 1, R - 1, 1);
  D(x + C - 1, 1, 1, C - 2);
  D(x + C - 2, 2, 1, C - 3);
  D(x + 1, R - 1, C - R, 1);
  const y = H - C; // SE
  L(x, y + C - R, C - R + 1, 1);
  L(x + C - R, y, 1, C - R);
  L(x + C - R + 1, y, R - 2, 1);
  L(x, y + C - R + 1, 1, R - 2);
  D(x + 1, y + C - 2, C - 1, 1);
  D(x, y + C - 1, C, 1);
  D(x + C - 2, y + 1, 1, C - 3);
  D(x + C - 1, y, 1, C - 2);
  x = 0; // SW
  L(x, y, R, 1);
  L(x, y + 1, 1, C - 1);
  L(x + 1, y + 1, 1, C - 2);
  L(x + R, y + C - R, C - R, 1);
  D(x + R - 1, y + 1, 1, C - R);
  D(x + C - 1, y + C - R + 1, 1, R - 1);
  D(x + 2, y + C - 2, C - 3, 1);
  D(x + 1, y + C - 1, C - 2, 1);
  bevel(C, 0, W - 2 * C, R, 2, 1, 1, 1); // N
  bevel(W - R, C, R, H - 2 * C, 1, 2, 1, 1); // E
  bevel(C, H - R, W - 2 * C, R, 1, 1, 2, 1); // S
  bevel(0, C, R, H - 2 * C, 1, 1, 1, 2); // W

  // Title bar: window menu, title, minimize, maximize (1px bevels each).
  const T = TITLE_H;
  bevel(R, R, T, T, 1, 1, 1, 1);
  bevel(R + 4, R + 6, T - 8, 4, 1, 1, 1, 1); // BevelSystemButton: the "—" bar
  bevel(R + T, R, W - 2 * R - 3 * T, T, 1, 1, 1, 1);
  x = W - R - 2 * T;
  bevel(x, R, T, T, 1, 1, 1, 1);
  bevel(x + 6, R + 6, 4, 4, 1, 1, 1, 1); // BevelMinimizeButton
  x = W - R - T;
  bevel(x, R, T, T, 1, 1, 1, 1);
  bevel(x + 4, R + 4, T - 8, T - 8, 1, 1, 1, 1); // BevelMaximizeButton
  return { light: light.join(""), dark: dark.join("") };
}

const MWM_FRAME = mwmFrame();
const WINDOW_TITLE = "NCSA Mosaic: Document View";

function MwmFrame() {
  const titleX = R + TITLE_H + Math.floor((SCENE_W - 2 * R - 3 * TITLE_H - measure(WINDOW_TITLE, "fixed13")) / 2);
  return (
    <>
      <svg
        aria-hidden
        className="absolute inset-0"
        width={SCENE_W}
        height={SCENE_H}
        shapeRendering="crispEdges"
      >
        <rect width={SCENE_W} height={SCENE_H} fill={MWM} />
        <path d={MWM_FRAME.light} fill={MWM_TS} />
        <path d={MWM_FRAME.dark} fill={MWM_BS} />
      </svg>
      {/* 1px shadow + 1px padding above the 13px "fixed" line. */}
      <XText text={WINDOW_TITLE} font="fixed13" x={titleX} baseline={R + 2 + 11} color="#fff" />
    </>
  );
}

/* ─── Motif widgets ───────────────────────────────────────────────────────── */

const inside = (r: DOMRect, e: { clientX: number; clientY: number }) =>
  e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;

/**
 * XmPushButton: shadow 2, margins 2, no highlight ring (Mosaic sets
 * highlightThickness 0). Armed, the bevel flips and the face fills with the
 * arm color; the label stays put.
 */
function PushButton({
  label,
  x,
  y,
  disabled,
  onActivate,
  children,
  width,
  height = ROW_H,
}: {
  label: string;
  x: number;
  y: number;
  disabled?: boolean;
  onActivate?: () => void;
  children?: ReactNode;
  width?: number;
  height?: number;
}) {
  const [held, setHeld] = useState(false);
  const [armed, setArmed] = useState(false);
  const w = width ?? measure(label, "helvR14") + 8;
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-disabled={disabled || undefined}
      className="absolute touch-none outline-none"
      style={{ left: x, top: y, width: w, height, background: armed ? ARM : BG }}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setHeld(true);
        setArmed(true);
      }}
      onPointerMove={(e) => {
        if (held) setArmed(inside(e.currentTarget.getBoundingClientRect(), e));
      }}
      onPointerUp={(e) => {
        if (!held) return;
        setHeld(false);
        setArmed(false);
        if (inside(e.currentTarget.getBoundingClientRect(), e)) onActivate?.();
      }}
      onPointerCancel={() => {
        setHeld(false);
        setArmed(false);
      }}
      onKeyDown={(e) => {
        if (disabled || (e.key !== " " && e.key !== "Enter")) return;
        e.preventDefault();
        onActivate?.();
      }}
    >
      <Bevel w={w} h={height} tl={armed ? BS : TS} br={armed ? TS : BS} />
      {children ?? <XText text={label} font="helvR14" x={4} baseline={17} color={BUTTON} dim={disabled} />}
    </div>
  );
}

/** A read-only XmTextField: sunken, #9C9C9C, LucidaTypewriter 14, clipped. */
function TextField({ y, value }: { y: number; value: string }) {
  return (
    <div className="absolute" style={{ left: FIELD_LEFT, top: y, width: FIELD_W, height: FIELD_H, background: FIELD }}>
      <Bevel w={FIELD_W} h={FIELD_H} tl={FIELD_BS} br={TS} />
      <div className="absolute overflow-hidden" style={{ left: 7, top: 2, width: FIELD_W - 14, height: FIELD_H - 4 }}>
        <XText text={value} font="lutRS14" x={0} baseline={5 + 13} />
      </div>
    </div>
  );
}

const MENUS = [
  { label: "File", x: 5 },
  { label: "Options", x: 45 },
  { label: "Navigate", x: 116 },
  { label: "Annotate", x: 193 },
];

/** XmMenuBar: bold-oblique titles, 7px apart, Help pinned right, mnemonics underlined. */
function MenuBar() {
  const titles = [...MENUS, { label: "Help", x: FORM.width - 5 - (measure("Help", "helvBO14") + 9) }];
  return (
    <div className="absolute" style={{ left: 0, top: 0, width: FORM.width, height: MENUBAR_H }}>
      <Bevel w={FORM.width} h={MENUBAR_H} tl={TS} br={BS} />
      {titles.map(({ label, x }) => (
        <div key={label} className="absolute" style={{ left: x + 5, top: 2 }}>
          <XText text={label} font="helvBO14" x={0} baseline={16} />
          <div
            className="absolute bg-black"
            style={{ left: 0, top: 17, width: glyphOf(FONTS.helvBO14, label[0]).dw - 1, height: 1 }}
          />
        </div>
      ))}
    </div>
  );
}

/** The logo push button: 64px pixmap in a 2px bevel, twirling while loading. */
function Logo({ frame, onPress }: { frame: number; onPress: () => void }) {
  return (
    <PushButton label="NCSA Mosaic" x={LOGO.left} y={LOGO.top} width={LOGO.size} height={LOGO.size} onActivate={onPress}>
      <div className="absolute" style={{ left: 4, top: 4, width: 64, height: 64, background: BG }}>
        <div
          aria-hidden
          className="absolute"
          style={{
            left: 6,
            top: 3,
            width: 52,
            height: 58,
            backgroundImage: `url(${GLOBE_FRAMES})`,
            backgroundSize: `${52 * 25}px 58px`,
            backgroundPosition: `${-52 * frame}px 0`,
            imageRendering: "pixelated",
          }}
        />
      </div>
    </PushButton>
  );
}

/* ─── Scroll bar ──────────────────────────────────────────────────────────── */

/** An 18px Motif arrow: light leading edge, dark trailing edge and base. */
function arrowBitmap(up: boolean): Bitmap {
  const rows = Array.from({ length: 18 }, () => ".".repeat(18).split(""));
  for (let i = 0; i < 14; i++) {
    const w = 2 + 2 * Math.floor(i / 2);
    const y = up ? 2 + i : 15 - i;
    const x0 = 9 - w / 2;
    for (let x = x0; x < x0 + w; x++) rows[y][x] = "f";
    rows[y][x0] = "l";
    rows[y][x0 + w - 1] = "d";
    if (i === 13) for (let x = x0; x < x0 + w; x++) rows[y][x] = up ? "d" : "l";
  }
  return rows.map((r) => r.join(""));
}

const ARROW_UP = arrowBitmap(true);
const ARROW_DOWN = arrowBitmap(false);

/** Press-and-hold repeat. `step` returns false when there is nothing left to do. */
function useAutoRepeat(step: () => boolean) {
  const timer = useRef<number | undefined>(undefined);
  const stepRef = useRef(step);
  useEffect(() => {
    stepRef.current = step;
  });
  useEffect(() => {
    const pending = timer;
    return () => {
      window.clearTimeout(pending.current);
      window.clearInterval(pending.current);
    };
  }, []);
  const stop = () => {
    window.clearTimeout(timer.current);
    window.clearInterval(timer.current);
  };
  const start = () => {
    stop();
    if (!stepRef.current()) return;
    // XmScrollBar: initialDelay 250ms, repeatDelay 50ms.
    timer.current = window.setTimeout(() => {
      timer.current = window.setInterval(() => {
        if (!stepRef.current()) stop();
      }, 50);
    }, 250);
  };
  return { start, stop };
}

function ScrollArrow({ up, y, onStep }: { up: boolean; y: number; onStep: () => boolean }) {
  const [down, setDown] = useState(false);
  const { start, stop } = useAutoRepeat(onStep);
  return (
    <div
      className="absolute touch-none"
      style={{ left: 2, top: y, width: 18, height: 18 }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDown(true);
        start();
      }}
      onPointerUp={() => {
        setDown(false);
        stop();
      }}
      onPointerCancel={() => {
        setDown(false);
        stop();
      }}
    >
      <PixelArt
        rows={up ? ARROW_UP : ARROW_DOWN}
        palette={{ l: down ? BS : TS, d: down ? TS : BS, f: BG }}
      />
    </div>
  );
}

function ScrollBar({
  scroll,
  maxScroll,
  docHeight,
  onScroll,
}: {
  scroll: number;
  maxScroll: number;
  docHeight: number;
  onScroll: (to: number) => boolean;
}) {
  const height = HTML.height;
  const trackTop = 20;
  const trackH = height - 40;
  const thumbH = Math.max(8, Math.round((trackH * VIEW_H) / docHeight));
  const thumbTop = trackTop + Math.round(((trackH - thumbH) * scroll) / Math.max(maxScroll, 1));
  const drag = useRef<{ y: number; scroll: number } | null>(null);
  const press = useRef({ y: 0, page: 0 });
  // Paging repeats until the slider arrives under the pointer.
  const trough = useAutoRepeat(() => {
    const { y, page } = press.current;
    const top = thumbTop - trackTop;
    if ((page < 0 && y >= top) || (page > 0 && y < top + thumbH)) return false;
    return onScroll(scroll + page);
  });

  return (
    <div
      className="absolute"
      style={{ left: HTML.left + HTML.width - VBAR_W, top: HTML.top, width: VBAR_W, height, background: TROUGH }}
    >
      <Bevel w={VBAR_W} h={height} tl={BS} br={TS} />
      <div
        className="absolute touch-none"
        style={{ left: 2, top: trackTop, width: 18, height: trackH }}
        onPointerDown={(e) => {
          if (e.button !== 0 || e.target !== e.currentTarget) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const box = e.currentTarget.getBoundingClientRect();
          const y = ((e.clientY - box.top) * trackH) / box.height;
          press.current = { y, page: y < thumbTop - trackTop ? -VIEW_H : VIEW_H };
          trough.start();
        }}
        onPointerUp={trough.stop}
        onPointerCancel={trough.stop}
      >
        <div
          className="absolute touch-none"
          style={{ left: 0, top: thumbTop - trackTop, width: 18, height: thumbH, background: BG }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { y: e.clientY, scroll };
          }}
          onPointerMove={(e) => {
            const start = drag.current;
            if (!start) return;
            const zoom = e.currentTarget.getBoundingClientRect().height / thumbH;
            const dy = (e.clientY - start.y) / zoom;
            onScroll(start.scroll + (dy * maxScroll) / Math.max(trackH - thumbH, 1));
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <Bevel w={18} h={thumbH} tl={TS} br={BS} />
        </div>
      </div>
      <ScrollArrow up y={2} onStep={() => onScroll(scroll - SCROLL_STEP)} />
      <ScrollArrow up={false} y={height - 20} onStep={() => onScroll(scroll + SCROLL_STEP)} />
    </div>
  );
}

/* ─── Option menu ─────────────────────────────────────────────────────────── */

/**
 * One SELECT. Each gets its own tracker so dragging across the other option
 * button never swaps menus (that's menu-bar behavior, not Motif's). The layer
 * spans the scene: the button is clipped to the document view, the pulldown
 * floats above everything like an override-redirect X window.
 */
function OptionMenu({
  id,
  options,
  value,
  onChange,
  at,
  scroll,
  onPosted,
  onWheel,
}: {
  id: string;
  options: readonly string[];
  value: number;
  onChange: (index: number) => void;
  at: { x: number; y: number };
  scroll: number;
  onPosted: (posted: boolean) => void;
  onWheel: (e: WheelEvent<HTMLElement>) => void;
}) {
  const { rootRef, state, isLit, triggerProps, menuProps, itemProps, openMenu, setHighlight } =
    useMenuTracking<HTMLDivElement>({
      sticky: true,
      keyboard: true,
      itemCount: () => options.length,
      initialHighlight: () => value,
      onChoose: (_, index) => onChange(index),
      onOpenChange: (menu) => onPosted(menu !== null),
    });

  const open = state.menu === id;
  const textW = Math.max(...options.map((o) => measure(o, "helvBO14")));
  // Option button: shadow 2 + margin 2 each side, label, and a square
  // cascade area (text height + 2 × shadow) plus 4px in the right margin.
  const buttonW = textW + 32;
  // Pulldown items: shadow 2, margin 2, marginLeft 3 / marginRight 4.
  const itemW = textW + 15;
  const menuW = itemW + 4;
  const menuH = options.length * ROW_H + 4;

  const buttonLeft = VIEW_LEFT + at.x;
  const buttonTop = VIEW_TOP + at.y - scroll;
  // LocatePulldown: left edges aligned, the remembered item centered on the
  // button — then kept 4px inside the screen like Motif does.
  const menuTop = Math.min(Math.max(buttonTop - 2 - value * ROW_H, 4), SCENE_H - menuH - 4);

  const trigger = triggerProps(id);
  const last = options.length - 1;

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0">
      <div
        data-wheel-passthrough
        className="absolute overflow-hidden"
        style={{ left: VIEW_LEFT, top: VIEW_TOP, width: HTML.width - VBAR_W - 4, height: VIEW_H }}
        onWheel={onWheel}
      >
        <div
          {...trigger}
          role="combobox"
          tabIndex={0}
          aria-label={id}
          aria-controls={`mosaic-${id}`}
          aria-expanded={open}
          className="pointer-events-auto absolute touch-none outline-none"
          style={{ left: at.x, top: at.y - scroll, width: buttonW, height: ROW_H, background: BG }}
          onKeyDown={(e) => {
            if (!open) {
              if (e.key === " " || e.key === "Enter") {
                // Stop here: the tracker's document listener, attached by
                // openMenu, would otherwise see this same key and choose.
                e.preventDefault();
                e.stopPropagation();
                openMenu(id, value);
              }
              return;
            }
            // Motif traversal wraps around inside a menu pane.
            const h = state.highlight;
            if (e.key === "ArrowDown" && h === last) setHighlight(0);
            else if (e.key === "ArrowUp" && h === 0) setHighlight(last);
            else return;
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <Bevel w={buttonW} h={ROW_H} tl={TS} br={BS} />
          <XText text={options[value]} font="helvBO14" x={4} baseline={17} />
          {/* The option menu's bar glyph: a raised 10×4 bar, centered. */}
          <Bevel x={buttonW - 24} y={8} w={14} h={8} tl={TS} br={BS} />
        </div>
      </div>

      {open && (
        // Posting grabs the pointer: a click anywhere else only unposts.
        <div data-wheel-passthrough className="pointer-events-auto absolute inset-0 z-20" />
      )}
      {open && (
        <div
          {...menuProps(id)}
          id={`mosaic-${id}`}
          onMouseDown={(e) => e.preventDefault()}
          className="pointer-events-auto absolute z-30 touch-none"
          style={{ left: buttonLeft, top: menuTop, width: menuW, height: menuH, background: BG }}
        >
          <Bevel w={menuW} h={menuH} tl={TS} br={BS} />
          {options.map((label, i) => (
            <div
              key={label}
              {...itemProps(i)}
              aria-label={label}
              aria-selected={i === value}
              className="absolute"
              style={{ left: 2, top: 2 + i * ROW_H, width: itemW, height: ROW_H }}
            >
              {isLit(id, i) && <Bevel w={itemW} h={ROW_H} tl={TS} br={BS} />}
              <XText text={label} font="helvBO14" x={7} baseline={17} color={BUTTON} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Document view ───────────────────────────────────────────────────────── */

function DocContent({
  doc,
  width,
  children,
  onTrack,
  busy,
}: {
  doc: Doc;
  width: number;
  children?: ReactNode;
  onTrack: (href: string | null) => void;
  busy: boolean;
}) {
  return (
    <>
      {doc.runs.map((run) => {
        const w = measure(run.text, run.font);
        return (
          <div key={`${run.x}-${run.y}`}>
            <XText text={run.text} font={run.font} x={run.x} baseline={run.y} color={run.href ? ANCHOR : "#000"} />
            {run.href && (
              <>
                <div className="absolute" style={{ left: run.x, top: run.y + 3, width: w + 1, height: 1, background: ANCHOR }} />
                <div
                  className="absolute"
                  style={{ left: run.x, top: run.y - 15, width: w + 1, height: 19, cursor: busy ? undefined : CURSOR.hand }}
                  onPointerEnter={() => onTrack(run.href ?? null)}
                  onPointerLeave={() => onTrack(null)}
                />
              </>
            )}
          </div>
        );
      })}
      {doc.rules.map((top) => (
        <div key={top}>
          <div className="absolute" style={{ left: MARGIN, top: top + 8, width: width - 2 * MARGIN + 1, height: 1, background: BS }} />
          <div className="absolute" style={{ left: MARGIN, top: top + 9, width: width - 2 * MARGIN + 1, height: 1, background: TS }} />
        </div>
      ))}
      {doc.bullets.map((top) => (
        <PixelArt key={top} rows={BULLET} className="absolute" style={{ left: 68 - 17, top: top + 5, color: "#000" }} />
      ))}
      {children}
    </>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

/** The bottom button row (XmRowColumn, spacing 3); the last two don't fit this window. */
const BUTTON_ROW = ["Back", "Forward", "Home", "Reload", "Open...", "Save As...", "Clone"].reduce<
  { label: string; x: number }[]
>((row, label) => {
  const prev = row[row.length - 1];
  row.push({ label, x: prev ? prev.x + measure(prev.label, "helvR14") + 8 + 3 : 12 });
  return row;
}, []);

type Page = "form" | "results";

const PROGRESS: [number, (bytes: number) => string][] = [
  [0, () => `Looking up ${POST_HOST}.`],
  [260, () => `Making HTTP connection to ${POST_HOST}.`],
  [560, () => "Sending HTTP request."],
  [720, () => "Done sending HTTP request; waiting for response."],
  [1180, (bytes) => `Read ${bytes} bytes of data.`],
  [1380, () => "Data transfer complete."],
];
const TRANSFER_MS = 1380;

export function MosaicScene() {
  const [what, setWhat] = useState(WHAT_DEFAULT);
  const [who, setWho] = useState(WHO_DEFAULT);
  // History: the form, then (after a submit) post-query's answer.
  const [history, setHistory] = useState<{ pages: Page[]; at: number }>({ pages: ["form"], at: 0 });
  const [posted, setPosted] = useState<{ what: string; who: string }>({ what: WHAT[WHAT_DEFAULT], who: WHO[WHO_DEFAULT] });
  // Opens scrolled to the planner so both SELECTs and Submit are in view.
  const [formScroll, setFormScroll] = useState(88);
  const [tracker, setTracker] = useState("Data transfer complete.");
  const [loading, setLoading] = useState(false);
  const [frame, setFrame] = useState(0);
  const [postedMenus, setPostedMenus] = useState<Record<string, boolean>>({});
  const timers = useRef<number[]>([]);

  const page = history.pages[history.at];
  const doc = page === "form" ? FORM_DOC : resultsDoc(posted.what, posted.who);
  const hasVbar = doc.height > VIEW_H;
  const viewW = HTML.width - 4 - (hasVbar ? VBAR_W : 0);
  const maxScroll = Math.max(doc.height - VIEW_H, 0);
  const scroll = page === "form" ? Math.min(formScroll, maxScroll) : 0;

  // The globe twirls while a transfer is in progress.
  useEffect(() => {
    if (!loading) return;
    const id = window.setInterval(() => setFrame((f) => (f + 1) % 25), 70);
    return () => window.clearInterval(id);
  }, [loading]);

  useEffect(() => {
    const pending = timers;
    return () => pending.current.forEach((t) => window.clearTimeout(t));
  }, []);

  const menuPosted = Object.values(postedMenus).some(Boolean);

  /** Returns whether the view actually moved (auto-repeat stops at the ends). */
  const scrollTo = (to: number) => {
    const next = Math.round(Math.min(Math.max(to, 0), maxScroll));
    if (page !== "form" || next === scroll) return false;
    setFormScroll(next);
    return true;
  };

  const onWheel = (e: WheelEvent<HTMLElement>) => {
    if (menuPosted || !hasVbar) return;
    const d = e.deltaMode === 1 ? e.deltaY * SCROLL_STEP : e.deltaY;
    scrollTo(scroll + d);
  };

  const stopLoading = (message: string) => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setLoading(false);
    setFrame(0);
    setTracker(message);
  };

  const submit = () => {
    if (loading) return;
    const values = { what: WHAT[what], who: WHO[who] };
    const bytes = responseBytes(values.what, values.who);
    setLoading(true);
    timers.current = PROGRESS.map(([at, message]) => window.setTimeout(() => setTracker(message(bytes)), at));
    timers.current.push(
      window.setTimeout(() => {
        stopLoading("Data transfer complete.");
        setPosted(values);
        setPostedMenus({});
        setHistory((h) => ({ pages: [...h.pages.slice(0, h.at + 1), "results"], at: h.at + 1 }));
      }, TRANSFER_MS),
    );
  };

  const go = (step: 1 | -1) => {
    if (loading) return;
    setHistory((h) => ({ ...h, at: Math.min(Math.max(h.at + step, 0), h.pages.length - 1) }));
    setPostedMenus({});
    setTracker(" ");
  };

  const onPosted = (id: string) => (isPosted: boolean) => setPostedMenus((m) => ({ ...m, [id]: isPosted }));

  const canGo = { Back: history.at > 0, Forward: history.at < history.pages.length - 1 };

  return (
    <div
      className="relative select-none"
      style={{ width: SCENE_W, height: SCENE_H, cursor: loading ? CURSOR.watch : CURSOR.arrow }}
    >
      <MwmFrame />

      <div className="absolute" style={{ ...FORM, background: BG }}>
        <MenuBar />

        <XText text="Document Title:" font="helvB14" x={12} baseline={54} color={LABEL} />
        <TextField y={35} value={page === "form" ? "Fill-Out Form Example #9" : `Untitled, URL ${POST_URL}`} />
        <XText text="Document URL:" font="helvB14" x={12} baseline={95} color={LABEL} />
        <TextField y={76} value={page === "form" ? FORM_URL : POST_URL} />

        <Logo
          frame={frame}
          onPress={() => {
            if (loading) stopLoading("Data transfer interrupted.");
          }}
        />

        {/* The HTML widget: a sunken 2px frame around the view, the bar beside it. */}
        <div className="absolute" style={{ left: HTML.left, top: HTML.top, width: viewW + 4, height: HTML.height }}>
          <Bevel w={viewW + 4} h={HTML.height} tl={BS} br={TS} />
          <div
            data-wheel-passthrough
            className="absolute overflow-hidden"
            style={{ left: 2, top: 2, width: viewW, height: VIEW_H }}
            onWheel={onWheel}
          >
            <div className="absolute" style={{ left: 0, top: -scroll, width: viewW, height: doc.height }}>
              <DocContent doc={doc} width={viewW} onTrack={(href) => setTracker(href ?? " ")} busy={loading}>
                {page === "form" && (
                  <>
                    <PushButton label="Submit Choices" {...WIDGETS.submit} onActivate={submit} />
                    <PushButton
                      label="Reset"
                      {...WIDGETS.reset}
                      onActivate={() => {
                        setWhat(WHAT_DEFAULT);
                        setWho(WHO_DEFAULT);
                      }}
                    />
                  </>
                )}
              </DocContent>
            </div>
          </div>
        </div>
        {hasVbar && <ScrollBar scroll={scroll} maxScroll={maxScroll} docHeight={doc.height} onScroll={scrollTo} />}

        {/* Bottom form: the pointer-tracking label, then the button row. */}
        <XText text={tracker} font="helvB14" x={14} baseline={BOTTOM + 15} color={LABEL} />
        {BUTTON_ROW.map(({ label, x }) => (
          <PushButton
            key={label}
            label={label}
            x={x}
            y={BOTTOM + 22}
            disabled={label === "Back" || label === "Forward" ? !canGo[label] : undefined}
            onActivate={label === "Back" ? () => go(-1) : label === "Forward" ? () => go(1) : undefined}
          />
        ))}
      </div>

      {page === "form" && (
        <>
          <OptionMenu
            id="what-to-do"
            options={WHAT}
            value={what}
            onChange={setWhat}
            at={WIDGETS.what}
            scroll={scroll}
            onPosted={onPosted("what-to-do")}
            onWheel={onWheel}
          />
          <OptionMenu
            id="who-to-do-it-with"
            options={WHO}
            value={who}
            onChange={setWho}
            at={WIDGETS.who}
            scroll={scroll}
            onPosted={onPosted("who-to-do-it-with")}
            onWheel={onWheel}
          />
        </>
      )}
    </div>
  );
}
