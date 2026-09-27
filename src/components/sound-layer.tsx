import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import {
  getMuted,
  getMutedServer,
  isCue,
  pick,
  pickedRecently,
  play,
  setMuted,
  subscribeMuted,
  tick,
} from "@/lib/sound";

/**
 * The whole sound layer: one delegated listener for presses and one observer
 * for state the page reports through ARIA. No scene calls `play()` for a press
 * or a menu opening; each already says what it is through the attributes the
 * menu engine, Base UI and the timeline put on it.
 *
 * Menu rows are the exception: a choice lands on pointer release, while the
 * pointer is captured by the trigger, so only the menu engine knows which row
 * was chosen. It plays `pick` itself, from the one place every period menu
 * goes through.
 */

/** Controls whose sound comes from the observer (or the menu engine) instead. */
const OBSERVED = [
  "[data-menu-trigger]",
  "[data-menu-item]",
  "[aria-haspopup]",
  "[role='combobox']",
  "[role='option']",
  "[role='slider']",
  "[role='checkbox']",
  "[role='radio']",
  "[role='switch']",
  "input[type='checkbox']",
  "input[type='radio']",
].join(",");

const PRESSABLE = "[data-sound], button, a[href], [role='button'], [role='tab']";

const TEXT_ENTRY =
  "input:not([type='checkbox']):not([type='radio']):not([type='button']), textarea, [contenteditable='true']";

function resolve(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  // A label is part of the control it names.
  const label = target.closest("label");
  const el = label?.control ?? target;
  if (el.closest(TEXT_ENTRY)) return null;
  const hit = el.closest(`${OBSERVED}, ${PRESSABLE}`);
  if (!hit || hit.matches(OBSERVED)) return null;
  return hit;
}

function pressFor(el: Element) {
  const named = el.getAttribute("data-sound") ?? undefined;
  if (isCue(named)) return play(named);
  const disabled =
    el.matches(":disabled") || el.getAttribute("aria-disabled") === "true" || el.hasAttribute("data-disabled");
  if (disabled) return play("blocked");
  const pressed = el.getAttribute("aria-pressed");
  if (pressed !== null) return play(pressed === "true" ? "off" : "on");
  play("press");
}

/** Pitch a value by where it sits in its range: about an octave end to end. */
function rangeDetune(el: Element) {
  const min = Number(el.getAttribute("aria-valuemin"));
  const max = Number(el.getAttribute("aria-valuemax"));
  const now = Number(el.getAttribute("aria-valuenow"));
  if (!Number.isFinite(min + max + now) || max <= min) return 0;
  return ((now - min) / (max - min)) * 1100 - 300;
}

const rowIndex = (el: Element) => Array.prototype.indexOf.call(el.parentElement?.children ?? [], el);

function SoundListener() {
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const el = resolve(e.target);
      if (el) pressFor(el);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
      const el = resolve(e.target);
      if (el) pressFor(el);
    };

    const observer = new MutationObserver((records) => {
      let opened = 0;
      let closed = 0;
      const seen = new Set<Element>();
      for (const r of records) {
        const el = r.target as Element;
        const name = r.attributeName!;
        const value = el.getAttribute(name);
        if (value === r.oldValue) continue;

        if (name === "aria-expanded") {
          if (!el.matches("[data-menu-trigger], [aria-haspopup], [role='combobox']")) continue;
          if (value === "true") opened++;
          else closed++;
        } else if (name === "aria-valuetext" || name === "aria-valuenow") {
          // The timeline. Years repeat (two 2001s), so the text is what moves;
          // either attribute changing is one step, counted once per element.
          if (!el.matches("[role='slider']") || seen.has(el)) continue;
          seen.add(el);
          tick("step", { detune: rangeDetune(el) });
        } else if (name === "aria-selected") {
          // Menu-engine rows report the current value too, but the engine
          // already played their pick.
          if (value !== "true" || !el.matches("[role='option']") || el.matches("[data-menu-item]")) continue;
          // Base UI's rows report the chosen value; the iPhone wheel reports
          // every row that passes under its lens.
          if (el.matches("[data-slot='select-item']")) {
            pick(rowIndex(el));
          } else {
            tick("detent", { detune: Math.min(rowIndex(el), 12) * 20 });
          }
        } else if (name === "aria-checked") {
          // A radio group flips two buttons at once; only the one arriving speaks.
          if (el.matches("[role='radio'], [role='menuitemradio']")) {
            if (value === "true") play("on");
            continue;
          }
          if (!el.matches("[role='checkbox'], [role='switch'], [role='menuitemcheckbox']")) continue;
          play(value === "true" ? "on" : "off");
        }
      }
      // Sliding along a menu bar closes one menu and opens the next in the
      // same render: that's a swap, heard as a lighter open.
      if (opened && closed) play("open", { velocity: 0.55 });
      else if (opened) play("open");
      else if (closed && !pickedRecently()) play("close");
    });

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ["aria-expanded", "aria-valuetext", "aria-valuenow", "aria-selected", "aria-checked"],
    });
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      observer.disconnect();
    };
  }, []);

  return null;
}

export function useSoundMuted() {
  return useSyncExternalStore(subscribeMuted, getMuted, getMutedServer);
}

/**
 * Lucide's `volume-2`, split so a slash can sweep across it (the morph and its
 * CSS come from kobra.systems; see `.sound-slash` in index.css).
 */
const SPEAKER =
  "M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z";
const WAVE_INNER = "M16 9a5 5 0 0 1 0 6";
const WAVE_OUTER = "M19.364 18.364a9 9 0 0 0 0-12.728";
const SLASH = "M2 2 22 22";

/**
 * The one control for sound. Muting plays `off` on the way out: the press
 * lands while sound is still on. Unmuting can't sound at the press, so the
 * effect plays `on` once sound is back — but not on first render, so arriving
 * on the page stays quiet.
 */
export function SoundToggle({ className }: { className?: string }) {
  const muted = useSoundMuted();
  const first = useRef(true);
  const maskId = useId();

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!muted) play("on");
  }, [muted]);

  return (
    <button
      type="button"
      aria-pressed={!muted}
      aria-label={muted ? "Turn sound on" : "Turn sound off"}
      data-sound={muted ? undefined : "off"}
      onClick={() => setMuted(!muted)}
      className={className}
    >
      <svg
        data-muted={muted}
        viewBox="0 0 24 24"
        width={17}
        height={17}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {/* The mask keeps a gap open around the slash so it cuts the icon
            instead of crossing over it. It draws the same path on the same
            class, so the gap opens exactly under the advancing tip. */}
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          <path className="sound-slash" d={SLASH} pathLength={1} stroke="black" strokeWidth={4} />
        </mask>
        <g mask={`url(#${maskId})`}>
          <path className="sound-speaker" d={SPEAKER} />
          <path className="sound-wave sound-wave-inner" d={WAVE_INNER} />
          <path className="sound-wave sound-wave-outer" d={WAVE_OUTER} />
        </g>
        <path className="sound-slash" d={SLASH} pathLength={1} />
      </svg>
    </button>
  );
}

export function SoundLayer({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SoundListener />
      {children}
    </>
  );
}
