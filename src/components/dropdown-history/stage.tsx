import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import useMeasure from "react-use-measure";
import { SlidingNumber } from "@/components/motion-primitives/sliding-number";
import type { Era } from "./eras";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/**
 * Pick the scene's zoom. Pixel-era scenes list integer-friendly steps first
 * (2 → 1.5 → 1) so a Chicago pixel stays a whole number of device pixels;
 * if nothing fits we fall back to a plain fit.
 */
function pickZoom(era: Era, width: number, height: number) {
  if (!width || !height) return era.zooms[0];
  // A few pixels of overflow spill harmlessly into the padding around the
  // stage; a 0.98× rescale would soften every bitmap edge instead.
  const fits = (z: number) => era.size.width * z <= width * 1.04 && era.size.height * z <= height * 1.04;
  for (const z of era.zooms) if (fits(z)) return z;
  return Math.min(width / era.size.width, height / era.size.height);
}

function SceneFrame({ era, zoom, onHint }: { era: Era; zoom: number; onHint: (hint: string, plain?: boolean) => void }) {
  const isPresent = useIsPresent();
  const { Scene } = era;
  return (
    <div
      className="relative"
      style={{
        zoom,
        width: era.size.width,
        height: era.size.height,
        pointerEvents: isPresent ? undefined : "none",
      }}
    >
      <Scene onHint={onHint} />
    </div>
  );
}

export function Stage({
  era,
  direction,
  onHint,
}: {
  era: Era;
  direction: number;
  onHint: (hint: string, plain?: boolean) => void;
}) {
  const [ref, bounds] = useMeasure();
  const reduce = useReducedMotion();
  const zoom = pickZoom(era, bounds.width, bounds.height);

  const variants = {
    enter: (dir: number) =>
      reduce
        ? { opacity: 0 }
        : { opacity: 0, x: dir * 28, scale: 0.985, filter: "blur(8px)" },
    center: {
      opacity: 1,
      x: 0,
      scale: 1,
      filter: "blur(0px)",
      transition: { duration: reduce ? 0.2 : 0.55, ease: EASE_OUT },
    },
    exit: (dir: number) =>
      reduce
        ? { opacity: 0, transition: { duration: 0.15 } }
        : {
            opacity: 0,
            x: dir * -28,
            scale: 0.985,
            filter: "blur(8px)",
            transition: { duration: 0.3, ease: EASE_OUT },
          },
  };

  return (
    // One cell, pinned to the stage's own size. The outgoing and incoming
    // scenes share it during the cross-fade; if the cell grew to fit the taller
    // of the two, the incoming scene would start off-center and snap into place
    // the moment the old one unmounted. Pinned, a scene that runs a little over
    // spills evenly past both edges instead.
    <div ref={ref} className="relative grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center">
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={era.id}
          custom={direction}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          className="col-start-1 row-start-1"
        >
          <SceneFrame era={era} zoom={zoom} onHint={onHint} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function Caption({ era, direction }: { era: Era; direction: number }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-col items-center px-6 text-center">
      <div className="flex h-5 items-center text-[15px] leading-5 font-semibold tracking-[-0.01em] text-neutral-900 tabular-nums">
        <SlidingNumber value={era.year} />
      </div>
      <div className="mt-1.5 grid w-full max-w-[34rem] justify-items-center">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={era.id}
            custom={direction}
            className="col-start-1 row-start-1 flex flex-col items-center"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4, filter: "blur(4px)" }}
            animate={{
              opacity: 1,
              y: 0,
              filter: "blur(0px)",
              transition: { duration: 0.45, ease: EASE_OUT, delay: 0.04 },
            }}
            exit={
              reduce
                ? { opacity: 0, transition: { duration: 0.12 } }
                : { opacity: 0, y: -3, filter: "blur(4px)", transition: { duration: 0.2, ease: EASE_OUT } }
            }
          >
            <p className="text-[14px] leading-5 text-balance">
              <span className="text-neutral-900">{era.platform}</span>{" "}
              <span className="text-neutral-400">{era.title}</span>
            </p>
            <p className="mt-2 min-h-10 max-w-[28rem] text-[13px] leading-5 text-balance text-neutral-500">
              {era.context}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
