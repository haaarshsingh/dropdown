import type { ComponentType } from "react";
import { BIG_SUR_SIZE, BigSurScene } from "./scenes/big-sur";
import { CHOSEN_SIZE, ChosenScene } from "./scenes/chosen";
import { IPHONE_SIZE, IphoneScene } from "./scenes/iphone";
import { LISA_1983_SIZE, Lisa1983Scene } from "./scenes/lisa-1983";
import { MAC_1984_SIZE, Mac1984Scene } from "./scenes/mac-1984";
import { MAC_1987_SIZE, Mac1987Scene, SYSTEM_7_SIZE, System7Scene } from "./scenes/mac-standard-file";
import { MAC_OS_8_SIZE, MacOs8Scene } from "./scenes/mac-os-8";
import { MAC_OS_X_SIZE, MacOsXScene } from "./scenes/mac-os-x";
import { MATERIAL_SIZE, MaterialScene } from "./scenes/material";
import { MOSAIC_SIZE, MosaicScene } from "./scenes/mosaic";
import { SHADCN_2026_SIZE, Shadcn2026Scene } from "./scenes/shadcn-2026";
import { TAHOE_SIZE, TahoeScene } from "./scenes/tahoe";
import { WINDOWS_30_SIZE, Windows30Scene } from "./scenes/windows-3";
import { WINDOWS_95_SIZE, Windows95Scene } from "./scenes/windows-95";
import { WINDOWS_11_SIZE, Windows11Scene } from "./scenes/windows-11";
import { WINDOWS_XP_SIZE, WindowsXpScene } from "./scenes/windows-xp";
import type { SceneProps } from "./scenes/types";

export interface Era {
  /** URL hash. */
  id: string;
  year: number;
  /** Dark half of the caption ("macOS Tahoe"). */
  platform: string;
  /** Gray half of the caption ("Pop-up button"). */
  title: string;
  /** One or two sentences of history under the display. */
  context: string;
  Scene: ComponentType<SceneProps>;
  /** Logical size of the scene, including room for its open menu. */
  size: { width: number; height: number };
  /**
   * Zoom steps to try, largest first. Pixel-era scenes prefer whole steps so a
   * font pixel stays a whole number of device pixels.
   */
  zooms: number[];
}

export const ERAS: Era[] = [
  {
    id: "lisa-1983",
    year: 1983,
    platform: "Apple Lisa",
    title: "The first pull-down menu",
    context: "The first pull-down menus, prototyped by Bill Atkinson in 1980. Lisa pixels were taller than wide.",
    Scene: Lisa1983Scene,
    size: LISA_1983_SIZE,
    zooms: [2, 1.5, 1],
  },
  {
    id: "macintosh-1984",
    year: 1984,
    platform: "Macintosh",
    title: "Pull-down menu",
    context: "A menu only lived while you held the button down. A choice blinked three times.",
    Scene: Mac1984Scene,
    size: MAC_1984_SIZE,
    zooms: [2, 1.5, 1],
  },
  {
    id: "macintosh-popup-1987",
    year: 1987,
    platform: "Macintosh",
    title: "Pop-up menu",
    context: "The menu became a control: a shadowed box that opens in place, your choice under the pointer.",
    Scene: Mac1987Scene,
    size: MAC_1987_SIZE,
    zooms: [2, 1.5, 1],
  },
  {
    id: "windows-3-1990",
    year: 1990,
    platform: "Windows 3.0",
    title: "Combo box",
    context: "Windows gets its first combo box: a field, a gray button, an arrow pointing down at a bar.",
    Scene: Windows30Scene,
    size: WINDOWS_30_SIZE,
    zooms: [2, 1.5, 1],
  },
  {
    id: "system-7-1991",
    year: 1991,
    platform: "System 7",
    title: "Pop-up menu with a triangle",
    context: "Nothing said the box was a menu, so System 7 added a small downward triangle.",
    Scene: System7Scene,
    size: SYSTEM_7_SIZE,
    zooms: [2, 1.5, 1],
  },
  {
    id: "mosaic-1993",
    year: 1993,
    platform: "NCSA Mosaic",
    title: "<select>",
    context: "The web's first <select>, shipped in Mosaic 2.0 as a Motif option menu.",
    Scene: MosaicScene,
    size: MOSAIC_SIZE,
    zooms: [1.5, 1],
  },
  {
    id: "windows-95",
    year: 1995,
    platform: "Windows 95",
    title: "Combo box",
    context: "Chiseled bevels, a navy selection and a dotted focus rectangle. F4 opens it.",
    Scene: Windows95Scene,
    size: WINDOWS_95_SIZE,
    zooms: [2, 1.5, 1],
  },
  {
    id: "mac-os-8-1997",
    year: 1997,
    platform: "Mac OS 8",
    title: "Sticky pop-up menu",
    context: "Menus finally stayed open after a click. Twin arrows hinted the list could open upward.",
    Scene: MacOs8Scene,
    size: MAC_OS_8_SIZE,
    zooms: [2, 1.5, 1],
  },
  {
    id: "mac-os-x-2001",
    year: 2001,
    platform: "Mac OS X",
    title: "Aqua pop-up button",
    context: "Aqua: a glossy gel button, a pinstriped menu, and a soft fade on the way out.",
    Scene: MacOsXScene,
    size: MAC_OS_X_SIZE,
    zooms: [1.25, 1],
  },
  {
    id: "windows-xp-2001",
    year: 2001,
    platform: "Windows XP",
    title: "Luna combo box",
    context: "Luna rounded the button and tinted it periwinkle. The list slid open.",
    Scene: WindowsXpScene,
    size: WINDOWS_XP_SIZE,
    zooms: [1.5, 1.25, 1],
  },
  {
    id: "iphone-2007",
    year: 2007,
    platform: "iPhone",
    title: "Picker wheel",
    context: "No mouse, no hover: Safari turned <select> into a slot-machine wheel.",
    Scene: IphoneScene,
    size: IPHONE_SIZE,
    zooms: [1],
  },
  {
    id: "chosen-2011",
    year: 2011,
    platform: "Chosen",
    title: "Searchable select",
    context: "The web started building its own dropdowns, with a search box inside.",
    Scene: ChosenScene,
    size: CHOSEN_SIZE,
    zooms: [1.25, 1],
  },
  {
    id: "material-2014",
    year: 2014,
    platform: "Material Design",
    title: "Dropdown menu",
    context: "Menus became paper on a shadow, opening over their field with an ink ripple.",
    Scene: MaterialScene,
    size: MATERIAL_SIZE,
    zooms: [1.25, 1],
  },
  {
    id: "big-sur-2020",
    year: 2020,
    platform: "macOS Big Sur",
    title: "Pop-up button",
    context: "Rounded corners, roomier rows, and arrows tucked into an accent-colored square.",
    Scene: BigSurScene,
    size: BIG_SUR_SIZE,
    zooms: [1],
  },
  {
    id: "windows-11-2021",
    year: 2021,
    platform: "Windows 11",
    title: "ComboBox",
    context: "Windows adopted the Mac's trick: the list opens over the box, lined up on your choice.",
    Scene: Windows11Scene,
    size: WINDOWS_11_SIZE,
    zooms: [1],
  },
  {
    id: "tahoe-2025",
    year: 2025,
    platform: "macOS Tahoe",
    title: "Liquid Glass menu",
    context: "Liquid Glass menus bend the light behind them, with icons beside many commands.",
    Scene: TahoeScene,
    size: TAHOE_SIZE,
    zooms: [1],
  },
  {
    id: "shadcn-2026",
    year: 2026,
    platform: "shadcn/ui",
    title: "Select",
    context: "Built on Base UI and copied into your codebase. It still opens with your choice over the trigger.",
    Scene: Shadcn2026Scene,
    size: SHADCN_2026_SIZE,
    zooms: [1],
  },
];
