import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from "motion/react";
import { SoundToggle } from "@/components/sound-layer";
import { ERAS } from "./eras";
import { Caption, Stage } from "./stage";
import { Timeline } from "./timeline";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
/**
 * Exits get a symmetric curve rather than the project's standard ease-out.
 * That curve is front-loaded by design, which is what lands an arrival — but
 * pointed at nothing it spends an exit's whole budget in the first few frames,
 * so the pill was at zero opacity almost immediately and the fade read as a
 * cut. Half the travel at half the time keeps the departure on screen for the
 * time it was given.
 */
const EASE_EXIT = [0.4, 0, 0.6, 1] as const;
const LAST = ERAS.length - 1;
/** Wheel pixels per era. A mouse notch (~100px) is one step after the snap. */
const PX_PER_ERA = 110;
/** How far past either end the wheel may pull before resisting. */
const OVERSCROLL = 0.35;
const SNAP_IDLE_MS = 140;
const HINT_MS = 2600;

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

function indexFromHash() {
  const id = window.location.hash.slice(1);
  const i = ERAS.findIndex((era) => era.id === id);
  return i === -1 ? 0 : i;
}

const subscribeNothing = () => () => {};

/**
 * The hint pill. It stays a single element and, once up, stays put: a repeat
 * trigger neither stacks a copy nor replays anything, it only buys more time.
 * Re-animating on every click of a spam-clicked menu is the flicker this
 * avoids.
 */
function HintPill({ text }: { text: string }) {
  return (
    <p className="rounded-full bg-neutral-900 px-4 py-2 text-center text-[14px] leading-5 text-balance text-white shadow-[0_6px_16px_-6px_rgb(0_0_0/0.35)]">
      {text}
    </p>
  );
}

export function LifeOfADropdown() {
  // Era content only renders on the client, so the initial era can come
  // straight from the URL hash without a hydration mismatch.
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const [initialIndex] = useState(() => (typeof window === "undefined" ? 0 : indexFromHash()));
  const [index, setIndex] = useState(initialIndex);
  const [direction, setDirection] = useState(1);
  const [hint, setHint] = useState<{ text: string; plain: boolean } | null>(null);
  const reduce = useReducedMotion();

  const indexRef = useRef(initialIndex);
  const snapTimer = useRef<number | undefined>(undefined);
  const hintTimer = useRef<number | undefined>(undefined);

  /** Where the timeline is headed (raw input). */
  const target = useMotionValue(initialIndex);
  /** What the tick swell draws: the target, sprung. */
  const center = useSpring(target, { stiffness: 240, damping: 32, mass: 0.9 });

  useMotionValueEvent(target, "change", (v) => {
    const next = clamp(Math.round(v), 0, LAST);
    if (next === indexRef.current) return;
    setDirection(next > indexRef.current ? 1 : -1);
    indexRef.current = next;
    setIndex(next);
  });

  useEffect(() => {
    const era = ERAS[index];
    window.history.replaceState(null, "", `#${era.id}`);
  }, [index]);

  const snap = useCallback(() => {
    target.set(clamp(Math.round(target.get()), 0, LAST));
  }, [target]);

  const step = useCallback(
    (to: number) => {
      window.clearTimeout(snapTimer.current);
      target.set(clamp(to, 0, LAST));
    },
    [target],
  );

  // Repeat triggers (spam-clicking a 1984 menu) keep the one pill on screen
  // and restart its timer instead of stacking copies.
  const showHint = useCallback((text: string, plain = false) => {
    window.clearTimeout(hintTimer.current);
    setHint({ text, plain });
    hintTimer.current = window.setTimeout(() => setHint(null), HINT_MS);
  }, []);

  // Wheel / trackpad anywhere on the page travels through time. Rows inside
  // an open menu keep their own scrolling.
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // pinch-zoom
      const t = e.target as Element | null;
      if (t?.closest("[data-menu], [data-slot='select-content'], [data-wheel-passthrough]")) return;
      e.preventDefault();
      let d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= window.innerHeight;
      d = clamp(d, -80, 80);
      const current = target.get();
      // Rubber band: past either end the wheel only drags a third as far.
      const resist = current < 0 || current > LAST ? 0.3 : 1;
      target.set(clamp(current + (d / PX_PER_ERA) * resist, -OVERSCROLL, LAST + OVERSCROLL));
      window.clearTimeout(snapTimer.current);
      snapTimer.current = window.setTimeout(snap, SNAP_IDLE_MS);
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [snap, target]);

  // ← → anywhere (unless a scene control already used the key).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
      if (el?.closest("[role='slider']")) return; // the timeline handles its own keys
      if (e.key === "ArrowRight") step(indexRef.current + 1);
      else if (e.key === "ArrowLeft") step(indexRef.current - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  useEffect(
    () => () => {
      window.clearTimeout(snapTimer.current);
      window.clearTimeout(hintTimer.current);
    },
    [],
  );

  const era = ERAS[index];

  const intro = (delay: number) =>
    reduce
      ? {
          initial: { opacity: 0 },
          animate: { opacity: 1, transition: { duration: 0.3, delay } },
        }
      : {
          initial: { opacity: 0, y: 8, filter: "blur(6px)" },
          animate: {
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
            transition: { duration: 0.7, ease: EASE_OUT, delay },
          },
        };

  return (
    // On large screens the page stops at 1920px, framed by one hairline down
    // each side for the full height; the white carries on beyond them.
    <div className="h-dvh bg-white">
      <main className="relative mx-auto flex h-dvh max-w-[1920px] flex-col overflow-hidden bg-white text-neutral-900 antialiased select-none min-[1920px]:border-x min-[1920px]:border-neutral-200">
        <header className="flex items-start justify-between gap-6 px-6 pt-4 md:px-8 md:pt-5">
          <div>
            <h1 className="text-[16px] leading-6 font-semibold tracking-[-0.015em]">Life of a Dropdown</h1>
          </div>
          <div className="flex items-center gap-4">
            <p className="hidden items-center gap-1.5 text-[12px] leading-5 text-neutral-400 sm:flex">
              Scroll, drag or press
              <kbd className="rounded-[5px] bg-neutral-100 px-1.5 font-sans text-[11px] leading-[18px] text-neutral-500 shadow-[inset_0_-1px_0_rgb(0_0_0/0.08)]">
                ←
              </kbd>
              <kbd className="rounded-[5px] bg-neutral-100 px-1.5 font-sans text-[11px] leading-[18px] text-neutral-500 shadow-[inset_0_-1px_0_rgb(0_0_0/0.08)]">
                →
              </kbd>
            </p>
            <SoundToggle className="-m-1.5 grid size-8 cursor-pointer place-items-center rounded-md text-neutral-400 transition-transform duration-100 ease-out outline-none hover:bg-neutral-900/5 hover:text-neutral-600 focus-visible:ring-2 focus-visible:ring-neutral-900/15 active:scale-[0.96] motion-reduce:transition-none" />
          </div>
        </header>

        {mounted ? (
          <>
            <motion.div className="relative z-10 flex min-h-0 flex-1 flex-col px-4" {...intro(0.05)}>
              <Stage era={era} direction={direction} onHint={showHint} />
            </motion.div>

            <motion.div className="shrink-0 pt-4" {...intro(0.15)}>
              <Caption era={era} direction={direction} />
            </motion.div>

            <motion.footer className="shrink-0 pt-3 pb-5 md:pb-7" {...intro(0.25)}>
              <div className="mx-auto w-full max-w-[760px] px-6">
                <Timeline
                  eras={ERAS.map((e) => ({
                    id: e.id,
                    year: e.year,
                    label: `${e.platform} ${e.title}`,
                  }))}
                  center={center}
                  active={index}
                  onScrub={(position) => {
                    window.clearTimeout(snapTimer.current);
                    target.set(position);
                  }}
                  onScrubEnd={snap}
                  onStep={step}
                />
              </div>
              {/* Phones put the credit on its own row, with the two edge links below. */}
              <div className="mt-5 grid w-full grid-cols-2 items-center gap-x-3 gap-y-1 px-6 text-[13px] whitespace-nowrap sm:grid-cols-[1fr_auto_1fr] md:px-8 leading-5 text-neutral-400">
                <span>
                  &copy; 2026{" "}
                  <a href="https://kobra.systems" target="_blank" rel="noreferrer" className="hover:text-neutral-600">
                    Kobra Systems
                  </a>
                </span>
                <p className="col-span-2 row-start-1 text-center sm:col-span-1 sm:col-start-2">
                  Built by{" "}
                  <a
                    href="https://x.com/haaarshsingh"
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-neutral-300 underline-offset-2 hover:text-neutral-600 hover:decoration-neutral-500"
                  >
                    Harsh Singh
                  </a>{" "}
                  ✌️
                </p>
                <a href="/fonts/pixel-fonts-credits.txt" className="justify-self-end hover:text-neutral-600">
                  Font credits
                </a>
              </div>
            </motion.footer>
          </>
        ) : (
          <div className="flex-1" />
        )}
        <div className="pointer-events-none fixed inset-x-0 bottom-10 z-10 flex px-4 justify-center">
          <AnimatePresence>
            {hint && (
              <motion.div
                key="hint"
                role="status"
                initial={
                  reduce
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        y: 6,
                        filter: "blur(4px)",
                        scale: 0.97,
                      }
                }
                animate={{
                  opacity: 1,
                  y: 0,
                  filter: "blur(0px)",
                  scale: 1,
                }}
                exit={
                  reduce
                    ? { opacity: 0, transition: { duration: 0.15 } }
                    : {
                        opacity: 0,
                        y: 6,
                        scale: 0.98,
                        filter: "blur(4px)",
                        transition: { duration: 0.24, ease: EASE_EXIT },
                      }
                }
                transition={{ duration: 0.35, ease: EASE_OUT }}
              >
                <HintPill text={hint.plain ? hint.text : `This is ${era.year}. ${hint.text}`} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
