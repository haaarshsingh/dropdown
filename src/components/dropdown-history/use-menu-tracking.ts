import { useCallback, useEffect, useRef, useState } from "react";
import { pick } from "@/lib/sound";

/**
 * One engine for every period menu on the page. The eras differ in exactly the
 * ways this models:
 *
 * - press-drag-release (1984–1996 Mac): the menu exists only while the button
 *   is held; releasing anywhere closes it, releasing on an item chooses it.
 * - sticky (Windows, Motif, Mac OS 8+): a click leaves the menu open; hover
 *   highlights, a second click chooses. Press-drag-release still works.
 * - the choose feedback: classic Mac blinks the item (MenuFlash), Aqua blinks
 *   once then fades the menu, Windows just closes.
 *
 * Hit-testing uses elementFromPoint + data attributes instead of per-item
 * pointer events, because during a drag the pointer is "captured" by the
 * gesture that started on the trigger — exactly how the Menu Manager polled
 * the mouse inside MenuSelect.
 */

export type MenuPhase = "closed" | "tracking" | "open" | "blinking" | "closing";

export interface MenuState {
  /** The open menu (menu-bar title or pop-up id), if any. */
  menu: string | null;
  phase: MenuPhase;
  /** Highlighted item index inside `menu`. */
  highlight: number | null;
  /** During the choose-blink: is the highlight drawn right now? */
  flashOn: boolean;
  /** Title that stays inverted briefly after a choice (the command "runs"). */
  heldTitle: string | null;
}

export interface MenuTrackingOptions {
  /** A click leaves the menu open (Mac OS 8+, Windows, Motif). */
  sticky: boolean;
  /**
   * How long a still press may last and still count as a click that leaves a
   * sticky menu open. Mac OS 8 used the double-click interval (~500ms).
   */
  clickMs?: number;
  /** Arrow keys / Return / Escape navigate the open menu. */
  keyboard?: boolean;
  /** Times the chosen item flashes before the menu goes away. */
  blinks?: number;
  /** Milliseconds per flash half-cycle. */
  blinkInterval?: number;
  /** Milliseconds the menu takes to fade out after a choice (0 = vanish). */
  fadeOut?: number;
  /** Milliseconds a menu-bar title stays inverted after the menu is gone. */
  titleHold?: number;
  /** Windows lists keep the last hovered row selected when the pointer leaves. */
  keepHighlightOnLeave?: boolean;
  /**
   * Sticky menus: does releasing a drag outside the menu dismiss it? Mac OS
   * does; a Windows combo list stays down until the next click.
   */
  releaseOutsideCloses?: boolean;
  isEnabled?: (menu: string, index: number) => boolean;
  itemCount?: (menu: string) => number;
  /**
   * Row labels for type-to-select while the menu is open (Windows, Aqua and
   * later). Typing jumps to the first enabled row starting with the keys typed
   * in the last 750ms.
   */
  typeahead?: (menu: string) => readonly string[];
  /** Row highlighted as soon as the menu appears (e.g. the current value). */
  initialHighlight?: (menu: string) => number | null;
  onChoose: (menu: string, index: number) => void;
  onOpenChange?: (menu: string | null) => void;
  /** A non-sticky menu was clicked instead of held — worth a hint. */
  onQuickRelease?: () => void;
}

const CLOSED: MenuState = {
  menu: null,
  phase: "closed",
  highlight: null,
  flashOn: true,
  heldTitle: null,
};

const CLICK_MS = 280;
const CLICK_SLOP = 4;

type Hit =
  | { kind: "item"; menu: string; index: number; disabled: boolean }
  | { kind: "trigger"; menu: string }
  | { kind: "menu"; menu: string }
  | { kind: "none" };

export function useMenuTracking<T extends HTMLElement = HTMLDivElement>(
  options: MenuTrackingOptions,
) {
  const rootRef = useRef<T>(null);
  const [state, setState] = useState<MenuState>(CLOSED);
  const stateRef = useRef<MenuState>(CLOSED);
  const optsRef = useRef(options);
  const timersRef = useRef<number[]>([]);
  const detachRef = useRef<(() => void) | null>(null);
  const pressRef = useRef({ time: 0, x: 0, y: 0, origin: "trigger" as "trigger" | "menu" });

  useEffect(() => {
    optsRef.current = options;
  });

  const set = useCallback((patch: Partial<MenuState>) => {
    stateRef.current = { ...stateRef.current, ...patch };
    setState(stateRef.current);
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  const later = useCallback((ms: number, fn: () => void) => {
    timersRef.current.push(window.setTimeout(fn, ms));
  }, []);

  const detach = useCallback(() => {
    detachRef.current?.();
    detachRef.current = null;
  }, []);

  const enabled = useCallback((menu: string, index: number) => {
    return optsRef.current.isEnabled?.(menu, index) ?? true;
  }, []);

  const hitTest = useCallback((x: number, y: number): Hit => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const root = rootRef.current;
    if (!el || !root || !root.contains(el)) return { kind: "none" };
    const item = el.closest<HTMLElement>("[data-menu-item]");
    const menuEl = el.closest<HTMLElement>("[data-menu]");
    if (item && menuEl?.dataset.menu) {
      return {
        kind: "item",
        menu: menuEl.dataset.menu,
        index: Number(item.dataset.menuItem),
        disabled: item.dataset.disabled === "true",
      };
    }
    const trigger = el.closest<HTMLElement>("[data-menu-trigger]");
    if (trigger?.dataset.menuTrigger) {
      return { kind: "trigger", menu: trigger.dataset.menuTrigger };
    }
    if (menuEl?.dataset.menu) return { kind: "menu", menu: menuEl.dataset.menu };
    return { kind: "none" };
  }, []);

  const close = useCallback(() => {
    clearTimers();
    detach();
    const wasOpen = stateRef.current.menu;
    set({ ...CLOSED });
    if (wasOpen) optsRef.current.onOpenChange?.(null);
  }, [clearTimers, detach, set]);

  const finish = useCallback(
    (menu: string, index: number) => {
      const { fadeOut = 0, titleHold = 0, onChoose, onOpenChange } = optsRef.current;
      onChoose(menu, index);
      if (fadeOut > 0) {
        set({ phase: "closing", flashOn: true });
        later(fadeOut, () => {
          set({ ...CLOSED });
          onOpenChange?.(null);
        });
        return;
      }
      set({ ...CLOSED, heldTitle: titleHold > 0 ? menu : null });
      onOpenChange?.(null);
      if (titleHold > 0) later(titleHold, () => set({ heldTitle: null }));
    },
    [later, set],
  );

  const choose = useCallback(
    (menu: string, index: number) => {
      clearTimers();
      detach();
      // The choice is heard the moment it's made, before any blink or fade.
      pick(index);
      const { blinks = 0, blinkInterval = 50 } = optsRef.current;
      if (blinks <= 0) {
        set({ highlight: index });
        finish(menu, index);
        return;
      }
      set({ phase: "blinking", highlight: index, flashOn: true });
      // off, on, off, on… — each flash is one un-highlight + re-highlight.
      for (let i = 0; i < blinks * 2; i++) {
        later(blinkInterval * (i + 1), () => set({ flashOn: i % 2 === 1 }));
      }
      later(blinkInterval * (blinks * 2 + 1), () => finish(menu, index));
    },
    [clearTimers, detach, finish, later, set],
  );

  const moveHighlight = useCallback(
    (step: 1 | -1) => {
      const s = stateRef.current;
      if (!s.menu) return;
      const count = optsRef.current.itemCount?.(s.menu) ?? 0;
      if (count === 0) return;
      let i = s.highlight ?? (step === 1 ? -1 : count);
      for (let n = 0; n < count; n++) {
        i += step;
        if (i < 0 || i >= count) return;
        if (enabled(s.menu, i)) {
          set({ highlight: i });
          return;
        }
      }
    },
    [enabled, set],
  );

  const track = useCallback(
    (x: number, y: number) => {
      const s = stateRef.current;
      if (!s.menu) return;
      const hit = hitTest(x, y);
      if (hit.kind === "trigger" && hit.menu !== s.menu) {
        // Sliding across the menu bar swaps menus instantly.
        set({
          menu: hit.menu,
          highlight: optsRef.current.initialHighlight?.(hit.menu) ?? null,
        });
        optsRef.current.onOpenChange?.(hit.menu);
        return;
      }
      if (hit.kind === "item" && hit.menu === s.menu) {
        const next = hit.disabled || !enabled(hit.menu, hit.index) ? null : hit.index;
        if (next !== s.highlight) set({ highlight: next });
        return;
      }
      if (!optsRef.current.keepHighlightOnLeave && s.highlight !== null) {
        set({ highlight: null });
      }
    },
    [enabled, hitTest, set],
  );

  // Declared before use via ref so the open-phase and tracking-phase listeners
  // can hand control back and forth.
  const attachOpenRef = useRef<() => void>(() => {});

  const release = useCallback(
    (x: number, y: number) => {
      const s = stateRef.current;
      if (!s.menu || s.phase !== "tracking") return;
      const { sticky, onQuickRelease } = optsRef.current;
      const press = pressRef.current;
      const quick = performance.now() - press.time < (optsRef.current.clickMs ?? CLICK_MS);
      const still = Math.hypot(x - press.x, y - press.y) < CLICK_SLOP;
      const hit = hitTest(x, y);
      const onItem =
        hit.kind === "item" &&
        hit.menu === s.menu &&
        !hit.disabled &&
        enabled(hit.menu, hit.index);

      // A plain click on a pop-up that opened *over* its trigger lands on the
      // current row — sticky menus treat that as "open", not "choose".
      const clickToOpen = sticky && press.origin === "trigger" && quick && still;

      // Classic menus only lived while the button was down; a quick click is
      // worth a hint whether it chose nothing (menu bar) or the current row
      // (a pop-up that opened under the pointer).
      const quickClick = !sticky && quick && press.origin === "trigger";

      if (onItem && !clickToOpen) {
        choose(s.menu, hit.index);
        if (quickClick && still) onQuickRelease?.();
        return;
      }
      if (sticky) {
        const onOwnTrigger = hit.kind === "trigger" && hit.menu === s.menu;
        const insideMenu = hit.kind !== "none" && hit.menu === s.menu;
        const keepOpen = optsRef.current.releaseOutsideCloses === false;
        if (clickToOpen || onOwnTrigger || insideMenu || keepOpen || (press.origin === "trigger" && quick)) {
          set({ phase: "open" });
          attachOpenRef.current();
          return;
        }
      }
      close();
      if (quickClick) onQuickRelease?.();
    },
    [choose, close, enabled, hitTest, set],
  );

  const attachTracking = useCallback(() => {
    detach();
    const onMove = (e: PointerEvent) => track(e.clientX, e.clientY);
    const onUp = (e: PointerEvent) => {
      detach();
      release(e.clientX, e.clientY);
    };
    const onCancel = () => close();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onCancel);
    document.addEventListener("keydown", onKey);
    window.addEventListener("blur", onCancel);
    detachRef.current = () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onCancel);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onCancel);
    };
  }, [close, detach, release, track]);

  const attachOpen = useCallback(() => {
    detach();
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      track(e.clientX, e.clientY);
    };
    const onDown = (e: PointerEvent) => {
      const s = stateRef.current;
      if (!s.menu || e.button !== 0) return;
      const hit = hitTest(e.clientX, e.clientY);
      // Triggers run their own handler (toggle / switch menus).
      if (hit.kind === "trigger") return;
      if (hit.kind === "item" && hit.menu === s.menu) {
        e.preventDefault();
        pressRef.current = { time: performance.now(), x: e.clientX, y: e.clientY, origin: "menu" };
        set({ phase: "tracking" });
        attachTracking();
        track(e.clientX, e.clientY);
        return;
      }
      if (hit.kind === "menu" && hit.menu === s.menu) {
        e.preventDefault();
        return;
      }
      // A click elsewhere dismisses. Inside the scene it is swallowed, like the
      // OS consuming the dismissing click; outside it (timeline) it passes on.
      if (rootRef.current?.contains(e.target as Node)) {
        e.preventDefault();
        e.stopPropagation();
      }
      close();
    };
    let typed = "";
    let typedAt = 0;
    const onKey = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (!s.menu) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (!optsRef.current.keyboard) return;
      // A search field inside the menu (Chosen) keeps space and letters.
      const inField = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        moveHighlight(e.key === "ArrowDown" ? 1 : -1);
      } else if (e.key === "Enter" || (e.key === " " && !inField && !typed)) {
        e.preventDefault();
        if (s.highlight !== null && enabled(s.menu, s.highlight)) choose(s.menu, s.highlight);
        else close();
      } else if (e.key === "Tab") {
        close();
      } else if (!inField && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const labels = optsRef.current.typeahead?.(s.menu);
        if (!labels) return;
        e.preventDefault();
        const now = performance.now();
        typed = now - typedAt > 750 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
        typedAt = now;
        const match = labels.findIndex((label, i) => enabled(s.menu!, i) && label.toLowerCase().startsWith(typed));
        if (match !== -1) set({ highlight: match });
        window.setTimeout(() => {
          if (performance.now() - typedAt >= 750) typed = "";
        }, 760);
      }
    };
    const onBlur = () => close();
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("blur", onBlur);
    detachRef.current = () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onBlur);
    };
  }, [attachTracking, choose, close, detach, enabled, hitTest, moveHighlight, set, track]);

  useEffect(() => {
    attachOpenRef.current = attachOpen;
  }, [attachOpen]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      detachRef.current?.();
    };
  }, []);

  /** Open `menu` without a pointer (keyboard: F4, Alt+↓, Space, Return). */
  const openMenu = useCallback(
    (menu: string, highlight?: number | null) => {
      clearTimers();
      set({
        menu,
        phase: "open",
        flashOn: true,
        heldTitle: null,
        highlight: highlight ?? optsRef.current.initialHighlight?.(menu) ?? null,
      });
      optsRef.current.onOpenChange?.(menu);
      attachOpen();
    },
    [attachOpen, clearTimers, set],
  );

  const onTriggerPointerDown = useCallback(
    (menu: string, e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      const s = stateRef.current;
      if (s.phase === "blinking" || s.phase === "closing") return;
      e.preventDefault();
      const target = e.currentTarget;
      if (target.tabIndex >= 0) target.focus({ preventScroll: true });
      if (optsRef.current.sticky && s.menu === menu && s.phase === "open") {
        close();
        return;
      }
      clearTimers();
      pressRef.current = { time: performance.now(), x: e.clientX, y: e.clientY, origin: "trigger" };
      set({
        menu,
        phase: "tracking",
        flashOn: true,
        heldTitle: null,
        highlight: optsRef.current.initialHighlight?.(menu) ?? null,
      });
      if (s.menu !== menu) optsRef.current.onOpenChange?.(menu);
      attachTracking();
      // The menu may pop up under the pointer — highlight whatever is there.
      const { clientX, clientY } = e;
      requestAnimationFrame(() => {
        if (stateRef.current.phase === "tracking") track(clientX, clientY);
      });
    },
    [attachTracking, clearTimers, close, set, track],
  );

  const triggerProps = useCallback(
    (menu: string) => ({
      "data-menu-trigger": menu,
      "aria-haspopup": "listbox" as const,
      "aria-expanded": state.menu === menu,
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => onTriggerPointerDown(menu, e),
    }),
    [onTriggerPointerDown, state.menu],
  );

  const menuProps = useCallback(
    (menu: string) => ({ "data-menu": menu, role: "listbox" as const }),
    [],
  );

  const itemProps = useCallback(
    (index: number, disabled = false) => ({
      "data-menu-item": index,
      "data-disabled": disabled ? "true" : undefined,
      role: "option" as const,
      "aria-disabled": disabled || undefined,
    }),
    [],
  );

  /** Is row `index` drawn highlighted right now (accounts for the blink)? */
  const isLit = useCallback(
    (menu: string, index: number) =>
      state.menu === menu &&
      state.highlight === index &&
      (state.phase !== "blinking" || state.flashOn),
    [state],
  );

  return {
    rootRef,
    state,
    isLit,
    triggerProps,
    menuProps,
    itemProps,
    openMenu,
    close,
    choose,
    moveHighlight,
    setHighlight: (highlight: number | null) => set({ highlight }),
  };
}
