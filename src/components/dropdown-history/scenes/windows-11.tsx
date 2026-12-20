import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMenuTracking } from "../use-menu-tracking";

/*
 * Windows 11 (2021) — Settings › Personalization › Colors.
 *
 * WinUI's ComboBox after its 2021 visual update (microsoft-ui-xaml
 * ComboBox_themeresources.xaml): 32px tall, 4px corners, a 70% white fill
 * whose border darkens along the bottom edge, a secondary-colored chevron that
 * dips when pressed. The drop-down is an in-app acrylic surface with 8px
 * corners and a 1px stroke; it splits open from the box itself, positioned so
 * the selected item sits exactly over it, and marks that item with a 3×16
 * accent pill that squishes while pressed.
 *
 * Choose Dark and the page turns dark. Custom splits the choice in two:
 * Windows mode paints the taskbar, app mode paints Settings itself.
 */

// Segoe UI Variable where Windows fonts exist; Open Sans (self-hosted via
// @fontsource, same designer as Segoe UI) elsewhere.
const FONT = '"Segoe UI Variable Text", "Segoe UI", "Open Sans", sans-serif';
const DISPLAY = '"Segoe UI Variable Display", "Segoe UI", "Open Sans", sans-serif';

const W = 560;
const H = 340;
export const WINDOWS_11_SIZE = { width: W, height: H };

/* ─── Theme tokens (WinUI Common_themeresources) ──────────────────────────── */

interface Theme {
  mica: string;
  card: string;
  cardStroke: string;
  divider: string;
  text: string;
  textSecondary: string;
  control: string;
  controlHover: string;
  controlPressed: string;
  controlStroke: string;
  /** ControlStrokeColorSecondary: the elevation edge (bottom in light, top in dark). */
  controlEdge: string;
  edgeSide: "bottom" | "top";
  subtleHover: string;
  subtlePressed: string;
  acrylic: string;
  acrylicFallback: string;
  flyoutStroke: string;
  flyoutShadow: string;
  accent: string;
  onAccent: string;
  focusOuter: string;
  focusInner: string;
  strongStroke: string;
  taskbar: string;
  taskbarFallback: string;
  taskbarStroke: string;
  taskbarActive: string;
}

const LIGHT: Theme = {
  mica: "#f3f3f3", // SolidBackgroundFillColorBase
  card: "rgba(255, 255, 255, 0.7)", // CardBackgroundFillColorDefault #B3FFFFFF
  cardStroke: "rgba(0, 0, 0, 0.0588)", // CardStrokeColorDefault #0F000000
  divider: "rgba(0, 0, 0, 0.0588)", // DividerStrokeColorDefault #0F000000
  text: "rgba(0, 0, 0, 0.8956)", // TextFillColorPrimary #E4000000
  textSecondary: "rgba(0, 0, 0, 0.6196)", // TextFillColorSecondary #9E000000
  control: "rgba(255, 255, 255, 0.7)", // ControlFillColorDefault #B3FFFFFF
  controlHover: "rgba(249, 249, 249, 0.5)", // ControlFillColorSecondary #80F9F9F9
  controlPressed: "rgba(249, 249, 249, 0.3)", // ControlFillColorTertiary #4DF9F9F9
  controlStroke: "rgba(0, 0, 0, 0.0588)", // ControlStrokeColorDefault #0F000000
  controlEdge: "rgba(0, 0, 0, 0.1608)", // ControlStrokeColorSecondary #29000000
  edgeSide: "bottom",
  subtleHover: "rgba(0, 0, 0, 0.0353)", // SubtleFillColorSecondary #09000000
  subtlePressed: "rgba(0, 0, 0, 0.0235)", // SubtleFillColorTertiary #06000000
  acrylic: "rgba(252, 252, 252, 0.85)", // AcrylicInAppFillColorDefault: tint #FCFCFC, luminosity 0.85
  acrylicFallback: "#f9f9f9",
  flyoutStroke: "rgba(0, 0, 0, 0.0588)", // SurfaceStrokeColorFlyout #0F000000
  flyoutShadow: "0 8px 16px rgba(0, 0, 0, 0.14)",
  accent: "#005fb8", // AccentFillColorDefault = SystemAccentColorDark1
  onAccent: "#ffffff",
  focusOuter: "rgba(0, 0, 0, 0.8956)", // FocusStrokeColorOuter
  focusInner: "rgba(255, 255, 255, 0.7)", // FocusStrokeColorInner
  strongStroke: "rgba(0, 0, 0, 0.4471)", // ControlStrongStrokeColorDefault #72000000
  taskbar: "rgba(238, 238, 238, 0.85)",
  taskbarFallback: "#eeeeee",
  taskbarStroke: "rgba(0, 0, 0, 0.0588)",
  taskbarActive: "rgba(255, 255, 255, 0.7)",
};

const DARK: Theme = {
  mica: "#202020",
  card: "rgba(255, 255, 255, 0.051)", // #0DFFFFFF
  cardStroke: "rgba(0, 0, 0, 0.098)", // #19000000
  divider: "rgba(255, 255, 255, 0.0824)", // #15FFFFFF
  text: "#ffffff",
  textSecondary: "rgba(255, 255, 255, 0.7725)", // #C5FFFFFF
  control: "rgba(255, 255, 255, 0.0588)", // #0FFFFFFF
  controlHover: "rgba(255, 255, 255, 0.0824)", // #15FFFFFF
  controlPressed: "rgba(255, 255, 255, 0.0314)", // #08FFFFFF
  controlStroke: "rgba(255, 255, 255, 0.0706)", // #12FFFFFF
  controlEdge: "rgba(255, 255, 255, 0.0941)", // #18FFFFFF
  edgeSide: "top",
  subtleHover: "rgba(255, 255, 255, 0.0588)", // #0FFFFFFF
  subtlePressed: "rgba(255, 255, 255, 0.0392)", // #0AFFFFFF
  acrylic: "rgba(44, 44, 44, 0.96)", // tint #2C2C2C, luminosity 0.96
  acrylicFallback: "#2c2c2c",
  flyoutStroke: "rgba(0, 0, 0, 0.2)", // #33000000
  flyoutShadow: "0 8px 16px rgba(0, 0, 0, 0.26)",
  accent: "#60cdff", // SystemAccentColorLight2
  onAccent: "#000000",
  focusOuter: "#ffffff",
  focusInner: "rgba(0, 0, 0, 0.7)",
  strongStroke: "rgba(255, 255, 255, 0.5451)", // #8BFFFFFF
  taskbar: "rgba(28, 28, 28, 0.85)",
  taskbarFallback: "#1c1c1c",
  taskbarStroke: "rgba(255, 255, 255, 0.07)",
  taskbarActive: "rgba(255, 255, 255, 0.06)",
};

const body = (t: Theme, size = 14): CSSProperties => ({
  fontFamily: FONT,
  fontSize: size,
  lineHeight: size === 14 ? "20px" : "16px",
  color: t.text,
  whiteSpace: "pre",
});

/* ─── ComboBox ────────────────────────────────────────────────────────────── */

const BOX_H = 32;
const ITEM_H = 32;
const ITEM_PITCH = 36; // item margin 5,2,5,2
const POPUP_PAD = 4; // content margin top and bottom
const EASE_DECELERATE = [0.1, 0.9, 0.2, 1] as const;

/** Where row `i` sits inside the popup (its top edge, border included). */
const rowTop = (i: number) => 1 + POPUP_PAD + i * ITEM_PITCH + 2;

function Chevron({ color }: { color: string }) {
  // Segoe Fluent Icons E70D, ChevronDown, at 12px.
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden style={{ display: "block" }}>
      <path d="M1.9 4.2 6 8.3l4.1-4.1" fill="none" stroke={color} strokeWidth={1.05} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ComboBox({
  id,
  label,
  items,
  value,
  onChange,
  width,
  t,
  translucent,
}: {
  id: string;
  label: string;
  items: readonly string[];
  value: number;
  onChange: (index: number) => void;
  width: number;
  t: Theme;
  translucent: boolean;
}) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(false);
  const [pressing, setPressing] = useState(false);
  const [pressedRow, setPressedRow] = useState<number | null>(null);
  const [focusRing, setFocusRing] = useState(false);

  const { rootRef, state, isLit, triggerProps, menuProps, itemProps, openMenu, choose, close } =
    useMenuTracking<HTMLDivElement>({
      sticky: true,
      keyboard: true,
      itemCount: () => items.length,
      typeahead: () => items,
      initialHighlight: () => value,
      onChoose: (_, index) => onChange(index),
    });

  const open = state.menu !== null;

  useEffect(() => {
    if (!pressing && pressedRow === null) return;
    const up = () => {
      setPressing(false);
      setPressedRow(null);
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [pressing, pressedRow]);

  const trigger = triggerProps(id);
  const popupH = 2 + POPUP_PAD * 2 + items.length * ITEM_PITCH;
  // The popup sits so the selected item covers the box, and is 5px wider on
  // each side so item text (5 + 11px in) lines up with the box's 12px.
  const popupTop = -rowTop(value);
  // Split open: the clip starts as the selected row and grows to the whole
  // surface (with room for the shadow).
  const band = (i: number) => `inset(${rowTop(i)}px -24px ${popupH - rowTop(i) - ITEM_H}px -24px)`;
  const whole = "inset(-24px -24px -24px -24px)";
  const variants = {
    closed: (i: number) => (reduce ? { clipPath: whole, opacity: 1 } : { clipPath: band(i), opacity: 1 }),
    open: {
      clipPath: whole,
      opacity: 1,
      transition: reduce ? { duration: 0 } : { duration: 0.25, ease: EASE_DECELERATE },
    },
    // It folds back into the newly chosen row as it goes.
    gone: (i: number) =>
      reduce
        ? { opacity: 0, transition: { duration: 0.1 } }
        : { clipPath: band(i), opacity: 0, transition: { duration: 0.15, ease: [0.7, 0, 1, 0.5] as const } },
  };

  const edge = pressing || open ? t.controlStroke : t.controlEdge;
  const fill = pressing ? t.controlPressed : hover ? t.controlHover : t.control;

  return (
    <div ref={rootRef} className="relative" style={{ width, height: BOX_H }}>
      <div
        {...trigger}
        role="combobox"
        tabIndex={0}
        aria-label={label}
        aria-controls={`w11-${id}`}
        aria-expanded={open}
        className="absolute inset-0 touch-none outline-none"
        style={{
          borderRadius: 4,
          background: fill,
          // ControlElevationBorder: one edge a shade stronger (flat while pressed).
          borderWidth: 1,
          borderStyle: "solid",
          borderLeftColor: t.controlStroke,
          borderRightColor: t.controlStroke,
          borderTopColor: t.edgeSide === "top" ? edge : t.controlStroke,
          borderBottomColor: t.edgeSide === "bottom" ? edge : t.controlStroke,
          // Keyboard focus: FocusStrokeColorOuter 2px around FocusStrokeColorInner 1px.
          boxShadow: focusRing && !open ? `0 0 0 1px ${t.focusInner}, 0 0 0 3px ${t.focusOuter}` : undefined,
        }}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onFocus={(e) => setFocusRing(e.currentTarget.matches(":focus-visible"))}
        onBlur={() => {
          setFocusRing(false);
          close();
        }}
        onPointerDown={(e) => {
          if (e.button === 0) {
            setPressing(true);
            setFocusRing(false);
          }
          trigger.onPointerDown(e);
        }}
        onKeyDown={(e) => {
          if (open) {
            if (e.key === "F4" || (e.altKey && e.key === "ArrowUp")) {
              e.preventDefault();
              if (state.highlight !== null) choose(id, state.highlight);
              else close();
            }
            return;
          }
          setFocusRing(true);
          if (e.key === "F4" || e.key === " " || e.key === "Enter" || (e.altKey && e.key === "ArrowDown")) {
            e.preventDefault();
            openMenu(id, value);
            return;
          }
          // Closed, Up and Down step through the choices in place.
          const to =
            e.key === "ArrowDown" ? value + 1 : e.key === "ArrowUp" ? value - 1 : e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : null;
          if (to !== null) {
            e.preventDefault();
            const next = Math.min(Math.max(to, 0), items.length - 1);
            if (next !== value) onChange(next);
          }
        }}
      >
        <span className="absolute" style={{ ...body(t), left: 11, top: 4 }}>
          {items[value]}
        </span>
        <span
          className="absolute"
          style={{
            left: width - 27,
            top: 9,
            // AnimatedChevronDownSmall dips while the box is held.
            transform: pressing ? "translateY(2px)" : "none",
            transition: "transform 167ms cubic-bezier(0, 0, 0, 1)",
          }}
        >
          <Chevron color={t.textSecondary} />
        </span>
      </div>

      <AnimatePresence custom={value}>
        {open && (
          <motion.div
            key="popup"
            {...menuProps(id)}
            id={`w11-${id}`}
            aria-label={label}
            custom={value}
            variants={variants}
            initial="closed"
            animate="open"
            exit="gone"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              const row = (e.target as HTMLElement).closest<HTMLElement>("[data-menu-item]");
              if (e.button === 0 && row) setPressedRow(Number(row.dataset.menuItem));
            }}
            className="absolute z-30 touch-none"
            style={{
              left: -5,
              top: popupTop,
              width: width + 10,
              height: popupH,
              borderRadius: 8,
              border: `1px solid ${t.flyoutStroke}`,
              background: translucent ? t.acrylic : t.acrylicFallback,
              backdropFilter: translucent ? "blur(30px) saturate(125%)" : undefined,
              WebkitBackdropFilter: translucent ? "blur(30px) saturate(125%)" : undefined,
              boxShadow: t.flyoutShadow,
              paddingTop: POPUP_PAD,
            }}
          >
            {items.map((item, i) => {
              const selected = i === value;
              const pressed = pressedRow === i;
              const lit = isLit(id, i);
              return (
                <div key={item} style={{ height: ITEM_PITCH, padding: "2px 5px" }}>
                  <div
                    {...itemProps(i)}
                    aria-selected={selected}
                    className="relative"
                    style={{
                      height: ITEM_H,
                      borderRadius: 3,
                      background: pressed ? t.subtlePressed : lit || selected ? t.subtleHover : undefined,
                    }}
                  >
                    {selected && (
                      <span
                        aria-hidden
                        className="absolute"
                        style={{
                          left: 0,
                          top: 8,
                          width: 3,
                          height: 16,
                          borderRadius: 1.5,
                          background: t.accent,
                          transform: pressed ? "scaleY(0.625)" : "scaleY(1)",
                          transition: "transform 167ms cubic-bezier(0, 0, 0, 1)",
                        }}
                      />
                    )}
                    <span className="absolute" style={{ ...body(t), left: 11, top: 5 }}>
                      {item}
                    </span>
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Toggle switch ───────────────────────────────────────────────────────── */

function ToggleSwitch({ on, onToggle, t, label }: { on: boolean; onToggle: () => void; t: Theme; label: string }) {
  const [hover, setHover] = useState(false);
  const [held, setHeld] = useState(false);
  // The knob grows under the pointer and stretches while held.
  const knobW = held ? 17 : hover ? 14 : 12;
  const knobH = hover || held ? 14 : 12;
  return (
    <div className="flex items-center" style={{ gap: 12 }}>
      <span style={body(t)}>{on ? "On" : "Off"}</span>
      <div
        role="switch"
        tabIndex={0}
        aria-checked={on}
        aria-label={label}
        className="relative touch-none outline-none"
        style={{
          width: 40,
          height: 20,
          borderRadius: 10,
          background: on ? t.accent : undefined,
          // Off: a strong 1px outline. On: solid accent (the border turns transparent).
          border: `1px solid ${on ? "transparent" : t.strongStroke}`,
        }}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => {
          setHover(false);
          setHeld(false);
        }}
        onPointerDown={(e) => {
          if (e.button === 0) setHeld(true);
        }}
        onPointerUp={() => {
          if (!held) return;
          setHeld(false);
          onToggle();
        }}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            onToggle();
          }
        }}
      >
        <span
          className="absolute"
          style={{
            width: knobW,
            height: knobH,
            borderRadius: knobH / 2,
            // Inside the 1px border: a 38×18 box, knob 4px from either end.
            top: (18 - knobH) / 2,
            left: on ? 35 - knobW : 3,
            background: on ? t.onAccent : t.textSecondary,
            transition: "left 167ms cubic-bezier(0, 0, 0, 1), width 167ms cubic-bezier(0, 0, 0, 1), height 167ms cubic-bezier(0, 0, 0, 1), top 167ms cubic-bezier(0, 0, 0, 1)",
          }}
        />
      </div>
    </div>
  );
}

/* ─── Chrome ──────────────────────────────────────────────────────────────── */

function PaletteIcon({ color }: { color: string }) {
  // Segoe Fluent's Personalize palette, 20px.
  return (
    <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden style={{ display: "block" }}>
      <path
        d="M10 2.5c-4.4 0-7.5 3.1-7.5 7.1 0 4 3.3 7.9 7.2 7.9 1.3 0 2-.7 2-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.1 0-.9.7-1.6 1.6-1.6h1.8c2.1 0 3.4-1.4 3.4-3.4 0-3.4-3.3-6.1-7.5-6.1Z"
        fill="none"
        stroke={color}
        strokeWidth={1.1}
        strokeLinejoin="round"
      />
      <circle cx={6.4} cy={9.4} r={1.1} fill={color} />
      <circle cx={8.6} cy={6.1} r={1.1} fill={color} />
      <circle cx={12.4} cy={6.1} r={1.1} fill={color} />
    </svg>
  );
}

function TransparencyIcon({ color }: { color: string }) {
  return (
    <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden style={{ display: "block" }}>
      <rect x={2.55} y={2.55} width={10.4} height={10.4} rx={1.6} fill="none" stroke={color} strokeWidth={1.1} />
      <rect x={7.05} y={7.05} width={10.4} height={10.4} rx={1.6} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={1.1} />
    </svg>
  );
}

function CaptionGlyph({ kind, color }: { kind: "min" | "max" | "close"; color: string }) {
  return (
    <svg width={10} height={10} viewBox="0 0 10 10" aria-hidden style={{ display: "block" }}>
      {kind === "min" && <path d="M0 5.5h10" stroke={color} strokeWidth={1} />}
      {kind === "max" && <rect x={0.5} y={0.5} width={9} height={9} rx={1} fill="none" stroke={color} strokeWidth={1} />}
      {kind === "close" && <path d="M.5.5l9 9m0-9-9 9" stroke={color} strokeWidth={1} />}
    </svg>
  );
}

/** The Windows 11 taskbar, centered: Start, Search, File Explorer, Settings (running). */
function Taskbar({ t, translucent }: { t: Theme; translucent: boolean }) {
  const dark = t === DARK;
  const slot = (key: string, icon: ReactNode, active = false) => (
    <div key={key} className="relative flex items-center justify-center" style={{ width: 40, height: 40, borderRadius: 4, background: active ? t.taskbarActive : undefined }}>
      {icon}
      {active && (
        <span className="absolute" style={{ left: 12, bottom: 1, width: 16, height: 3, borderRadius: 1.5, background: t.accent }} />
      )}
    </div>
  );
  return (
    <div
      className="absolute inset-x-0 bottom-0 flex items-center justify-center"
      style={{
        height: 48,
        gap: 4,
        background: translucent ? t.taskbar : t.taskbarFallback,
        backdropFilter: translucent ? "blur(30px) saturate(125%)" : undefined,
        WebkitBackdropFilter: translucent ? "blur(30px) saturate(125%)" : undefined,
        borderTop: `1px solid ${t.taskbarStroke}`,
      }}
    >
      {slot(
        "start",
        <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
          <defs>
            <linearGradient id="w11-start" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#1ba1ff" />
              <stop offset="1" stopColor="#0063d1" />
            </linearGradient>
          </defs>
          <rect x={1} y={1} width={10.5} height={10.5} rx={1} fill="url(#w11-start)" />
          <rect x={12.5} y={1} width={10.5} height={10.5} rx={1} fill="url(#w11-start)" />
          <rect x={1} y={12.5} width={10.5} height={10.5} rx={1} fill="url(#w11-start)" />
          <rect x={12.5} y={12.5} width={10.5} height={10.5} rx={1} fill="url(#w11-start)" />
        </svg>,
      )}
      {slot(
        "search",
        <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
          <circle cx={10} cy={10} r={6.2} fill="none" stroke={t.text} strokeWidth={1.6} />
          <path d="m14.6 14.6 5.4 5.4" stroke={t.text} strokeWidth={1.8} strokeLinecap="round" />
        </svg>,
      )}
      {slot(
        "explorer",
        <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
          <path d="M2 6.5A1.5 1.5 0 0 1 3.5 5h5.4l2 2H20.5A1.5 1.5 0 0 1 22 8.5V9H2Z" fill="#e8a317" />
          <rect x={2} y={8} width={20} height={12} rx={1.5} fill="#ffc83d" />
          <rect x={2} y={8} width={20} height={2} fill="#ffd96b" />
        </svg>,
      )}
      {slot(
        "settings",
        <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
          <path
            d="M12 2.5 14 4.2l2.6-.3.9 2.4 2.3 1.2-.4 2.6 1.4 2.2-1.4 2.2.4 2.6-2.3 1.2-.9 2.4-2.6-.3L12 21.5l-2-1.7-2.6.3-.9-2.4-2.3-1.2.4-2.6L3.2 12l1.4-2.2-.4-2.6 2.3-1.2.9-2.4 2.6.3Z"
            fill={dark ? "#9aa0a6" : "#6e737a"}
          />
          <circle cx={12} cy={12} r={3.6} fill={dark ? "#2c2c2c" : "#f3f3f3"} />
          <circle cx={12} cy={12} r={3.6} fill="none" stroke="#0078d4" strokeWidth={1.4} />
        </svg>,
        true,
      )}
      <div className="absolute flex flex-col items-end" style={{ right: 12, top: 8 }}>
        <span style={{ ...body(t, 12), textAlign: "right" }}>10:24 AM</span>
        <span style={{ ...body(t, 12), textAlign: "right" }}>10/5/2021</span>
      </div>
    </div>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

const MODES = ["Light", "Dark", "Custom"];
const LIGHT_DARK = ["Light", "Dark"];

const CARD_X = 24;
const CARD_W = W - 48;
const CARD_TOP = 96;
const CARD_H = 68;
const SUB_H = 53; // a divider, then 52px
const COMBO_W = 120;
const WINDOW_H = H - 48;
const EXPANDED = SUB_H * 2;

function SettingCard({
  t,
  icon,
  title,
  description,
  control,
}: {
  t: Theme;
  icon: ReactNode;
  title: string;
  description: string;
  control: ReactNode;
}) {
  return (
    <div className="relative" style={{ height: CARD_H }}>
      <div className="absolute" style={{ left: 18, top: 24 }}>
        {icon}
      </div>
      <span className="absolute" style={{ ...body(t), left: 58, top: 16 }}>
        {title}
      </span>
      {/* Kept clear of the control on the right (a narrower window than the
          real Settings app, so the copy has less room than it did there). */}
      <span
        className="absolute truncate"
        style={{ ...body(t, 12), left: 58, top: 36, maxWidth: CARD_W - 58 - COMBO_W - 32, color: t.textSecondary }}
      >
        {description}
      </span>
      <div className="absolute" style={{ right: 16, top: (CARD_H - BOX_H) / 2 }}>
        {control}
      </div>
    </div>
  );
}

export function Windows11Scene() {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState(0);
  const [windowsMode, setWindowsMode] = useState(1); // Custom starts Windows dark…
  const [appMode, setAppMode] = useState(0); // …and apps light, as Windows 11 does.
  const [translucent, setTranslucent] = useState(true);

  const custom = mode === 2;
  const app = (custom ? appMode : mode) === 1 ? DARK : LIGHT;
  const shell = (custom ? windowsMode : mode) === 1 ? DARK : LIGHT;
  const t = app;

  const cardSurface: CSSProperties = {
    position: "absolute",
    left: CARD_X,
    width: CARD_W,
    borderRadius: 4,
    background: t.card,
    border: `1px solid ${t.cardStroke}`,
  };
  const unfold = reduce ? { duration: 0 } : { duration: 0.25, ease: EASE_DECELERATE };

  return (
    <div className="relative overflow-hidden select-none" style={{ width: W, height: H, cursor: "default" }}>
      {/* Settings, maximized above the taskbar. */}
      <div className="absolute inset-x-0 top-0" style={{ height: WINDOW_H, background: t.mica }}>
        {/* Title bar: back, app name, caption buttons. */}
        <div className="absolute inset-x-0 top-0" style={{ height: 32 }}>
          <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden className="absolute" style={{ left: 16, top: 8 }}>
            <path d="M14 8H2.5M7 3.5 2.5 8 7 12.5" fill="none" stroke={t.text} strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="absolute" style={{ ...body(t, 12), left: 48, top: 8 }}>
            Settings
          </span>
          {(["min", "max", "close"] as const).map((kind, i) => (
            <div key={kind} className="absolute flex items-center justify-center" style={{ right: (2 - i) * 46, top: 0, width: 46, height: 32 }}>
              <CaptionGlyph kind={kind} color={t.text} />
            </div>
          ))}
        </div>

        {/* Breadcrumb header: ancestors secondary, the current page primary. */}
        <div className="absolute flex items-center" style={{ left: CARD_X + 2, top: 44, height: 36, gap: 12 }}>
          <span style={{ fontFamily: DISPLAY, fontSize: 28, lineHeight: "36px", fontWeight: 600, color: t.textSecondary }}>Personalization</span>
          <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden>
            <path d="m6 3 5 5-5 5" fill="none" stroke={t.textSecondary} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span style={{ fontFamily: DISPLAY, fontSize: 28, lineHeight: "36px", fontWeight: 600, color: t.text }}>Colors</span>
        </div>

      </div>

      {/* Transparency effects: pushed down by Custom, cut off by the window's bottom edge. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 overflow-hidden" style={{ height: WINDOW_H }}>
        <motion.div
          className="pointer-events-auto"
          style={{ ...cardSurface, height: CARD_H + 2 }}
          initial={false}
          animate={{ top: CARD_TOP + CARD_H + 2 + (custom ? EXPANDED : 0) + 4 }}
          transition={unfold}
        >
          <SettingCard
            t={t}
            icon={<TransparencyIcon color={t.text} />}
            title="Transparency effects"
            description="Windows and some apps appear translucent"
            control={<ToggleSwitch on={translucent} onToggle={() => setTranslucent((v) => !v)} t={t} label="Transparency effects" />}
          />
        </motion.div>
      </div>

      <Taskbar t={shell} translucent={translucent} />

      {/* Choose your mode, stacked above the rest: like any WinUI popup, its
          drop-downs may hang over the taskbar. Custom unfolds two more rows. */}
      <div className="absolute" style={{ left: CARD_X, top: CARD_TOP, width: CARD_W, padding: "1px 1px 0", zIndex: 1 }}>
        <motion.div
          className="absolute inset-x-0 top-0"
          style={{ borderRadius: 4, background: t.card, border: `1px solid ${t.cardStroke}` }}
          initial={false}
          animate={{ height: CARD_H + 2 + (custom ? EXPANDED : 0) }}
          transition={unfold}
        />
        <SettingCard
          t={t}
          icon={<PaletteIcon color={t.text} />}
          title="Choose your mode"
          description="Change the colors in Windows and your apps"
          control={<ComboBox id="mode" label="Choose your mode" items={MODES} value={mode} onChange={setMode} width={COMBO_W} t={t} translucent={translucent} />}
        />
        <AnimatePresence initial={false}>
          {custom && (
            <motion.div
              key="custom"
              initial={{ opacity: 0, y: reduce ? 0 : -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -12, transition: { duration: reduce ? 0 : 0.12 } }}
              transition={unfold}
            >
              {(
                [
                  ["Choose your default Windows mode", windowsMode, setWindowsMode, "windows"],
                  ["Choose your default app mode", appMode, setAppMode, "app"],
                ] as const
              ).map(([title, value, set, key]) => (
                <div key={key} className="relative" style={{ height: SUB_H, borderTop: `1px solid ${t.divider}` }}>
                  <span className="absolute" style={{ ...body(t), left: 58, top: 16 }}>
                    {title}
                  </span>
                  <div className="absolute" style={{ right: 16, top: 10 }}>
                    <ComboBox id={key} label={title} items={LIGHT_DARK} value={value} onChange={set} width={COMBO_W} t={t} translucent={translucent} />
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
