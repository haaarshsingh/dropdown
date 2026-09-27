import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { PixelArt, cursors, ditherBetween, type Bitmap } from "../pixel";
import { useMenuTracking } from "../use-menu-tracking";
import type { SceneProps } from "./types";

/*
 * Windows XP (2001) — Display Properties › Appearance, Luna.
 *
 * The themed CBS_DROPDOWNLIST, measured from 96-dpi captures of XP's Display
 * Properties: 21px tall, a 1px #7F9DB9 border, a 15×17 drop button inset 2px
 * whose normal / hot / pressed faces are Luna's periwinkle gradients with
 * softened corners and a 9×6 #4D6185 chevron. Focused, the field fills with
 * #316AC5; once the keyboard has been used, a focus rectangle of #CE953A and
 * black dots appears on it (XP hid focus cues from mouse users). The list is
 * not themed — a one-pixel black border, 13px Tahoma rows — and slides open
 * ("Slide open combo boxes", on by default).
 *
 * The title bar, frame and caption buttons are drawn from Luna's bitmaps for
 * all three color schemes. As in XP, choosing a scheme repaints the preview
 * at once; Apply (or OK) repaints the window.
 */

const FACE = "#ece9d8";
const FONT = 'Tahoma, Verdana, "Segoe UI", sans-serif';
const CAPTION_FONT = '"Trebuchet MS", Tahoma, sans-serif';

const DW = 380; // the real dialog is 404×455; this one is cropped to the Appearance essentials

const text: CSSProperties = { fontFamily: FONT, fontSize: 11, lineHeight: "13px", whiteSpace: "pre", color: "#000" };

/* ─── Color schemes ───────────────────────────────────────────────────────── */

type SchemeId = "blue" | "olive" | "silver";
const SCHEME_IDS: readonly SchemeId[] = ["blue", "olive", "silver"];
const SCHEME_NAMES = ["Default (blue)", "Olive Green", "Silver"];
const STYLE_NAMES = ["Windows XP style", "Windows Classic style"];
const FONT_SIZES = ["Normal", "Large Fonts", "Extra Large Fonts"];

// Luna's 29-row title bar, one color per row: the middle of the bar, its six
// outermost columns on each side (their top rows carry the rounded corner's
// outline), and the inactive bar. Blue is sampled from a real capture; all
// three match Luna's caption bitmaps.
const TITLE_DATA: Record<SchemeId, { title: string; left: string[]; right: string[]; inactive: string }> = {
  blue: {
    title: "0058ee 3f97ff 2b90ff 0372ff 0365f1 005ce9 0058e6 0054e3 0054e3 0054e3 0055e5 0055e5 0055e5 0055e5 0055ea 0055ea 0058ee 005bf2 005af5 0060f9 0164f9 026afe 026afe 026afe 026afe 0065fd 0060fc 004de3 0043cf",
    left: [
      "0058ee 3f97ff 2b90ff 0372ff 0365f1 0032c1 0032c1 0024a6 0018ab 0018ab 0018ab 001abc 001abc 001abc 001abc 0020c8 0020c8 001fd2 001fd2 0023d6 0023d6 001fd2 001acf 001acf 001acf 001acf 001acf 001acf 001acf",
      "0058ee 3f97ff 2b90ff 0041ca 0041ca 004adc 0032c1 0032c1 0032c1 0032c1 0031c6 0037cb 0036d2 0036d2 0036d2 0038d8 0038d8 003ddc 003be0 003be0 003be0 003be2 003be2 003be2 003be2 003be0 003be0 003be0 003be0",
      "0058ee 3f97ff 014cd0 0050e2 004bcd 004bcd 0041ca 0041ca 003dcc 003dcc 003fd2 003bd2 0040dc 0040dc 0040dc 0046e4 0046e4 0046e4 0046e4 0046ea 004be7 004beb 004beb 004beb 004beb 004beb 004beb 003be0 003be0",
      "0058ee 014cd0 025de9 0054db 005be0 0054db 004cd1 004cd0 0145d0 0047d7 004ad8 004adc 004adc 004adc 0050e2 0051e5 0051e5 0055e5 0055ea 0051eb 0058eb 0058ee 0058ee 0059ef 0059ef 0059ef 004ee4 004be0 004adf",
      "0058ee 034fd3 0f6ff6 066cf0 0160e8 0058e1 0055de 0053dc 0053db 0053da 0050e0 0053e1 0054e3 0051e5 0058e6 0055ea 0058eb 0058eb 005cec 005ef2 005ff2 0061f4 0162f7 0163f7 0060f6 005ff5 0057ea 003fd0 0043cf",
      "0352d5 1673f6 2285fa 0f77f9 0267f1 005ce8 0056e4 0055e1 0053dd 0058df 0054e3 0054e5 0054e5 0055e5 0058e8 0057eb 005bec 005bec 005ef2 005ef3 0160f6 0165fa 0267fb 0268fc 0166fb 0162f7 005df3 0048d9 0043cf",
    ],
    right: [
      "0044d6 2282fc 2388fe 046efa 0160ec 0057e4 0052e2 0050e0 0051e1 004edf 004de1 004ce0 004ee3 004fe2 0050e5 004fe7 0053eb 0055f0 0058f2 0059f5 005df7 0060fa 0161fb 0163fa 0165fb 0061fb 005bf8 0045de 0043cf",
      "0058ee 0954e0 1077fd 0162f1 0051e0 0048d6 0043d5 0045d7 0048d9 0046d7 0041da 003ed7 003fda 0040db 0040de 0043de 0047e6 004eea 0050ef 0052f0 0052f3 0053f4 0056f7 0058f6 005af7 0057f6 0052f3 003ad9 0043cf",
      "0058ee 0135c9 035ff6 0057e6 0046d6 0039cc 0036c5 0037c7 0035cd 0034cc 002fcb 002fcb 002ed1 002dd3 0035d3 0037d9 0039db 0041e3 0044e7 0047eb 0046ec 0047ec 004af0 004bf1 004cf2 004aee 004aef 003bde 003cdf",
      "0058ee 3f97ff 003cd4 0044d4 0038cb 0032c1 002bb8 0024ba 0024bb 0021c8 0020c8 0020c8 0020c8 0020c8 0029d0 0029d0 0024d6 0030dd 0031de 003de3 0039ea 0039ea 0039ea 003aeb 003aeb 0039ea 0039ea 0038ea 002edc",
      "0058ee 3f97ff 2b90ff 003ddc 0018ab 0032c1 0026ac 0024a6 0024a6 0024a6 0026ac 0024a6 0026ac 0026ac 002ab7 0026ac 002ab7 002ab7 002ab8 0032c1 002cc8 0031c6 0032c1 0032c1 0032c2 0032c1 0032c1 0032c1 0032c1",
      "0058ee 3f97ff 2b90ff 0372ff 0365f1 0015a0 0015a0 000e7d 000e7d 000e7d 000e7d 000e7d 000e7d 000e7d 000e7d 00138b 00138b 001592 001592 001592 001592 001592 001592 00138b 00138b 00138b 00138b 00138b 001592",
    ],
    inactive: "688de1 98b2e9 9bb8eb 8aace8 7ea2e5 7b9be2 799adf 7996df 7895de 7997df 7a97e0 7a97e0 7a96e1 7b97e1 7b98e1 7b99e2 7d9be4 7d9be4 7e9ee6 7fa3e7 80a6e8 81a7e9 82a9ea 82a9ea 81a7e9 80a5e8 7e9de6 7a93e0 7a93e0",
  },
  olive: {
    title: "8ba169 e9f2c7 e0e7b8 bfcb92 b8c58d afbc84 aab883 a7b580 a7b580 a7b580 aab883 aab883 aab883 aab883 adbd85 adbd85 b0c088 b3c48b b5c68d bac88e bbc98f bbc98f c2cd95 c2cd95 c2cd95 bbc98f bac88e a3b27f 96a867",
    left: [
      "8ba169 e9f2c7 e0e7b8 bfcb92 b8c58d 899b6d 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e 758d5e",
      "8ba169 e9f2c7 e0e7b8 8ba169 93a274 8ba169 899b6d 899b6d 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169 8ba169",
      "8ba169 e9f2c7 8ba169 a7b580 98a475 98a475 93a274 93a274 92a274 92a274 9ba979 9ba979 9daf7d 9daf7d 9daf7d a5b680 a5b680 a5b680 a5b680 aabd85 aaba83 abbd85 abbd85 abbd85 abbd85 abbd85 abbd85 abbd85 abbd85",
      "8ba169 8ba169 adba86 a3ae7d a7b27f a3ae7d 9ca879 9ca879 99a879 9ead7c 9ead7c a2af7d a2af7d a2af7d a7b580 aab883 aab883 aab883 adbd85 adbd85 afbd85 b0c088 b0c088 b0c088 b0c088 b0c088 a7b680 a4b27f a4b27f",
      "8ba169 9ca879 bdc992 b3c088 a7b27f a3ae7d a3ae7d a3ae7d a3ae7d a3ae7d a5b27f a7b580 a8b680 aab883 aab883 adbd85 afbd85 afbd85 b1c088 b4c48b b4c48b b4c48b b6c68d b6c68d b4c48b b4c48b a8b680 92a274 98a577",
      "98a475 bdc992 b8c58d b3c088 a7b27f a3ae7d a3ae7d a3ae7d a3ae7d a7b27f a8b680 aab883 aab883 aab883 afbc84 afbd85 b1c088 b1c088 b4c48b b4c48b b6c68d b6c68d b7c78e b6c68d b6c68d b0c088 aab883 98a577 96a867",
    ],
    right: [
      "8ba169 c4cf97 c4cf97 b1c088 9ead7c 92a274 92a274 8e9f72 92a274 92a274 98a979 98a979 9cad7c 9cad7c 9cad7c 9daf7d a2b580 a8bc84 a8bc84 adc088 adc088 b0c48b b0c48b b3c68d b3c68d b0c48b adc088 9cad7c 96a867",
      "8ba169 9ba979 c4cf97 b1c088 9ead7c 92a274 8e9f72 8e9f72 8e9f72 92a274 98a979 98a979 98a979 99ad7c 99ad7c 9cad7c 9db27f a2b580 a8bc84 aabd85 adc088 adc088 b0c48b b0c48b b0c48b adc088 adc088 99ad7c 96a867",
      "8ba169 8ba169 b3c48b a8b680 9ba979 92a274 899b6d 899b6d 8d9f72 8d9f72 8d9f72 8d9f72 92a879 92a879 98a979 99ad7c 99ad7c 9db27f a2b580 a8bc84 a8bc84 aabd85 adc088 adc088 adc088 aabd85 adc088 9db27f 9db27f",
      "8ba169 e9f2c7 8ba169 9ba979 92a274 899b6d 809267 82956b 82956b 8b9f72 8b9f72 8b9f72 8b9f72 8b9f72 92a879 92a879 93aa79 9baf7d 9baf7d a2b580 a8bd85 a8bd85 a8bd85 a8bd85 a8bd85 a8bd85 a8bd85 a8bd85 a8bd85",
      "8ba169 e9f2c7 e0e7b8 8ba169 758962 899b6d 7a8962 72845d 72845d 72845d 7a8962 72845d 7a8962 7a8962 809267 7a8962 809267 809267 809267 899b6d 8d9f72 8e9f72 899b6d 899b6d 899b6d 899b6d 899b6d 899b6d 899b6d",
      "8ba169 e9f2c7 e0e7b8 bfcb92 b8c58d 6e7e5b 6e7e5b 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f 5e764f",
    ],
    inactive: "d6d8bb f1f1da edebd3 dfe0c2 dbdcbf d6d8bb d4d7bb d3d6ba d3d6ba d3d6ba d4d7bb d4d7bb d4d7bb d4d7bb d6d9bc d6d9bc d7dbbd d8dcbe daddbf dcdec0 dddfc1 dddfc1 e0e1c3 e0e1c3 e0e1c3 dddfc1 dcdec0 d0d5b9 cbceb6",
  },
  silver: {
    title: "66667e a8a7bf ffffff d7d8e2 bcbccf a8a7bf a4a3be acabc4 afaec7 b1b3c8 b4b6c7 b6b8c9 babccc bdc0ce c2c4d1 c5c7d4 cbcdd8 cfd2dc d6d8e1 dcdee5 e3e4eb eaebf0 f1f1f4 f6f7f9 fcfcfc ffffff e4e3e3 bcbdcd 777792",
    left: [
      "66667e a8a7bf ffffff d7d8e2 bcbccf 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e",
      "66667e a8a7bf ffffff 66667e 87879b a8a7bf c0c1d1 c0c1d1 c6c8d7 c6c8d7 c6c8d7 c7c9d7 c9cad8 caccd8 ccceda cfcfda d0d2db d2d4dd d5d6dd d7d8de d9d9df dcdbe0 dedde1 e0e0e1 e2e1e2 f0f1f4 f7f7f9 f7f7f9 f7f7f9",
      "66667e a8a7bf 66667e 9594ab d7d8e2 e6e6ed d2d2df c7c7d4 b8b7cf b1b3c8 b4b6c7 b4b6c7 b6b8c8 bec0cf c2c4d2 c5c8d4 cbcdd8 cfd2dc d5d8e0 dcdee6 e3e5ea eaebf0 f1f1f4 f6f7f9 fbfcfc ffffff e4e3e3 bcbdcd 9898a7",
      "66667e 66667e 9594ab d7d8e2 fcfcfc d2d2e0 b5b4c9 acabc4 afaec7 b1b3c8 b4b6c7 b6b8c8 b9bccb bdc0cf c1c4d1 c5c8d4 cacdd9 d0d2dc d6d8e1 dcdee6 e3e4ea eaebf0 f1f1f4 f7f7f9 fbfbfc ffffff e4e3e3 bcbdcd 777792",
      "66667e 66667e d1d1de fcfcfc e4e3e8 bcbccf a4a3be acabc4 afaec7 b1b3c8 b4b6c7 b6b8c9 babccb bec0ce c1c4d2 c5c8d4 cbced8 d0d2dd d5d8e0 dcdee6 e3e5eb eaecf0 f0f1f4 f6f7f9 fbfcfd ffffff e4e3e3 bcbdcd 777792",
      "66667e 88879d fcfcfc f2f1f3 d0d0e0 b1b0c4 a4a3be acabc4 afaec7 b1b3c8 b4b6c7 b6b9c9 babccc bec0ce c1c4d2 c5c8d4 cacdd8 d0d2dc d5d8e0 dcdee6 e3e5eb e9ebef f0f2f4 f6f7f9 fcfbfd ffffff e4e3e3 bcbdcd 777792",
    ],
    right: [
      "66667e 88879d fcfcfc f2f1f3 d0d0e0 b1b0c4 a4a3be acabc4 afaec7 b1b3c8 b4b6c7 b6b9c9 babccc bdc0cf c1c4d2 c4c8d5 caced8 d0d2dd d6d8e0 dcdee5 e3e4ea eaebef f0f1f4 f7f7f8 fbfcfc ffffff e4e3e3 bcbdcd 777792",
      "66667e 66667e d1d1de fcfcfc e4e3e8 bcbccf a4a3be acabc4 afaec7 b1b3c8 b4b6c7 b6b8c9 babbcc bec0cf c2c4d1 c4c8d4 caced9 d0d2dc d5d8e1 dcdee5 e3e5ea eaebf0 f0f1f4 f7f7f9 fcfcfc ffffff e4e3e3 bcbdcd 777792",
      "66667e 66667e 9594ab d7d8e2 fcfcfc d2d2e0 b5b4c9 acabc4 afaec7 b1b3c8 b4b6c7 b6b9c9 b9bccb bec0cf c1c4d1 c4c8d4 cbcdd9 d0d2dc d5d7e0 dcdee6 e3e4ea eaebef f1f1f4 f7f7f8 fcfbfd ffffff e4e3e3 bcbdcd 777792",
      "66667e a8a7bf 66667e 9594ab d7d8e2 e6e6ed d2d2df c7c7d4 b8b7cf b1b3c8 b4b6c7 b4b6c7 b6b8c8 bec0ce c1c4d2 c5c7d5 cbcdd9 cfd2dc d5d8e1 dcdee5 e3e5eb eaebef f0f2f4 f7f7f9 fbfcfd ffffff e4e3e3 bcbdcd 9898a7",
      "66667e a8a7bf ffffff 66667e 87879b a8a7bf c0c1d1 c0c1d1 c6c8d7 c6c8d7 c6c8d7 c7c9d7 c9cad8 caccd8 ccceda cfcfda d0d2db d2d4dd d5d6dd d7d8de d9d9df dcdbe0 dedde1 e0e0e1 e2e1e2 f0f1f4 f7f7f9 f7f7f9 f7f7f9",
      "66667e a8a7bf ffffff d7d8e2 bcbccf 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e 66667e",
    ],
    inactive: "babac5 eceef5 ffffff eceef5 e4e5ed d7d7e3 d7d7e3 d9d9e5 dbdde6 dcdde8 dee0e6 dedfea e3e6e8 e4e5ed e6e8ed e8e9f1 eeeeee edf0f3 f4f3f5 f6f6f6 f8f8f9 fafafb fbfbfc fcfcfd fefdfe ffffff fdfffc eaedf5 cccbd9",
  },
};

/** One color per pixel row, as hard stops. */
function rowStops(hex: string) {
  return `linear-gradient(${hex
    .split(" ")
    .map((c, i) => `#${c} ${i}px ${i + 1}px`)
    .join(", ")})`;
}

interface Bevel {
  corners: [string, string, string, string]; // tl, tr, bl, br
  top: [string, string];
  bottom: [string, string];
  left: [string, string];
  right: [string, string];
  body: string;
}

/** A 1px ring of edge gradients with lighter corner pixels, over a body gradient. */
function bevelBackground(b: Bevel) {
  const dot = (c: string, at: string) => `linear-gradient(${c}, ${c}) ${at} / 1px 1px no-repeat`;
  return [
    dot(b.corners[0], "0 0"),
    dot(b.corners[1], "100% 0"),
    dot(b.corners[2], "0 100%"),
    dot(b.corners[3], "100% 100%"),
    `linear-gradient(to right, ${b.top[0]}, ${b.top[1]}) 1px 0 / calc(100% - 2px) 1px no-repeat`,
    `linear-gradient(to right, ${b.bottom[0]}, ${b.bottom[1]}) 1px 100% / calc(100% - 2px) 1px no-repeat`,
    `linear-gradient(${b.left[0]}, ${b.left[1]}) 0 1px / 1px calc(100% - 2px) no-repeat`,
    `linear-gradient(${b.right[0]}, ${b.right[1]}) 100% 1px / 1px calc(100% - 2px) no-repeat`,
    b.body,
  ].join(", ");
}

interface Scheme {
  title: string; // CSS background for the active title bar
  inactiveTitle: string;
  titleText: string;
  titleShadow: string;
  inactiveText: string;
  /** Dialog frame, 3px each: outermost color first. */
  frame: { left: [string, string, string]; right: [string, string, string]; bottom: [string, string, string] };
  /** An inactive window's frame, outermost first. */
  inactiveFrame: [string, string, string];
  caption: { border: string; background: string; shadow: string; glyph: string; glyphShadow?: string };
  close: { border: string; background: string; shadow: string; glyph: string; glyphShadow?: string };
  hilight: string;
  hilightText: string;
  comboBorder: string;
  combo: { normal: string; hot: string; pressed: string };
  chevron: string;
}

function titleBackground(id: SchemeId) {
  const d = TITLE_DATA[id];
  return [
    ...d.left.map((col, i) => `${rowStops(col)} ${i}px 0 / 1px 100% no-repeat`),
    ...d.right.map((col, i) => `${rowStops(col)} right ${5 - i}px top 0 / 1px 100% no-repeat`),
    rowStops(d.title),
  ].join(", ");
}

// Drop buttons. Blue follows Luna's three bitmaps closely; Olive Green and
// Silver are fitted to (downscaled) screenshots of those schemes.
const BLUE_COMBO = {
  normal: bevelBackground({
    corners: ["#e6eefc", "#dce6f9", "#dbe3f8", "#d9e3f6"],
    top: ["#d1e0fd", "#afc5f4"],
    bottom: ["#b7c6f1", "#b0c5f2"],
    left: ["#d1e0fd", "#abc1f4"],
    right: ["#b9c9f3", "#b0c5f2"],
    body: "linear-gradient(to bottom right, #e1eafe 0%, #cedcfc 25%, #c1d3fb 50%, #b6cdfb 75%, #aec8f7 100%)",
  }),
  hot: bevelBackground({
    corners: ["#cfdbec", "#c2cfea", "#c3cde7", "#becbe6"],
    top: ["#b4c7eb", "#8aa6e3"],
    bottom: ["#93a7df", "#8ca7de"],
    left: ["#b4c7eb", "#87a0de"],
    right: ["#97ace0", "#8ca7de"],
    body: "linear-gradient(to bottom right, #fdffff 0%, #e5f6ff 25%, #d2eafe 50%, #c6e3fc 75%, #b9dafb 100%)",
  }),
  pressed: bevelBackground({
    corners: ["#bbc2dc", "#afb6db", "#dbe3f8", "#d9e3f6"],
    top: ["#a2acdc", "#7786d9"],
    bottom: ["#b7c6f1", "#b0c5f2"],
    left: ["#a2acdc", "#7381d9"],
    right: ["#b9c9f3", "#b0c5f2"],
    body: "linear-gradient(to bottom right, #6e8ef1 0%, #83a3f1 25%, #97acef 50%, #a9baee 75%, #d2deeb 100%)",
  }),
};

const OLIVE_COMBO = {
  normal: bevelBackground({
    corners: ["#c9d3b9", "#bac4a6", "#b3bda1", "#a9b393"],
    top: ["#bcc8a8", "#adb89c"],
    bottom: ["#a0ac8b", "#9ba788"],
    left: ["#bccaa9", "#9fb085"],
    right: ["#adb89c", "#9ba788"],
    body: "linear-gradient(#b9c7a5 0%, #a9b994 30%, #9fb083 60%, #92a079 100%)",
  }),
  hot: bevelBackground({
    corners: ["#d6dec8", "#c8d1b6", "#c1cab0", "#b7c0a3"],
    top: ["#c9d4b7", "#bbc5aa"],
    bottom: ["#aeba99", "#a9b596"],
    left: ["#cad7b8", "#adbd93"],
    right: ["#bbc5aa", "#a9b596"],
    body: "linear-gradient(#cbd7ba 0%, #bac8a6 30%, #aebe96 60%, #a1af88 100%)",
  }),
  pressed: bevelBackground({
    corners: ["#a9b395", "#9faa8a", "#c1cab0", "#b7c0a3"],
    top: ["#98a47f", "#8e9a76"],
    bottom: ["#aeba99", "#a9b596"],
    left: ["#98a47f", "#8a9772"],
    right: ["#bbc5aa", "#a9b596"],
    body: "linear-gradient(to bottom right, #8d9c6f 0%, #98a77e 40%, #a6b48e 75%, #c2ccb0 100%)",
  }),
};

const SILVER_COMBO = {
  normal: bevelBackground({
    corners: ["#cacad3", "#c0c0ca", "#a9a9b6", "#a2a2af"],
    top: ["#b8b8c1", "#b0b0ba"],
    bottom: ["#7f8199", "#777991"],
    left: ["#a4a4b1", "#9595a3"],
    right: ["#9c9ca9", "#8e8e9e"],
    body: "linear-gradient(#ffffff 0%, #f7f7f9 20%, #e6e6ee 38%, #d3d4e0 55%, #cbccda 70%, #c7c8d7 100%)",
  }),
  hot: bevelBackground({
    corners: ["#d6d6de", "#cdcdd6", "#b6b6c2", "#afafbb"],
    top: ["#c4c4cc", "#bcbcc6"],
    bottom: ["#8c8ea4", "#84869c"],
    left: ["#b1b1bd", "#a2a2af"],
    right: ["#a9a9b5", "#9b9baa"],
    body: "linear-gradient(#ffffff 0%, #fcfcfd 25%, #efeff5 45%, #e0e1eb 65%, #d9dae6 100%)",
  }),
  pressed: bevelBackground({
    corners: ["#9d9dab", "#9595a4", "#b6b6c2", "#afafbb"],
    top: ["#8e8e9d", "#868696"],
    bottom: ["#8c8ea4", "#84869c"],
    left: ["#8e8e9d", "#808091"],
    right: ["#a9a9b5", "#9b9baa"],
    body: "linear-gradient(#b9bacb 0%, #c9cad8 30%, #dcdce6 65%, #efeff4 100%)",
  }),
};

const SCHEMES: Record<SchemeId, Scheme> = {
  blue: {
    title: titleBackground("blue"),
    inactiveTitle: rowStops(TITLE_DATA.blue.inactive),
    titleText: "#ffffff",
    titleShadow: "#0a1883",
    inactiveText: "#d8e4f8",
    frame: {
      left: ["#0831d9", "#166aee", "#0855dd"],
      right: ["#00138c", "#001da0", "#003ddc"],
      bottom: ["#00138c", "#001ea0", "#0048f1"],
    },
    inactiveFrame: ["#5b68cd", "#7987de", "#7a90df"],
    caption: {
      border: "#ffffff",
      background: "linear-gradient(135deg, #9ebafa 0%, #6a93f8 30%, #3d77f5 55%, #1667f4 80%, #0556e5 100%)",
      shadow: "inset 0 1px #5584f6, inset 1px 0 #5a87f6, inset -1px 0 #1848bb, inset 0 -1px #1245bb",
      glyph: "#ffffff",
    },
    close: {
      border: "#ffffff",
      background: "linear-gradient(135deg, #f1ac9b 0%, #eb8d75 22%, #e56f52 45%, #e25632 70%, #da4417 90%, #c8390d 100%)",
      shadow: "inset 0 1px #e6704f, inset 1px 0 #e87a5f, inset -1px 0 #ad3a1d, inset 0 -1px #a93212, inset 0 -2px #cd4222",
      glyph: "#ffffff",
    },
    hilight: "#316ac5",
    hilightText: "#ffffff",
    comboBorder: "#7f9db9",
    combo: BLUE_COMBO,
    chevron: "#4d6185",
  },
  olive: {
    title: titleBackground("olive"),
    inactiveTitle: rowStops(TITLE_DATA.olive.inactive),
    titleText: "#ffffff",
    titleShadow: "#5e764f",
    inactiveText: "#ffffff",
    frame: {
      left: ["#8ba169", "#abbd85", "#a4b27f"],
      right: ["#5e764f", "#899b6d", "#bac891"],
      bottom: ["#5e764f", "#899b6d", "#cbd798"],
    },
    inactiveFrame: ["#c6ceb6", "#cfd5b9", "#d4d7bb"],
    caption: {
      border: "#ffffff",
      background: "linear-gradient(135deg, #c8c9b6 0%, #b6c3a2 25%, #a4b28a 50%, #95a274 75%, #7f8f5c 100%)",
      shadow: "inset 0 1px #a3b288, inset -1px 0 #768753, inset 0 -1px #768753, inset 0 -2px #879661",
      glyph: "#ffffff",
    },
    close: {
      border: "#ffffff",
      background: "linear-gradient(135deg, #e7ae9c 0%, #de9279 25%, #d97f64 50%, #d46a45 75%, #c9542b 100%)",
      shadow: "inset 0 1px #d8795b, inset -1px 0 #9f472a, inset 0 -1px #9d3e1f, inset 0 -2px #bf5634",
      glyph: "#ffffff",
    },
    hilight: "#93a070",
    hilightText: "#ffffff",
    comboBorder: "#a5b97f",
    combo: OLIVE_COMBO,
    chevron: "#ffffff",
  },
  silver: {
    title: titleBackground("silver"),
    inactiveTitle: rowStops(TITLE_DATA.silver.inactive),
    titleText: "#000000",
    titleShadow: "#ffffff",
    inactiveText: "#a2a2a2",
    frame: {
      left: ["#66667e", "#fbfcfd", "#a8a9bb"],
      right: ["#66667e", "#fbfcfd", "#a8a9bb"],
      bottom: ["#66667e", "#fbfcfd", "#a8a9bb"],
    },
    inactiveFrame: ["#babac5", "#eaedf5", "#f8f8f9"],
    caption: {
      border: "#6b758f",
      background:
        "linear-gradient(#fbfbfc 0%, #f2f1f7 10%, #e9e8f1 16%, #e0dfea 22%, #d8d8e5 34%, #cfd0dd 46%, #c8cad9 56%, #bcbdd1 68%, #b2b2ca 78%, #a7a8c2 86%, #9c9ebe 92%, #8589b0 100%)",
      shadow: "none",
      glyph: "#252536",
      glyphShadow: "#ffffff",
    },
    close: {
      border: "#a63944",
      background:
        "linear-gradient(#fae6b6 0%, #f4b39b 12%, #f18a80 22%, #e97e78 32%, #e36c6c 45%, #dc6565 58%, #d45c5f 72%, #cd595e 85%, #c6555c 94%, #aa3c55 100%)",
      shadow: "none",
      glyph: "#ffffff",
      glyphShadow: "#461e1a",
    },
    hilight: "#b2b4bf",
    hilightText: "#000000",
    comboBorder: "#7f9db9",
    combo: SILVER_COMBO,
    chevron: "#000000",
  },
};

/** A 3px window frame as stacked insets; each list runs outermost first. */
function frameShadow(left: readonly string[], right: readonly string[], bottom: readonly string[]) {
  return [
    `inset 0 -1px ${bottom[0]}`,
    `inset 0 -2px ${bottom[1]}`,
    `inset 1px 0 ${left[0]}`,
    `inset 2px 0 ${left[1]}`,
    `inset 3px 0 ${left[2]}`,
    `inset -1px 0 ${right[0]}`,
    `inset -2px 0 ${right[1]}`,
    `inset -3px 0 ${right[2]}`,
    `inset 0 -3px ${bottom[2]}`,
  ].join(", ");
}

/** DrawFocusRect on the selection: dots of (highlight XOR white) and black. */
function focusDots(hilight: string) {
  const n = parseInt(hilight.slice(1), 16) ^ 0xffffff;
  return `#${n.toString(16).padStart(6, "0")}`;
}

/* ─── Title bar and caption buttons ───────────────────────────────────────── */

// Rounded top corners: 5, 3, 2, 1, 1 pixels cut from the first five rows.
function cornerClip(w: number) {
  const pts = [
    [5, 0], [w - 5, 0], [w - 5, 1], [w - 3, 1], [w - 3, 2], [w - 2, 2], [w - 2, 3], [w - 1, 3], [w - 1, 5], [w, 5],
    [w, 29], [0, 29], [0, 5], [1, 5], [1, 3], [2, 3], [2, 2], [3, 2], [3, 1], [5, 1],
  ];
  return `polygon(${pts.map(([x, y]) => `${x}px ${y}px`).join(", ")})`;
}

const CLOSE_X: Bitmap = [
  ".#.......#.",
  "###.....###",
  ".###...###.",
  "..###.###..",
  "...#####...",
  "....###....",
  "...#####...",
  "..###.###..",
  ".###...###.",
  "###.....###",
  ".#.......#.",
];

const HELP_Q: Bitmap = [
  "..#####.",
  ".##..###",
  ".#.....#",
  "##.....#",
  ".......#",
  "......##",
  ".....##.",
  "....#...",
  "....#...",
  "....#...",
  "........",
  "....#...",
  "...##...",
];

/** A 21×21 Luna caption button (help or close). */
function CaptionButton({
  kind,
  scheme,
  left,
  top,
  dim,
}: {
  kind: "help" | "close";
  scheme: Scheme;
  left: number;
  top: number;
  dim?: boolean;
}) {
  const skin = kind === "close" ? scheme.close : scheme.caption;
  const glyph = kind === "close" ? CLOSE_X : HELP_Q;
  const at = kind === "close" ? { left: 4, top: 4 } : { left: 5, top: 3 };
  return (
    <div
      role="button"
      className="absolute"
      style={{
        left,
        top,
        width: 21,
        height: 21,
        borderRadius: 3,
        border: `1px solid ${skin.border}`,
        background: skin.background,
        boxShadow: skin.shadow,
        // Inactive windows wash their buttons out toward the caption color.
        opacity: dim ? 0.5 : 1,
      }}
    >
      {skin.glyphShadow && (
        <PixelArt
          rows={glyph}
          style={{
            position: "absolute",
            left: at.left + (kind === "close" ? 0 : -1),
            top: at.top + (kind === "close" ? -1 : 1),
            color: skin.glyphShadow,
          }}
        />
      )}
      <PixelArt rows={glyph} style={{ position: "absolute", ...at, color: skin.glyph }} />
    </div>
  );
}

function LunaTitleBar({
  scheme,
  width,
  active = true,
  title,
  fontSize = 13,
  children,
}: {
  scheme: Scheme;
  width: number;
  active?: boolean;
  title: string;
  fontSize?: number;
  children?: ReactNode;
}) {
  return (
    <div
      className="absolute top-0 left-0"
      style={{ width, height: 29, background: active ? scheme.title : scheme.inactiveTitle, clipPath: cornerClip(width) }}
    >
      <span
        className="absolute"
        style={{
          left: 7,
          top: 15 - Math.round(fontSize * 0.55),
          fontFamily: CAPTION_FONT,
          fontWeight: 700,
          fontSize,
          lineHeight: `${fontSize + 2}px`,
          whiteSpace: "pre",
          color: active ? scheme.titleText : scheme.inactiveText,
          textShadow: active ? `1px 1px 0 ${scheme.titleShadow}` : undefined,
        }}
      >
        {title}
      </span>
      {children}
    </div>
  );
}

/* ─── Controls ────────────────────────────────────────────────────────────── */

/** The 75×23 Luna push button: a #003C74 rounded border over a white-to-beige face. */
function XpButton({
  label,
  left,
  top,
  isDefault,
  disabled,
  onClick,
}: {
  label: string;
  left: number;
  top: number;
  isDefault?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const [held, setHeld] = useState(false);
  const [inside, setInside] = useState(false);
  const [hover, setHover] = useState(false);
  const pressed = held && inside;
  const hits = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
  };
  // Inner rings: hover glows orange, the default button carries a blue one.
  const ring = disabled
    ? "none"
    : hover && !held
      ? "inset -1px 1px #fff0cf, inset 1px 2px #fdd889, inset -2px 2px #fbc761, inset 2px -2px #e5a01a"
      : isDefault && !pressed
        ? "inset -1px 1px #cee7ff, inset 1px 2px #98b8ea, inset -2px 2px #bcd4f6, inset 1px -1px #89ade4, inset 2px -2px #89ade4"
        : "none";
  return (
    <div
      role="button"
      aria-disabled={disabled || undefined}
      className="absolute touch-none"
      style={{
        left,
        top,
        width: 75,
        height: 23,
        // The soft ring the button sits in: darker above, lighter below.
        boxShadow: disabled ? undefined : "inset 0 1px #e0dcc9, inset 1px 0 #e2decb, inset 0 -1px #f8f7f0, inset -1px 0 #f0eee0",
      }}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setHeld(true);
        setInside(true);
      }}
      onPointerMove={(e) => {
        if (held) setInside(hits(e));
      }}
      onPointerUp={(e) => {
        if (!held) return;
        setHeld(false);
        if (hits(e)) onClick?.();
      }}
      onPointerCancel={() => setHeld(false)}
    >
      <div
        className="absolute flex items-center justify-center"
        style={{
          inset: 1,
          borderRadius: 3,
          border: `1px solid ${disabled ? "#c9c7ba" : "#003c74"}`,
          background: disabled
            ? "#f5f4ea"
            : pressed
              ? "linear-gradient(#cdcac3, #e3e3db 8%, #e5e5de 94%, #f2f2f1)"
              : "linear-gradient(to left, rgba(214, 208, 197, 0.45), rgba(214, 208, 197, 0.15) 1px, transparent 2px), linear-gradient(#ffffff, #fefefe 6%, #f5f5f1 40%, #ecebe6 86%, #e2dfd6 93%, #d6d0c5)",
          boxShadow: ring,
        }}
      >
        <span style={{ ...text, color: disabled ? "#aca899" : "#000" }}>{label}</span>
      </div>
    </div>
  );
}

/** XOR focus rectangle: a one-pixel checkered ring over the selection. */
function FocusRect({ hilight }: { hilight: string }) {
  return (
    <span
      aria-hidden
      className="absolute inset-0"
      style={{
        backgroundImage: ditherBetween(focusDots(hilight), "#000000"),
        backgroundSize: "2px 2px",
        clipPath:
          "polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, 1px 1px, 1px calc(100% - 1px), calc(100% - 1px) calc(100% - 1px), calc(100% - 1px) 1px, 1px 1px)",
      }}
    />
  );
}

const CHEVRON: Bitmap = [".#.....#.", "###...###", ".###.###.", "..#####..", "...###...", "....#...."];

const COMBO_H = 21;
const ROW_H = 13;

function XpCombo({
  id,
  label,
  items,
  value,
  onChange,
  left,
  top,
  width,
  scheme,
  cues,
  onKeyboard,
}: {
  id: string;
  label: string;
  items: readonly string[];
  value: number;
  onChange: (index: number) => void;
  left: number;
  top: number;
  width: number;
  scheme: Scheme;
  cues: boolean;
  onKeyboard: () => void;
}) {
  const reduce = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [hot, setHot] = useState(false);
  const [pressing, setPressing] = useState(false);

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps, openMenu, choose, close } =
    useMenuTracking<HTMLDivElement>({
      sticky: true,
      keyboard: true,
      keepHighlightOnLeave: true,
      releaseOutsideCloses: false,
      itemCount: () => items.length,
      typeahead: () => items,
      initialHighlight: () => value,
      onChoose: (_, index) => onChange(index),
      onOpenChange: (menu) => {
        if (!menu) setPressing(false);
      },
    });

  const open = state.menu !== null;

  useEffect(() => {
    if (!pressing) return;
    const up = () => setPressing(false);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [pressing]);

  const trigger = triggerProps(id);
  const listH = items.length * ROW_H + 2;
  // The drop button stays pushed in while its list is down.
  const face = open || pressing ? scheme.combo.pressed : hot ? scheme.combo.hot : scheme.combo.normal;

  return (
    <div ref={rootRef} className="absolute" style={{ left, top, width, height: COMBO_H }}>
      <div
        {...trigger}
        role="combobox"
        tabIndex={0}
        aria-label={label}
        aria-controls={`xp-${id}`}
        aria-expanded={open}
        className="absolute inset-0 touch-none outline-none"
        style={{ background: "#fff", border: `1px solid ${scheme.comboBorder}` }}
        onPointerEnter={() => setHot(true)}
        onPointerLeave={() => setHot(false)}
        onFocus={(e) => {
          setFocused(true);
          // Tabbing in counts as keyboard use: focus cues come on.
          if (e.currentTarget.matches(":focus-visible")) onKeyboard();
        }}
        onBlur={() => {
          setFocused(false);
          close();
        }}
        onPointerDown={(e) => {
          if (e.button === 0) setPressing(true);
          trigger.onPointerDown(e);
        }}
        onKeyDown={(e) => {
          onKeyboard();
          const toggle = e.key === "F4" || (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp"));
          if (open) {
            if (toggle) {
              e.preventDefault();
              if (state.highlight !== null) choose(id, state.highlight);
              else close();
            }
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
            return;
          }
          if (toggle) {
            e.preventDefault();
            openMenu(id, value);
            return;
          }
          const last = items.length - 1;
          const to =
            e.key === "ArrowDown" || e.key === "ArrowRight"
              ? value + 1
              : e.key === "ArrowUp" || e.key === "ArrowLeft"
                ? value - 1
                : e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? last
                    : null;
          if (to !== null) {
            e.preventDefault();
            const next = Math.min(Math.max(to, 0), last);
            if (next !== value) onChange(next);
            return;
          }
          if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
            const k = e.key.toLowerCase();
            const from = (value + 1) % items.length;
            const order = [...items.slice(from), ...items.slice(0, from)];
            const hit = order.findIndex((item) => item.toLowerCase().startsWith(k));
            if (hit !== -1) {
              e.preventDefault();
              onChange((from + hit) % items.length);
            }
          }
        }}
      >
        {/* Selection field: 2px of white inside the border, then the fill. */}
        <div
          className="absolute"
          style={{
            left: 2,
            top: 2,
            width: width - 23,
            height: 15,
            background: focused ? scheme.hilight : undefined,
            color: focused ? scheme.hilightText : "#000",
          }}
        >
          {focused && cues && <FocusRect hilight={scheme.hilight} />}
          <span className="absolute" style={{ ...text, left: 1, top: 0, lineHeight: "15px", color: "inherit" }}>
            {items[value]}
          </span>
        </div>
        <div className="absolute" style={{ right: 1, top: 1, width: 15, height: 17, background: face }}>
          <PixelArt rows={CHEVRON} style={{ position: "absolute", left: 3, top: 6, color: scheme.chevron }} />
        </div>
      </div>

      {open && (
        <div
          {...menuProps(id)}
          id={`xp-${id}`}
          aria-label={label}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute touch-none overflow-hidden"
          style={{ left: 0, top: COMBO_H, width, height: listH, zIndex: 20 }}
        >
          {/* AnimateWindow's slide: the list moves down out of the combo. */}
          <motion.div
            initial={{ y: reduce ? 0 : -listH }}
            animate={{ y: 0 }}
            transition={{ duration: 0.2, ease: "linear" }}
            style={{ width, height: listH, background: "#fff", border: "1px solid #000" }}
          >
            {items.map((item, index) => {
              const lit = isLit(id, index);
              return (
                <div
                  key={item}
                  {...itemProps(index)}
                  aria-selected={index === value}
                  className="relative"
                  style={{ height: ROW_H, background: lit ? scheme.hilight : undefined }}
                >
                  <span
                    className="absolute"
                    style={{ ...text, left: 2, top: 0, color: lit ? scheme.hilightText : "#000" }}
                  >
                    {item}
                  </span>
                </div>
              );
            })}
          </motion.div>
        </div>
      )}
    </div>
  );
}

/* ─── Tabs ────────────────────────────────────────────────────────────────── */

// Measured from XP's Display Properties: widths with one pixel between tabs.
const TABS = [
  { label: "Themes", left: 11, width: 49 },
  { label: "Desktop", left: 61, width: 51 },
  { label: "Screen Saver", left: 113, width: 76 },
  { label: "Appearance", left: 190, width: 69 },
  { label: "Settings", left: 260, width: 52 },
];
const ACTIVE_TAB = 3;

/** The selected (or hot) tab's top edge: an orange line over two amber rows. */
const HOT_EDGE = "linear-gradient(#e68b2c 0 1px, #ffc83c 1px 2px, #ffc73c 2px 3px)";

function Tabs() {
  return (
    <>
      {TABS.map((tab, i) => {
        if (i === ACTIVE_TAB) {
          return (
            <div
              key={tab.label}
              role="tab"
              className="absolute z-10"
              style={{
                left: tab.left - 2,
                top: 36,
                width: tab.width + 5,
                height: 21,
                background: "#fcfcfe",
                borderLeft: "1px solid #919b9c",
                borderRight: "1px solid #919b9c",
                borderRadius: "3px 3px 0 0",
              }}
            >
              <div className="absolute" style={{ left: -1, right: -1, top: 0, height: 3, background: HOT_EDGE, borderRadius: "3px 3px 0 0" }} />
              {/* Labels sit on a baseline 14px below each tab's top edge. */}
              <span className="absolute inset-x-0 text-center" style={{ ...text, top: 3 }}>
                {tab.label}
              </span>
            </div>
          );
        }
        return (
          <div
            key={tab.label}
            role="tab"
            className="group absolute"
            style={{
              left: tab.left,
              top: 38,
              width: tab.width,
              height: 18,
              border: "1px solid #91a7b4",
              borderBottom: 0,
              borderRadius: "3px 3px 0 0",
              background: "linear-gradient(#ffffff, #fefefe 12%, #f4f4f0 50%, #ecebe6)",
            }}
          >
            {/* Tabs hot-track: the same orange edge lights up under the pointer. */}
            <div
              className="absolute hidden group-hover:block"
              style={{ left: -1, right: -1, top: -1, height: 3, background: HOT_EDGE, borderRadius: "3px 3px 0 0" }}
            />
            <span className="absolute inset-x-0 text-center" style={{ ...text, top: 2 }}>
              {tab.label}
            </span>
          </div>
        );
      })}
    </>
  );
}

/* ─── Preview ─────────────────────────────────────────────────────────────── */

const PREVIEW = { left: 17, top: 67, width: DW - 38, height: 100 };

// Caption and window-text sizes for Normal, Large Fonts and Extra Large Fonts.
const PREVIEW_FONTS = [
  { caption: 13, classic: 11, body: 11 },
  { caption: 15, classic: 13, body: 13 },
  { caption: 17, classic: 15, body: 15 },
];

function LunaPreviewWindow({
  scheme,
  active,
  title,
  left,
  top,
  width,
  height,
  font,
  children,
}: {
  scheme: Scheme;
  active: boolean;
  title: string;
  left: number;
  top: number;
  width: number;
  height: number;
  font: number;
  children?: ReactNode;
}) {
  const f = scheme.frame;
  const i = scheme.inactiveFrame;
  return (
    <div className="absolute" style={{ left, top, width, height }}>
      <div
        className="absolute inset-x-0 bottom-0"
        style={{
          top: 29,
          background: "#fff",
          boxShadow: active ? frameShadow(f.left, f.right, f.bottom) : frameShadow(i, i, i),
        }}
      >
        {children}
      </div>
      <LunaTitleBar scheme={scheme} width={width} active={active} title={title} fontSize={PREVIEW_FONTS[font].caption}>
        <CaptionButton kind="close" scheme={scheme} left={width - 26} top={5} dim={!active} />
      </LunaTitleBar>
    </div>
  );
}

const CLASSIC = {
  face: "#d4d0c8",
  raised: "inset -1px -1px #404040, inset 1px 1px #d4d0c8, inset -2px -2px #808080, inset 2px 2px #ffffff",
  sunken: "inset -1px -1px #ffffff, inset 1px 1px #808080, inset -2px -2px #d4d0c8, inset 2px 2px #404040",
};

const CLASSIC_X: Bitmap = ["##....##", ".##..##.", "..####..", "...##...", "..####..", ".##..##.", "##....##"];

/** Windows Classic (the Windows 2000 look), for "Windows Classic style". */
function ClassicPreviewWindow({
  active,
  title,
  left,
  top,
  width,
  height,
  font,
  children,
}: {
  active: boolean;
  title: string;
  left: number;
  top: number;
  width: number;
  height: number;
  font: number;
  children?: ReactNode;
}) {
  const size = PREVIEW_FONTS[font].classic;
  return (
    <div className="absolute" style={{ left, top, width, height, background: CLASSIC.face, boxShadow: CLASSIC.raised }}>
      <div
        className="absolute"
        style={{
          left: 4,
          top: 4,
          right: 4,
          height: 18,
          background: active ? "linear-gradient(to right, #0a246a, #a6caf0)" : "linear-gradient(to right, #808080, #c0c0c0)",
        }}
      >
        <span
          className="absolute"
          style={{ ...text, left: 3, top: 9 - Math.round(size * 0.6), fontSize: size, lineHeight: `${size + 2}px`, fontWeight: 700, color: active ? "#fff" : "#d4d0c8" }}
        >
          {title}
        </span>
        <div className="absolute" style={{ right: 2, top: 2, width: 16, height: 14, background: CLASSIC.face, boxShadow: CLASSIC.raised }}>
          <PixelArt rows={CLASSIC_X} style={{ position: "absolute", left: 4, top: 3, color: "#000" }} />
        </div>
      </div>
      <div className="absolute" style={{ left: 4, top: 23, right: 4, bottom: 4, background: "#fff", boxShadow: CLASSIC.sunken }}>
        {children}
      </div>
    </div>
  );
}

function Preview({ style, scheme, font }: { style: number; scheme: SchemeId; font: number }) {
  const s = SCHEMES[scheme];
  const body = PREVIEW_FONTS[font].body;
  const windowText = (
    <span className="absolute" style={{ ...text, left: 6, top: 5, fontSize: body, lineHeight: `${body + 2}px` }}>
      Window Text
    </span>
  );
  return (
    <div
      className="absolute overflow-hidden"
      style={{ ...PREVIEW, background: "#fff", border: "1px solid #7f9db9" }}
    >
      {style === 0 ? (
        <>
          <LunaPreviewWindow scheme={s} active={false} title="Inactive Window" left={10} top={8} width={220} height={70} font={font} />
          <LunaPreviewWindow scheme={s} active title="Active Window" left={30} top={36} width={290} height={60} font={font}>
            {windowText}
          </LunaPreviewWindow>
        </>
      ) : (
        <>
          <ClassicPreviewWindow active={false} title="Inactive Window" left={10} top={8} width={220} height={70} font={font} />
          <ClassicPreviewWindow active title="Active Window" left={30} top={34} width={290} height={62} font={font}>
            {windowText}
          </ClassicPreviewWindow>
        </>
      )}
    </div>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

const PAGE_TOP = 56;
const COMBO_W = 230;
const LABEL_1 = PREVIEW.top + PREVIEW.height + 9;
const COMBO_1 = LABEL_1 + 16;
const LABEL_2 = COMBO_1 + COMBO_H + 9;
const COMBO_2 = LABEL_2 + 16;
const LABEL_3 = COMBO_2 + COMBO_H + 9;
const COMBO_3 = LABEL_3 + 16;
const PAGE_BOTTOM = COMBO_3 + COMBO_H + 11; // the page's bottom border row
const BUTTONS_TOP = PAGE_BOTTOM + 9;
// Buttons, 7px of face, then the 3px frame — as measured.
const DH = BUTTONS_TOP + 23 + 7 + 3;
export const WINDOWS_XP_SIZE = { width: DW, height: DH };
const SIDE_BUTTON_LEFT = PREVIEW.left + PREVIEW.width - 75;

interface Settings {
  style: number;
  scheme: number;
  font: number;
}

export function WindowsXpScene({ onHint }: SceneProps) {
  const [pending, setPending] = useState<Settings>({ style: 0, scheme: 0, font: 0 });
  const [applied, setApplied] = useState<Settings>({ style: 0, scheme: 0, font: 0 });
  const [cues, setCues] = useState(false);
  const hinted = useRef(false);

  const chrome = SCHEMES[SCHEME_IDS[applied.scheme]];
  const dirty = pending.style !== applied.style || pending.scheme !== applied.scheme || pending.font !== applied.font;
  const f = chrome.frame;

  const change = (key: keyof Settings) => (index: number) => {
    setPending((p) => ({ ...p, [key]: index }));
    if (key === "scheme" && index !== applied.scheme && !hinted.current) {
      hinted.current = true;
      onHint("Only the preview changed until you pressed Apply.");
    }
  };

  const comboProps = { width: COMBO_W, left: PREVIEW.left, scheme: chrome, cues, onKeyboard: () => setCues(true) };

  return (
    <div className="relative select-none" style={{ width: DW, height: DH, cursor: cursors.windows }}>
      {/* Window body and its 3px frame. */}
      <div
        className="absolute inset-x-0 bottom-0"
        style={{ top: 29, background: FACE, boxShadow: frameShadow(f.left, f.right, f.bottom) }}
      />

      <LunaTitleBar scheme={chrome} width={DW} title="Display Properties">
        <CaptionButton kind="help" scheme={chrome} left={DW - 49} top={5} />
        <CaptionButton kind="close" scheme={chrome} left={DW - 26} top={5} />
      </LunaTitleBar>

      <Tabs />

      {/* Tab page: a gray-green border, a white-to-beige wash, a soft shadow. */}
      <div
        className="absolute"
        style={{
          left: 9,
          top: PAGE_TOP,
          width: DW - 20,
          height: PAGE_BOTTOM - PAGE_TOP + 1,
          border: "1px solid #919b9c",
          background: "linear-gradient(#fcfcfe, #f4f3ee 224px, #f4f3ee)",
          boxShadow: "inset 1px 0 #fcfcfe, inset -1px 0 #fcfcfe, inset 0 -1px #fcfcfe, 1px 1px 0 #d0cebf, 2px 2px 0 #e3e0d0",
        }}
      />

      <Preview style={pending.style} scheme={SCHEME_IDS[pending.scheme]} font={pending.font} />

      <span className="absolute" style={{ ...text, left: PREVIEW.left, top: LABEL_1 }}>
        Windows and buttons:
      </span>
      <span className="absolute" style={{ ...text, left: PREVIEW.left, top: LABEL_2 }}>
        Color scheme:
      </span>
      <span className="absolute" style={{ ...text, left: PREVIEW.left, top: LABEL_3 }}>
        Font size:
      </span>

      <XpButton label="Effects..." left={SIDE_BUTTON_LEFT} top={COMBO_2 - 1} />
      <XpButton label="Advanced" left={SIDE_BUTTON_LEFT} top={COMBO_3 - 1} />

      <XpButton label="OK" left={DW - 246} top={BUTTONS_TOP} isDefault onClick={() => setApplied(pending)} />
      <XpButton label="Cancel" left={DW - 165} top={BUTTONS_TOP} onClick={() => setPending(applied)} />
      <XpButton label="Apply" left={DW - 84} top={BUTTONS_TOP} disabled={!dirty} onClick={() => setApplied(pending)} />

      <XpCombo {...comboProps} id="style" label="Windows and buttons" items={STYLE_NAMES} value={pending.style} onChange={change("style")} top={COMBO_1} />
      <XpCombo {...comboProps} id="scheme" label="Color scheme" items={SCHEME_NAMES} value={pending.scheme} onChange={change("scheme")} top={COMBO_2} />
      <XpCombo {...comboProps} id="font" label="Font size" items={FONT_SIZES} value={pending.font} onChange={change("font")} top={COMBO_3} />
    </div>
  );
}
