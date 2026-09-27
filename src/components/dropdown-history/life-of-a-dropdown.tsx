import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { IconArrowUpRight } from "@tabler/icons-react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from "motion/react";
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
    <p className="rounded-full bg-neutral-900 px-3 py-1.5 text-center text-[12px] leading-4 text-balance text-white shadow-[0_6px_16px_-6px_rgb(0_0_0/0.35)]">
      {text}
    </p>
  );
}

const SPONSORS = [
  {
    name: "Kobra",
    href: "https://kobra.systems",
    src: "/kobra-logomark-white.png",
    // The cobra is white artwork and needs the dark tile under it.
    tile: "bg-neutral-900",
    art: "p-1.5",
    source: 80,
    blurb: "90+ polished components for exceptional products, accessible by default with keyboard and screen reader support.",
  },
  {
    name: "Krafa",
    href: "https://krafa.ai",
    src: "/krafa-icon.webp",
    // Krafa's file is a finished app icon floating in transparent padding
    // (280px of a 370px canvas). Scaling by 370/280 lets its own rounded square
    // fill the tile edge to edge; a faint outline sets the light icon off the
    // card. The source is doubled for the enlarged retina render.
    tile: "outline outline-1 -outline-offset-1 outline-black/10",
    art: "scale-[1.322]",
    source: 120,
    blurb: "Save the work you love from X bookmarks, Pinterest and more. Krafa learns your taste, so agents design like you.",
  },
];

/**
 * The sponsor slot, alternating on the separator's own countdown. Hovering
 * pauses it, so a card can't swap out from under a cursor that was on its way
 * to the link.
 */
function SponsorCard() {
  const [index, setIndex] = useState(0);

  return (
    // Pinned to the header's 32px inset so the logo, copy, separator and footer
    // links all share one left edge with the page title.
    <aside className="group/sponsor absolute bottom-6 left-8 hidden w-[288px] min-[1400px]:block">
      {/* Both cards stay mounted and stacked, so the outgoing one can slide
          out while the incoming one slides in. Height is fixed for the same
          reason: absolute pages give the container nothing to size to. */}
      <div className="t-page-slide h-36" data-page={index + 1}>
        {SPONSORS.map((sponsor, i) => (
          <section key={sponsor.name} className="t-page" data-page-id={i + 1}>
            <a
              href={sponsor.href}
              target="_blank"
              rel="noreferrer"
              // The off-screen card is inert: the CSS drops its pointer events,
              // and this keeps it out of the tab order and the a11y tree too.
              aria-hidden={i !== index}
              tabIndex={i === index ? undefined : -1}
              // The hover wash bleeds 16px past the text instead of insetting it,
              // so the copy lines up with the separator and footer below.
              className="group/card -mx-4 block h-full rounded-2xl p-4 hover:bg-neutral-100"
            >
              <div className="flex items-center gap-3">
                <span className={`relative size-10 shrink-0 overflow-hidden rounded-[10px] ${sponsor.tile}`}>
                  <img
                    src={sponsor.src}
                    alt=""
                    width={sponsor.source}
                    height={sponsor.source}
                    className={`size-full ${sponsor.art}`}
                  />
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1 text-[15px] leading-5 font-medium text-neutral-900">
                    {sponsor.name}
                    <IconArrowUpRight
                      className="size-3.5 text-neutral-400 group-hover/card:text-neutral-600"
                      stroke={2}
                    />
                  </p>
                  <p className="text-[13px] leading-5 text-neutral-500">Sponsored</p>
                </div>
              </div>
              <p className="mt-3 min-h-[60px] text-[14px] leading-5 text-pretty text-neutral-600">{sponsor.blurb}</p>
            </a>
          </section>
        ))}
      </div>

      <div className="mt-5 h-px w-full overflow-hidden bg-neutral-200">
        <div
          key={index}
          onAnimationEnd={() => setIndex((n) => (n + 1) % SPONSORS.length)}
          className="h-px origin-left bg-neutral-400 [animation:sponsor-progress_9s_linear_forwards] group-hover/sponsor:[animation-play-state:paused]"
        />
      </div>

      <div className="mt-5 flex items-center justify-between text-[13px] leading-5 text-neutral-400">
        <span>&copy; 2026</span>
        <span className="flex items-center gap-4">
          <a
            href="https://github.com/haaarshsingh/dropdown-timeline"
            target="_blank"
            rel="noreferrer"
            className="hover:text-neutral-600"
          >
            GitHub
          </a>
          <a href="/fonts/pixel-fonts-credits.txt" className="hover:text-neutral-600">
            Font credits
          </a>
        </span>
      </div>
    </aside>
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
  const [hint, setHint] = useState<string | null>(null);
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
  const showHint = useCallback((text: string) => {
    window.clearTimeout(hintTimer.current);
    setHint(text);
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
      <main
        className="relative mx-auto flex h-dvh max-w-[1920px] flex-col overflow-hidden bg-white text-neutral-900 antialiased select-none min-[1920px]:border-x min-[1920px]:border-neutral-200"
      >
        <header className="flex items-start justify-between gap-6 px-6 pt-4 md:px-8 md:pt-5">
          <div>
            <h1 className="text-[16px] leading-6 font-semibold tracking-[-0.015em]">Life of a Dropdown</h1>
            <p className="text-[13px] leading-5 text-neutral-400">
              Built by{" "}
              <a
                href="https://harshsingh.me"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-neutral-300 underline-offset-2 hover:text-neutral-600 hover:decoration-neutral-500"
              >
                Harsh Singh
              </a>{" "}
              ✌️
            </p>
          </div>
          <p className="hidden items-center gap-1.5 pt-0.5 text-[12px] leading-5 text-neutral-400 sm:flex">
            Scroll, drag or press
            <kbd className="rounded-[5px] bg-neutral-100 px-1.5 font-sans text-[11px] leading-[18px] text-neutral-500 shadow-[inset_0_-1px_0_rgb(0_0_0/0.08)]">
              ←
            </kbd>
            <kbd className="rounded-[5px] bg-neutral-100 px-1.5 font-sans text-[11px] leading-[18px] text-neutral-500 shadow-[inset_0_-1px_0_rgb(0_0_0/0.08)]">
              →
            </kbd>
          </p>
        </header>

        {mounted ? (
          <>
            <motion.div className="relative flex min-h-0 flex-1 flex-col px-4" {...intro(0.05)}>
              <Stage era={era} direction={direction} onHint={showHint} />
              <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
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
                      <HintPill text={hint} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            <motion.div className="shrink-0 pt-4" {...intro(0.15)}>
              <Caption era={era} direction={direction} />
            </motion.div>

            <motion.footer className="flex shrink-0 justify-center px-6 pt-3 pb-7" {...intro(0.25)}>
              <div className="w-full max-w-[760px]">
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
            </motion.footer>
          </>
        ) : (
          <div className="flex-1" />
        )}

        <SponsorCard />

        <a
          href="/fonts/pixel-fonts-credits.txt"
          className="absolute right-6 bottom-3 text-[11px] leading-4 text-neutral-300 hover:text-neutral-500 md:right-8 min-[1400px]:hidden"
        >
          Font credits
        </a>
      </main>
    </div>
  );
}
