import { useRef, useState } from "react";
import { motion, useTransform, type MotionValue } from "motion/react";
import useMeasure from "react-use-measure";
import { cn } from "@/lib/utils";

/** Ticks per era: one labeled major tick, then three minor ones. */
const SUB = 4;
const TICK_MAX = 80;
const TICK_MIN = 12;
/** Width of the swell, in eras (fit to the reference: ~12 ticks). */
const SIGMA = 3;
/** Below this spacing between years, only the neighborhood keeps labels. */
const LABEL_MIN_SPACING = 44;

function swell(distance: number) {
  return Math.exp(-(distance * distance) / (2 * SIGMA * SIGMA));
}

function Tick({
  index,
  center,
  count,
  major,
  active,
}: {
  index: number;
  center: MotionValue<number>;
  count: number;
  major: boolean;
  active: boolean;
}) {
  const position = index / SUB;
  const transform = useTransform(center, (c) => {
    const h = TICK_MIN + (TICK_MAX - TICK_MIN) * swell(position - c);
    return `scaleY(${h / TICK_MAX})`;
  });
  // Ticks darken slightly as the swell passes over them.
  const opacity = useTransform(center, (c) => (major ? 0.5 : 0.36) + 0.4 * swell(position - c));

  return (
    <motion.span
      aria-hidden
      className={cn(
        "absolute bottom-0 -ml-px w-0.5 origin-bottom rounded-[1px] transition-[background-color] duration-150 ease-out",
        active ? "bg-neutral-900" : "bg-neutral-400",
      )}
      style={{
        left: `${(index / (count - 1)) * 100}%`,
        height: TICK_MAX,
        transform,
        opacity: active ? 1 : opacity,
      }}
    />
  );
}

export interface TimelineEra {
  id: string;
  year: number;
  label: string;
}

export function Timeline({
  eras,
  center,
  active,
  onScrub,
  onScrubEnd,
  onStep,
}: {
  eras: TimelineEra[];
  center: MotionValue<number>;
  active: number;
  /** Continuous position in eras while dragging (0 … eras.length − 1). */
  onScrub: (position: number) => void;
  onScrubEnd: () => void;
  onStep: (to: number) => void;
}) {
  const [measureRef, bounds] = useMeasure();
  const trackRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const last = eras.length - 1;
  const tickCount = last * SUB + 1;
  const spacing = bounds.width > 0 ? bounds.width / last : Infinity;
  const crowded = spacing < LABEL_MIN_SPACING;

  const positionAt = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.min(Math.max(((clientX - rect.left) / rect.width) * last, 0), last);
  };

  const current = eras[active];

  return (
    <div
      ref={(node) => {
        trackRef.current = node;
        measureRef(node);
      }}
      role="slider"
      tabIndex={0}
      aria-label="Year"
      aria-valuemin={eras[0].year}
      aria-valuemax={eras[last].year}
      aria-valuenow={current.year}
      aria-valuetext={`${current.year}, ${current.label}`}
      className={cn(
        "group/timeline relative w-full touch-none outline-none select-none",
        dragging ? "cursor-grabbing" : "cursor-pointer",
      )}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        onScrub(positionAt(e.clientX));
      }}
      onPointerMove={(e) => {
        const position = positionAt(e.clientX);
        if (dragging) onScrub(position);
        else if (e.pointerType === "mouse") setHovered(Math.round(position));
      }}
      onPointerUp={() => {
        setDragging(false);
        onScrubEnd();
      }}
      onPointerCancel={() => {
        setDragging(false);
        onScrubEnd();
      }}
      onPointerLeave={() => setHovered(null)}
      onKeyDown={(e) => {
        const to =
          e.key === "ArrowRight" || e.key === "ArrowUp"
            ? active + 1
            : e.key === "ArrowLeft" || e.key === "ArrowDown"
              ? active - 1
              : e.key === "Home"
                ? 0
                : e.key === "End"
                  ? last
                  : null;
        if (to === null) return;
        e.preventDefault();
        onStep(Math.min(Math.max(to, 0), last));
      }}
    >
      {/* Tick field. Extra top padding widens the grab area above short ticks. */}
      <div className="relative pt-4" style={{ height: TICK_MAX + 16 }}>
        <div className="absolute inset-x-0 bottom-0" style={{ height: TICK_MAX }}>
          {Array.from({ length: tickCount }, (_, i) => (
            <Tick
              key={i}
              index={i}
              center={center}
              count={tickCount}
              major={i % SUB === 0}
              active={i === active * SUB}
            />
          ))}
        </div>
      </div>

      {/* Years */}
      <div className="relative mt-5 h-4">
        {eras.map((era, i) => {
          const isActive = i === active;
          const near = Math.abs(i - active) <= 1;
          return (
            <span
              key={era.id}
              className={cn(
                "absolute top-0 -translate-x-1/2 text-[12px] leading-4 whitespace-nowrap tabular-nums transition-[opacity,color,font-weight] duration-200 ease-out",
                isActive
                  ? "font-semibold text-neutral-900"
                  : hovered === i
                    ? "text-neutral-600"
                    : "text-neutral-400",
                crowded && !isActive && !(near && spacing > 28) && "opacity-0",
              )}
              style={{ left: `${(i / last) * 100}%` }}
            >
              {era.year}
            </span>
          );
        })}
      </div>

      {/* Focus ring for keyboard users, drawn around the whole instrument. */}
      <span className="pointer-events-none absolute -inset-x-3 -inset-y-2 rounded-xl ring-2 ring-neutral-900/15 opacity-0 transition-opacity duration-150 group-focus-visible/timeline:opacity-100" />
    </div>
  );
}
