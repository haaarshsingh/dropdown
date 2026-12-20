import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import { useMenuTracking } from "../use-menu-tracking";

/*
 * Material Design (June 2014) on Android 5.0 Lollipop (November 2014).
 *
 * A checkout screen in the stock Indigo/Teal palette: status bar in Indigo
 * 700, app bar in Indigo 500 with a Roboto Medium 20sp title, content on
 * #FAFAFA laid out on the 16dp/72dp keylines. The delivery field is an
 * underlined spinner (54% black line and ▼, accent teal while pressed or
 * open). Its menu is a sheet of paper at 8dp: white, 2dp corners, 8dp of
 * padding, 48dp rows of 16sp text at 87% black inset 16dp. Per the spec it
 * opens over the field with the chosen item exactly on top of it, aligned
 * with the field's text, and it grows from its top center (scale 0.9 → 1 over
 * 220ms while fading in over 150ms), shrinking back the same way. Touches
 * leave ink: a contained ripple spreading from the finger (#40000000 in 5.0).
 * Choosing a speed re-dates the delivery and re-prices the order.
 */

export const MATERIAL_SIZE = { width: 360, height: 400 };

const PRIMARY = "#3f51b5"; // Indigo 500
const PRIMARY_DARK = "#303f9f"; // Indigo 700 (status bar)
const ACCENT = "#009688"; // Theme.Material.Light's default accent, Teal 500
const TEXT = "rgba(0, 0, 0, 0.87)"; // #DE000000
const SECONDARY = "rgba(0, 0, 0, 0.54)"; // #8A000000, colorControlNormal
const DIVIDER = "rgba(0, 0, 0, 0.12)";
const INK = "rgba(0, 0, 0, 0.25)"; // ripple_material_light, #40000000
const INK_ON_DARK = "rgba(255, 255, 255, 0.3)"; // ripple_material_dark, #4DFFFFFF

// 2014 paper shadows come in pairs: a soft ambient layer and a sharper key light.
const Z1 = "0 2px 10px 0 rgba(0, 0, 0, 0.16), 0 2px 5px 0 rgba(0, 0, 0, 0.26)";
const Z2 = "0 6px 20px 0 rgba(0, 0, 0, 0.19), 0 8px 17px 0 rgba(0, 0, 0, 0.2)";

const DECELERATE_QUINT = [0.23, 1, 0.32, 1] as const;
const DECELERATE_CUBIC = [0.215, 0.61, 0.355, 1] as const;
const ACCELERATE_QUINT = [0.755, 0.05, 0.855, 0.06] as const;
const ACCELERATE_CUBIC = [0.55, 0.055, 0.675, 0.19] as const;
const STANDARD = [0.4, 0, 0.2, 1] as const;

const ID = "delivery";
const MENU_ID = "material-delivery";

/** Shipping speeds for an order placed Monday, November 3, 2014. */
const SPEEDS = [
  { label: "Standard", cost: 0, arrives: "Arrives Nov 10 – 12" },
  { label: "Expedited", cost: 5.99, arrives: "Arrives Thursday, Nov 6" },
  { label: "Two-day", cost: 9.99, arrives: "Arrives Wednesday, Nov 5" },
  { label: "Overnight", cost: 19.99, arrives: "Arrives tomorrow, Nov 4" },
] as const;

const PRICE = 649; // Nexus 6, 32 GB

// Geometry, 1dp = 1px. The field's text row is the 48dp box the chosen menu
// row lands on; text baselines sit 28dp down a 48dp row (20dp above its bottom).
const ROW = 48;
const FIELD = { left: 72, right: 336, top: 184 };
/** 5 × 56dp wide; its 16dp text inset lines the items up with the field's text. */
const MENU = { left: FIELD.left - 16, width: 280, padding: 8 };
const MENU_H = MENU.padding * 2 + SPEEDS.length * ROW;
const MIN_TOP = 24 + 8; // menus stay clear of the status bar

const money = (n: number) => `$${n.toFixed(2)}`;

/* ─── Ink ─────────────────────────────────────────────────────────────────── */

interface Wave {
  id: number;
  x: number;
  y: number;
  r: number;
  released: boolean;
}

/** RippleDrawable (5.0): a wave grows from the touch point and fades on release. */
function useInk() {
  const [waves, setWaves] = useState<Wave[]>([]);
  const nextId = useRef(0);
  return {
    waves,
    press: (e: ReactPointerEvent<HTMLElement>) => {
      const el = e.currentTarget;
      const box = el.getBoundingClientRect();
      const k = el.offsetWidth / (box.width || 1); // undo the stage's zoom
      const x = (e.clientX - box.left) * k;
      const y = (e.clientY - box.top) * k;
      const r = Math.hypot(Math.max(x, el.offsetWidth - x), Math.max(y, el.offsetHeight - y));
      nextId.current += 1;
      const id = nextId.current;
      setWaves((ws) => [...ws, { id, x, y, r, released: false }]);
    },
    release: () => setWaves((ws) => (ws.some((w) => !w.released) ? ws.map((w) => ({ ...w, released: true })) : ws)),
    remove: (id: number) => setWaves((ws) => ws.filter((w) => w.id !== id)),
  };
}

type InkState = ReturnType<typeof useInk>;

function Ink({ ink, color }: { ink: InkState; color: string }) {
  const reduce = useReducedMotion();
  return (
    <>
      {ink.waves.map((w) => (
        <motion.span
          key={w.id}
          aria-hidden
          className="pointer-events-none absolute rounded-full"
          style={{ left: w.x - w.r, top: w.y - w.r, width: w.r * 2, height: w.r * 2, background: color }}
          initial={{ scale: reduce ? 1 : 0, opacity: reduce ? 0 : 1 }}
          animate={{ scale: 1, opacity: w.released ? 0 : 1 }}
          transition={{
            scale: { duration: w.released ? 0.3 : 0.8, ease: STANDARD },
            opacity: { duration: w.released ? 0.35 : 0.1, ease: "linear" },
          }}
          onAnimationComplete={() => {
            if (w.released) ink.remove(w.id);
          }}
        />
      ))}
    </>
  );
}

/* ─── Icons (Material icons, 24dp grid) ───────────────────────────────────── */

function Icon({ d, size = 24, color }: { d: string; size?: number; color: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className="block">
      <path d={d} fill={color} />
    </svg>
  );
}

const ARROW_BACK = "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z";
const LOCAL_SHIPPING =
  "M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9l1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z";
const PHONE_ANDROID =
  "M16 1H8C6.34 1 5 2.34 5 4v16c0 1.66 1.34 3 3 3h8c1.66 0 3-1.34 3-3V4c0-1.66-1.34-3-3-3zm-2 20h-4v-1h4v1zm3.25-3H6.75V4h10.5v14z";
const WIFI = "M12.01 21.49L23.64 7c-.45-.34-4.93-4-11.64-4C5.28 3 .81 6.66.36 7l11.63 14.49.01.01.01-.01z";
const SIGNAL = "M2 22h20V2z";
const BATTERY =
  "M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z";

/* ─── Pieces ──────────────────────────────────────────────────────────────── */

/** Text placed by its baseline in a 20px line box (Roboto: ascent 0.928em, height 1.172em). */
function Line({
  x,
  baseline,
  size = 16,
  weight = 400,
  color = TEXT,
  alignRight,
  children,
}: {
  x: number;
  baseline: number;
  size?: 12 | 14 | 16;
  weight?: 400 | 500;
  color?: string;
  /** `x` is the right edge. */
  alignRight?: boolean;
  children: ReactNode;
}) {
  const drop = Math.round((20 - size * 1.172) / 2 + size * 0.928);
  return (
    <span
      className="absolute whitespace-nowrap"
      style={{
        left: alignRight ? undefined : x,
        right: alignRight ? MATERIAL_SIZE.width - x : undefined,
        top: baseline - drop,
        fontSize: size,
        lineHeight: "20px",
        fontWeight: weight,
        color,
      }}
    >
      {children}
    </span>
  );
}

function StatusBar() {
  return (
    <div
      className="absolute inset-x-0 top-0 flex items-center justify-end gap-0.5 pr-2"
      style={{ height: 24, background: PRIMARY_DARK }}
    >
      <Icon d={WIFI} size={16} color="#fff" />
      <Icon d={SIGNAL} size={16} color="#fff" />
      <Icon d={BATTERY} size={16} color="#fff" />
      <span className="ml-1.5 text-white" style={{ fontSize: 14, fontWeight: 500, lineHeight: "24px" }}>
        10:14
      </span>
    </div>
  );
}

function AppBar() {
  return (
    <div className="absolute inset-x-0 z-10" style={{ top: 24, height: 56, background: PRIMARY, boxShadow: Z1 }}>
      <div className="absolute" style={{ left: 16, top: 16 }}>
        <Icon d={ARROW_BACK} color="#fff" />
      </div>
      <span className="absolute text-white" style={{ left: 72, top: 14, fontSize: 20, fontWeight: 500, lineHeight: "28px" }}>
        Checkout
      </span>
    </div>
  );
}

/** Raised button: 36dp, 2dp corners, lifting from 2dp to 8dp while pressed. */
function RaisedButton({ children }: { children: string }) {
  const ink = useInk();
  const [pressed, setPressed] = useState(false);
  const up = () => {
    setPressed(false);
    ink.release();
  };
  return (
    <button
      type="button"
      className="absolute touch-none overflow-hidden outline-none"
      style={{
        right: 16,
        top: 336,
        height: 36,
        padding: "0 16px",
        borderRadius: 2,
        background: PRIMARY,
        color: "#fff",
        fontSize: 14,
        fontWeight: 500,
        textTransform: "uppercase",
        boxShadow: pressed ? Z2 : Z1,
        transition: "box-shadow 150ms cubic-bezier(0.4, 0, 0.2, 1)",
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setPressed(true);
        ink.press(e);
      }}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <Ink ink={ink} color={INK_ON_DARK} />
      <span className="relative">{children}</span>
    </button>
  );
}

/* ─── The menu ────────────────────────────────────────────────────────────── */

type Tracking = ReturnType<typeof useMenuTracking<HTMLDivElement>>;

function MenuRow({
  index,
  label,
  selected,
  focused,
  itemProps,
}: {
  index: number;
  label: string;
  selected: boolean;
  focused: boolean;
  itemProps: Tracking["itemProps"];
}) {
  const ink = useInk();
  return (
    <div
      {...itemProps(index)}
      aria-selected={selected}
      className="relative overflow-hidden"
      style={{ height: ROW, background: focused ? DIVIDER : undefined }}
      onPointerDown={(e) => {
        if (e.button === 0) ink.press(e);
      }}
      onPointerUp={ink.release}
      onPointerLeave={ink.release}
    >
      <Ink ink={ink} color={INK} />
      <span className="absolute" style={{ left: 16, top: 13, fontSize: 16, lineHeight: "20px", color: TEXT }}>
        {label}
      </span>
    </div>
  );
}

function Menu({
  top,
  value,
  focusRow,
  onPointerMove,
  menuProps,
  itemProps,
}: {
  top: number;
  value: number;
  /** Row drawn in the focused state: keyboard only, touch UIs had no hover. */
  focusRow: number | null;
  onPointerMove: () => void;
  menuProps: Tracking["menuProps"];
  itemProps: Tracking["itemProps"];
}) {
  const isPresent = useIsPresent();
  const reduce = useReducedMotion();
  // grow_fade_in / shrink_fade_out, pivoting on the top center.
  const hidden = reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 };
  return (
    <motion.div
      {...(isPresent ? menuProps(ID) : {})}
      id={MENU_ID}
      onMouseDown={(e) => e.preventDefault()}
      onPointerMove={onPointerMove}
      className="absolute z-20 touch-none bg-white"
      style={{
        left: MENU.left,
        top,
        width: MENU.width,
        height: MENU_H,
        padding: `${MENU.padding}px 0`,
        borderRadius: 2,
        boxShadow: Z2,
        transformOrigin: "50% 0%",
        pointerEvents: isPresent ? undefined : "none",
      }}
      transformTemplate={(_, generated) => generated}
      initial={hidden}
      animate={{
        opacity: 1,
        scale: 1,
        transition: {
          scale: { duration: 0.22, ease: DECELERATE_QUINT },
          opacity: { duration: 0.15, ease: DECELERATE_CUBIC },
        },
      }}
      exit={{
        ...hidden,
        transition: {
          scale: { duration: 0.22, ease: ACCELERATE_QUINT },
          opacity: { duration: 0.15, ease: ACCELERATE_CUBIC },
        },
      }}
    >
      {SPEEDS.map((speed, i) => (
        <MenuRow
          key={speed.label}
          index={i}
          label={speed.label}
          selected={i === value}
          focused={focusRow === i}
          itemProps={itemProps}
        />
      ))}
    </motion.div>
  );
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

export function MaterialScene() {
  const [value, setValue] = useState(0);
  const [pressed, setPressed] = useState(false);
  const [keyFocus, setKeyFocus] = useState(false);
  const [keyNav, setKeyNav] = useState(false);
  const field = useInk();
  // Set by our own pointerdown: a tap that only dismissed the menu (the tracker
  // swallows it) must not reopen it on the click that follows.
  const pressedHere = useRef(false);

  const { rootRef, state, triggerProps, menuProps, itemProps, openMenu, close } = useMenuTracking<HTMLDivElement>({
    sticky: true,
    keyboard: true,
    itemCount: () => SPEEDS.length,
    initialHighlight: () => value,
    onChoose: (_, index) => setValue(index),
  });

  const open = state.menu === ID;
  const active = open || pressed || keyFocus;
  const speed = SPEEDS[value];
  // The chosen row lands on the field's row; near the top the sheet slides
  // down so every item stays on screen.
  const menuTop = Math.max(FIELD.top - MENU.padding - value * ROW, MIN_TOP);
  const trigger = triggerProps(ID);

  const release = () => {
    setPressed(false);
    field.release();
  };

  return (
    <div
      ref={rootRef}
      className="font-material relative overflow-hidden select-none"
      style={{
        width: MATERIAL_SIZE.width,
        height: MATERIAL_SIZE.height,
        background: "#fafafa",
        borderRadius: 10,
        boxShadow: "0 0 0 1px rgba(0, 0, 0, 0.06)",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      <StatusBar />
      <AppBar />

      {/* The order: a two-line list item on the 72dp keyline. */}
      <div
        className="absolute grid place-items-center rounded-full"
        style={{ left: 16, top: 96, width: 40, height: 40, background: "#c5cae9" }}
      >
        <Icon d={PHONE_ANDROID} color={PRIMARY} />
      </div>
      <Line x={72} baseline={112}>
        Nexus 6
      </Line>
      <Line x={72} baseline={132} size={14} color={SECONDARY}>
        32 GB · Midnight Blue
      </Line>
      <Line x={344} baseline={112} alignRight>
        {money(PRICE)}
      </Line>
      <div className="absolute right-0" style={{ left: 72, top: 152, height: 1, background: DIVIDER }} />

      {/* Delivery: an underlined spinner. */}
      <div className="absolute" style={{ left: 16, top: 194 }}>
        <Icon d={LOCAL_SHIPPING} color={SECONDARY} />
      </div>
      <Line x={72} baseline={176} size={12} color={active ? ACCENT : SECONDARY}>
        Delivery
      </Line>
      <div
        {...trigger}
        role="combobox"
        tabIndex={0}
        aria-label="Delivery"
        aria-expanded={open}
        aria-controls={MENU_ID}
        className="absolute touch-none overflow-hidden outline-none"
        style={{ left: FIELD.left - 4, top: FIELD.top, width: FIELD.right - FIELD.left + 8, height: ROW, cursor: "pointer" }}
        // Android opens the popup on the click, not the press: ink first, then paper.
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pressedHere.current = true;
          setPressed(true);
          field.press(e);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onClick={() => {
          if (!pressedHere.current) return;
          pressedHere.current = false;
          if (open) {
            close();
            return;
          }
          setKeyNav(false);
          openMenu(ID, value);
        }}
        onFocus={(e) => setKeyFocus(e.currentTarget.matches(":focus-visible"))}
        onBlur={() => setKeyFocus(false)}
        onKeyDown={(e) => {
          if (!open && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            e.stopPropagation(); // the tracker would otherwise take this key as a choice
            setKeyNav(true);
            openMenu(ID, value);
          } else if (open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            setKeyNav(true);
          }
        }}
      >
        <Ink ink={field} color={INK} />
        <span className="absolute" style={{ left: 4, top: 13, fontSize: 16, lineHeight: "20px", color: TEXT }}>
          {speed.label}
        </span>
        {/* spinner_mtrl_am_alpha: a 9×5dp ▼ (half-covered end pixels) in the 16dp end region. */}
        <svg
          aria-hidden
          width={10}
          height={5}
          viewBox="0 0 10 5"
          className="absolute"
          style={{ left: FIELD.right - FIELD.left + 4 - 15, top: 20 }}
        >
          <path d="M0.5 0h9L5 5z" fill={active ? ACCENT : SECONDARY} />
        </svg>
        {/* textfield_default_mtrl_alpha, or the 2dp accent textfield_activated. */}
        <div
          className="absolute"
          style={{ left: 4, right: 4, top: active ? 35 : 36, height: active ? 2 : 1, background: active ? ACCENT : SECONDARY }}
        />
      </div>
      <Line x={72} baseline={240} size={12} color={SECONDARY}>
        {speed.arrives}
      </Line>

      {/* Summary */}
      <Line x={72} baseline={280} size={14} color={SECONDARY}>
        Shipping
      </Line>
      <Line x={344} baseline={280} size={14} alignRight>
        {speed.cost ? money(speed.cost) : "Free"}
      </Line>
      <Line x={72} baseline={304} size={14} weight={500}>
        Total
      </Line>
      <Line x={344} baseline={304} size={14} weight={500} alignRight>
        {money(PRICE + speed.cost)}
      </Line>

      <RaisedButton>Place order</RaisedButton>

      <AnimatePresence>
        {open && (
          <Menu
            key="menu"
            top={menuTop}
            value={value}
            focusRow={keyNav ? state.highlight : null}
            onPointerMove={() => {
              if (keyNav) setKeyNav(false);
            }}
            menuProps={menuProps}
            itemProps={itemProps}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
