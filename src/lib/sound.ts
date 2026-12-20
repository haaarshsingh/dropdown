import { defineSound, setMasterVolume, type PlayOptions, type SoundDefinition } from "@web-kits/audio";

/**
 * The page's one instrument: a mouse. Every cue is the same two parts a real
 * button makes, a switch and a shell:
 *
 * - the switch: a few milliseconds of pink noise, cut above ~2.5kHz so it
 *   reads as a soft tick rather than a snap, and below 500Hz so it stays a
 *   tick and not a rumble;
 * - the shell: a short low sine thump under it, the body of the thing you
 *   pressed. It carries the pitch, so it is what rows and eras move.
 *
 * Presses are firm and low; picks are the lighter button-up of the same mouse;
 * surfaces are just the thump, drawn out and filtered; the timeline and the
 * wheel are only the switch, barely there. Nothing sits much above 2kHz.
 */

/** The switch: a pink-noise tick, `ms` long, with nothing above `hz`. */
const tickLayer = (hz: number, ms: number, gain: number) =>
  ({
    source: { type: "noise", color: "pink" },
    filter: [
      { type: "lowpass", frequency: hz },
      { type: "highpass", frequency: 500 },
    ],
    envelope: { attack: 0.0008, decay: ms / 1000 },
    gain,
  }) satisfies SoundDefinition;

/** The shell: a low sine thump that may lean up or down. */
const bodyLayer = (from: number, to: number, ms: number, gain: number, attack = 0.001) =>
  ({
    source: { type: "sine", frequency: from === to ? from : { start: from, end: to } },
    filter: { type: "lowpass", frequency: 900 },
    envelope: { attack, decay: ms / 1000 },
    gain,
  }) satisfies SoundDefinition;

const PATCH = {
  // A button going down: a soft switch over a firm, low thump.
  press: { layers: [tickLayer(2500, 5, 0.4), bodyLayer(190, 150, 24, 0.12)] },
  // Choosing a row, heard as the button coming back up: higher and lighter
  // than a press. The caller pitches the body by row.
  pick: { layers: [tickLayer(2800, 4, 0.3), bodyLayer(260, 220, 18, 0.11)] },
  // A menu appearing: no switch, just a padded thump leaning up.
  open: { layers: [bodyLayer(150, 240, 60, 0.15, 0.004), tickLayer(1200, 22, 0.12)] },
  // The same thump settling down, a touch quieter.
  close: { layers: [bodyLayer(230, 140, 50, 0.13, 0.003), tickLayer(1100, 18, 0.1)] },
  // Checkbox, switch, the sound toggle: a latch. The body leans up for on and
  // down for off; the switch sits a little brighter on than off.
  on: { layers: [tickLayer(2600, 4, 0.34), bodyLayer(280, 360, 32, 0.12)] },
  off: { layers: [tickLayer(2200, 4, 0.32), bodyLayer(330, 250, 32, 0.11)] },
  // The timeline passing one era: a notch in a scroll wheel. Only a whisper of
  // body, enough to carry the rising pitch across the eras.
  step: { layers: [tickLayer(2200, 3, 0.22), bodyLayer(320, 320, 9, 0.045)] },
  // A row passing under a picker wheel's lens: the step with no body at all,
  // so a flick reads as one texture.
  detent: tickLayer(2000, 2.5, 0.15),
  // A press on a disabled control: a dead, muffled knock. No switch, nothing
  // moving.
  blocked: { layers: [bodyLayer(115, 115, 32, 0.2), tickLayer(800, 10, 0.1)] },
} satisfies Record<string, SoundDefinition>;

export type Cue = keyof typeof PATCH;

/** Detune wander per cue, in cents. Percussive cues wander more. */
const WANDER: Record<Cue, number> = {
  press: 40,
  pick: 30,
  open: 12,
  close: 12,
  on: 14,
  off: 14,
  step: 20,
  detent: 0,
  blocked: 30,
};

export const isCue = (name: string | undefined): name is Cue => !!name && name in PATCH;

const voices = Object.fromEntries(
  Object.entries(PATCH).map(([name, def]) => [name, defineSound(def as SoundDefinition)]),
) as Record<Cue, ReturnType<typeof defineSound>>;

/** Master level. Balanced so the quietest cue is barely there on laptop speakers. */
const VOLUME = 0.5;
let masterSet = false;

/* ─── Mute, remembered across sessions and followed across tabs ───────────── */

const KEY = "lod-sound-muted";
const listeners = new Set<() => void>();

function readMuted() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

let muted = typeof window === "undefined" ? false : readMuted();

export function subscribeMuted(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    muted = readMuted();
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export const getMuted = () => muted;
export const getMutedServer = () => false;

export function setMuted(next: boolean) {
  muted = next;
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    // Private windows can refuse storage; the toggle still works for the visit.
  }
  listeners.forEach((cb) => cb());
}

/* ─── The only path to the speakers ────────────────────────────────────────── */

/**
 * Plays a cue with its detune wander and a one-sided velocity variance (only
 * ever softer than designed). Stays silent while muted, and until the page has
 * had a real gesture: a wheel event alone can't start audio, and trying only
 * earns a console warning.
 */
export function play(cue: Cue, opts: { detune?: number; velocity?: number } = {}) {
  if (muted || typeof window === "undefined") return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  if (!masterSet) {
    setMasterVolume(VOLUME);
    masterSet = true;
  }
  const wander = (Math.random() * 2 - 1) * WANDER[cue];
  const options: PlayOptions = {
    detune: (opts.detune ?? 0) + wander,
    volume: (opts.velocity ?? 1) * (0.9 + Math.random() * 0.1),
  };
  voices[cue](options);
}

/**
 * Ticks that can arrive in bursts (a fast drag across the timeline, a flicked
 * wheel) are spaced by their own decay so none overlap, and dropped once the
 * queue falls more than ~60ms behind. A sweep faster than that saturates into
 * one texture instead of machine-gunning, the way a real detent does.
 */
const SPACING_MS = 16;
const MAX_LAG_MS = 60;
let nextSlot = 0;

export function tick(cue: "step" | "detent", opts: { detune?: number; velocity?: number } = {}) {
  const now = performance.now();
  const at = Math.max(now, nextSlot);
  if (at - now > MAX_LAG_MS) return;
  nextSlot = at + SPACING_MS;
  if (at === now) play(cue, opts);
  else window.setTimeout(() => play(cue, opts), at - now);
}

/* ─── Picks ────────────────────────────────────────────────────────────────── */

let lastPick = 0;

/**
 * A menu row chosen, pitched by its position (capped, so a long list doesn't
 * climb into a whistle). The third row is audibly not the first.
 */
export function pick(row: number) {
  lastPick = performance.now();
  play("pick", { detune: Math.min(Math.max(row, 0), 8) * 45 });
}

/** A pick that closes its menu shouldn't also play the close. */
export const pickedRecently = () => performance.now() - lastPick < 700;
