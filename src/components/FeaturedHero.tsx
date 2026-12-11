import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { Button } from "@neaguio/design-system/button";
import { Icon } from "@neaguio/design-system/icons";
import { Skeleton } from "@neaguio/design-system/skeleton";
import { fetchPokemon, type PokemonDetail } from "../api";
import { prettyName, typeColor } from "../types";
import TypeBadge from "./TypeBadge";

interface FeaturedHeroProps {
  /** Same handler the card grid uses to open the detail modal. */
  onSelect: (id: number) => void;
  /**
   * External pause source for squad auto-rotation (e.g. while a modal is
   * open). The hero also pauses on pointer hover, hero focus, and hidden
   * tabs on its own; this flag is OR-ed with those.
   */
  paused?: () => boolean;
}

const SQUAD_SIZE = 5;
const DEX_SIZE = 151;
const SQUAD_KEY = "pokemon-app-squad";
const SQUAD_ACTIVE_KEY = "pokemon-app-squad-active";

/** Pick `SQUAD_SIZE` distinct random ids from 1..151. */
function randomSquad(): number[] {
  const ids = new Set<number>();
  while (ids.size < SQUAD_SIZE) {
    ids.add(1 + Math.floor(Math.random() * DEX_SIZE));
  }
  return [...ids];
}

function validSquad(value: unknown): value is number[] {
  if (!Array.isArray(value) || value.length !== SQUAD_SIZE) return false;
  const seen = new Set<number>();
  for (const n of value) {
    if (!Number.isInteger(n) || n < 1 || n > DEX_SIZE || seen.has(n)) return false;
    seen.add(n);
  }
  return true;
}

/**
 * Pick the squad (and the active member) once per browser session. Both are
 * stored in sessionStorage (with a module-level fallback for environments
 * where storage is unavailable) so they never re-roll on re-render or
 * navigation.
 */
let moduleCachedSquad: number[] | null = null;
let moduleCachedActive: number | null = null;

function initialSquad(): { ids: number[]; active: number } {
  if (moduleCachedSquad !== null) {
    const active = moduleCachedActive ?? 0;
    return { ids: moduleCachedSquad, active };
  }
  let ids: number[] | null = null;
  let active = 0;
  try {
    const saved = sessionStorage.getItem(SQUAD_KEY);
    const parsed = saved ? JSON.parse(saved) : null;
    if (validSquad(parsed)) ids = parsed;
    const savedActive = Number(sessionStorage.getItem(SQUAD_ACTIVE_KEY));
    if (Number.isInteger(savedActive) && savedActive >= 0 && savedActive < SQUAD_SIZE) {
      active = savedActive;
    }
  } catch {
    // sessionStorage unavailable: fall through to the module cache.
  }
  if (!ids) ids = randomSquad();
  moduleCachedSquad = ids;
  moduleCachedActive = active;
  try {
    sessionStorage.setItem(SQUAD_KEY, JSON.stringify(ids));
    sessionStorage.setItem(SQUAD_ACTIVE_KEY, String(active));
  } catch {
    // Keep the module-level values as the source of truth.
  }
  return { ids, active };
}

function persistSquad(ids: number[], active: number) {
  moduleCachedSquad = ids;
  moduleCachedActive = active;
  try {
    sessionStorage.setItem(SQUAD_KEY, JSON.stringify(ids));
    sessionStorage.setItem(SQUAD_ACTIVE_KEY, String(active));
  } catch {
    // Module-level value is enough for this session.
  }
}

/**
 * Blocks the browser's native mousedown behavior (text selection / image drag
 * from a mousedown-drag gesture) on interactive controls. The subsequent
 * `click` still fires, and keyboard activation (Enter/Space) is unaffected.
 */
const blockNativeDragSelection = (e: MouseEvent) => e.preventDefault();

/** Decimetres → metres, hectograms → kilograms, one decimal place. */
function formatHeight(dm: number): string {
  return `${(dm / 10).toFixed(1)} m`;
}
function formatWeight(hg: number): string {
  return `${(hg / 10).toFixed(1)} kg`;
}

const TAB_ID = (i: number) => `squad-tab-${i}`;
const PANEL_ID = "squad-stage-panel";
const ROTATION_MS = 3000;

export default function FeaturedHero(props: FeaturedHeroProps) {
  const initial = initialSquad();
  const [squadIds, setSquadIds] = createSignal<number[]>(initial.ids);
  const [activeIndex, setActiveIndex] = createSignal(initial.active);
  const [retryKey, setRetryKey] = createSignal(0);
  // Details per squad slot; index-aligned with squadIds().
  const [details, setDetails] = createSignal<(PokemonDetail | null)[]>(
    Array(SQUAD_SIZE).fill(null),
  );
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);
  // Slide direction for the artwork crossfade: +1 when moving right/forward,
  // -1 when moving left/backward. Only affects the transform of the outgoing/
  // incoming layers (GPU-friendly), never layout.
  const [slideDir, setSlideDir] = createSignal(1);
  // Bumped on every shuffle so the shuffle icon gets the spin class. The
  // detail layout (and thus the icon element) is re-created on each shuffle,
  // so a freshly created element with the class replays the animation.
  const [spinTick, setSpinTick] = createSignal(0);
  const shuffleIconClass = () =>
    `featured-hero__shuffle-icon${spinTick() > 0 ? " featured-hero__shuffle-icon--spin" : ""}`;

  const active = () => details()[activeIndex()] ?? null;

  // Track movement direction for the crossfade slide.
  let lastActive = activeIndex();
  createEffect(
    () => activeIndex(),
    (next) => {
      if (next !== lastActive) setSlideDir(next > lastActive ? 1 : -1);
      lastActive = next;
    },
  );

  // ---- Auto-rotation: the squad takes turns ----
  // Every ROTATION_MS the hero advances to the next member (0→1→…→4→0),
  // reusing the same promotion machinery (crossfade/slide + color morph)
  // as a manual pick, and persisting the active index just like one.
  // Paused while: the pointer hovers the hero, focus is inside the hero,
  // the tab is hidden, or an external source (e.g. the detail modal) sets
  // `paused`. Any manual interaction (tile click / arrow key) or a shuffle
  // restarts the full interval via `rotationTick`.
  const [hoverPaused, setHoverPaused] = createSignal(false);
  const [focusPaused, setFocusPaused] = createSignal(false);
  const [tabHidden, setTabHidden] = createSignal(
    typeof document !== "undefined" && document.visibilityState === "hidden",
  );
  // Bumped on manual promotion / shuffle so the pending interval restarts.
  const [rotationTick, setRotationTick] = createSignal(0);
  // Bumped after each automatic advance so the chain re-arms.
  const [rotationCycle, setRotationCycle] = createSignal(0);

  const rotationPaused = () =>
    hoverPaused() || focusPaused() || tabHidden() || (props.paused?.() ?? false);

  // Tab-visibility signal (cleaned up on unmount).
  createEffect(
    () => undefined,
    () => {
      const onVisibility = () => setTabHidden(document.visibilityState === "hidden");
      document.addEventListener("visibilitychange", onVisibility);

      // Focus pause: native focusin/focusout (both bubble, so roving focus
      // between tabs doesn't flicker) — pause while focus sits anywhere
      // inside the hero, resume once it truly leaves.
      const section = sectionEl;
      const onFocusIn = () => setFocusPaused(true);
      const onFocusOut = (e: FocusEvent) => {
        const next = e.relatedTarget;
        if (!(next instanceof Node) || !section?.contains(next)) setFocusPaused(false);
      };
      section?.addEventListener("focusin", onFocusIn);
      section?.addEventListener("focusout", onFocusOut);

      onCleanup(() => {
        document.removeEventListener("visibilitychange", onVisibility);
        section?.removeEventListener("focusin", onFocusIn);
        section?.removeEventListener("focusout", onFocusOut);
      });
    },
  );

  // Timeout chain (no rAF, no per-frame reactive churn): re-arms whenever
  // the paused state changes, the hero isn't showing content, or a tick
  // fires. The pending timeout handle lives in a closure variable and is
  // cleared at the top of every re-run, so a pause (or a manual reset)
  // mid-interval cancels the old timer instead of letting it slip through.
  let rotationTimer: number | undefined;
  const clearRotationTimer = () => {
    if (rotationTimer !== undefined) {
      window.clearTimeout(rotationTimer);
      rotationTimer = undefined;
    }
  };
  createEffect(
    () => ({
      paused: rotationPaused(),
      tick: rotationTick(),
      cycle: rotationCycle(),
      ready: !loading() && error() === null,
    }),
    () => {
      clearRotationTimer();
      if (rotationPaused() || loading() || error() !== null) return;
      rotationTimer = window.setTimeout(() => {
        rotationTimer = undefined;
        const size = squadIds().length;
        if (size === 0) return;
        const next = (activeIndex() + 1) % size;
        setActiveIndex(next);
        persistSquad(squadIds(), next);
        setRotationCycle((t) => t + 1);
      }, ROTATION_MS);
    },
  );
  // Component-level teardown for the rotation timer.
  createEffect(
    () => undefined,
    () => onCleanup(clearRotationTimer),
  );

  // Fetch the whole squad in parallel whenever it (or a retry) changes.
  createEffect(
    () => ({ ids: squadIds(), key: retryKey() }),
    () => {
      const ids = squadIds();
      let cancelled = false;
      setDetails(Array(SQUAD_SIZE).fill(null));
      setError(null);
      setLoading(true);
      Promise.allSettled(ids.map((id) => fetchPokemon(id)))
        .then((results) => {
          if (cancelled) return;
          const next = Array(SQUAD_SIZE).fill(null) as (PokemonDetail | null)[];
          let rejected = 0;
          let firstError: string | null = null;
          results.forEach((r, i) => {
            if (r.status === "fulfilled") next[i] = r.value;
            else {
              rejected += 1;
              if (r.reason instanceof Error) firstError = r.reason.message;
            }
          });
          setDetails(next);
          // Full failure state only when nothing loaded at all; a single bad
          // member degrades to a placeholder tile instead.
          if (rejected === ids.length) {
            setError(firstError ?? "Could not load the squad.");
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      onCleanup(() => {
        cancelled = true;
      });
    },
  );

  const shuffle = () => {
    setSpinTick((t) => t + 1);
    let next = randomSquad();
    // Make sure the re-roll actually changes the squad.
    const prev = squadIds().join(",");
    if (next.join(",") === prev) next = randomSquad();
    const nextActive = Math.floor(Math.random() * SQUAD_SIZE);
    setSquadIds(next);
    setActiveIndex(nextActive);
    persistSquad(next, nextActive);
    // Fresh squad, fresh interval: restart the rotation timer cleanly.
    setRotationTick((t) => t + 1);
  };

  const retry = () => setRetryKey((k) => k + 1);

  const promote = (index: number) => {
    // Manual interaction always restarts the auto-rotation interval, even
    // when clicking the already-active tile.
    setRotationTick((t) => t + 1);
    if (index === activeIndex()) return;
    setActiveIndex(index);
    persistSquad(squadIds(), index);
  };

  // Roving-tabindex keyboard support on the lineup tablist.
  const onLineupKeydown = (e: KeyboardEvent) => {
    const size = squadIds().length;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (activeIndex() + 1) % size;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (activeIndex() - 1 + size) % size;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = size - 1;
    if (next === null) return;
    e.preventDefault();
    promote(next);
    // Move focus to the newly-activated tab once Solid has flushed the DOM.
    const target = TAB_ID(next);
    setTimeout(() => document.getElementById(target)?.focus(), 0);
  };

  // ---- Battle stance: pointer-driven parallax tilt ----
  // The stage tilts in 3D toward the cursor while inner layers drift at
  // different intensities (watermark slowest, artwork medium, info panel
  // least). Guards: fine pointer only, no prefers-reduced-motion, wide
  // viewport only. Transform writes go through rAF + direct style writes
  // (no reactive churn); layers use the standalone `translate` property so
  // they never fight the entrance/crossfade animations on `transform`.
  let sectionEl: HTMLElement | undefined;
  let stageEl: HTMLDivElement | undefined;
  let ballEl: HTMLElement | undefined;
  let infoEl: HTMLDivElement | undefined;
  let glareEl: HTMLElement | undefined;
  let lastArtEl: HTMLElement | null = null;

  // The compute is static, so the effect runs exactly once per mount and
  // tears itself down in onCleanup (refs are assigned during render, before
  // this effect first runs).
  createEffect(
    () => undefined,
    () => {
    const section = sectionEl;
    if (!section) return;

    const fineMq = window.matchMedia("(pointer: fine)");
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const wideMq = window.matchMedia("(min-width: 640px)");
    const isEnabled = () => fineMq.matches && !reducedMq.matches && wideMq.matches;

    const MAX_TILT = 6.5; // deg
    const LERP = 0.16;
    const EPS = 0.02;
    const keys = ["rx", "ry", "bx", "by", "ax", "ay", "ix", "iy"] as const;
    type Key = (typeof keys)[number];
    const cur: Record<Key, number> = { rx: 0, ry: 0, bx: 0, by: 0, ax: 0, ay: 0, ix: 0, iy: 0 };
    const tgt: Record<Key, number> = { rx: 0, ry: 0, bx: 0, by: 0, ax: 0, ay: 0, ix: 0, iy: 0 };
    let gx = 0;
    let gy = 0;
    let hovering = false;
    let raf = 0;
    let stageRect: DOMRect | null = null;

    const clamp1 = (v: number) => (v < -1 ? -1 : v > 1 ? 1 : v);

    const apply = () => {
      if (stageEl) {
        stageEl.style.transform =
          `perspective(900px) rotateX(${cur.rx.toFixed(2)}deg) rotateY(${cur.ry.toFixed(2)}deg)`;
      }
      if (ballEl) ballEl.style.translate = `${cur.bx.toFixed(1)}px ${cur.by.toFixed(1)}px`;
      const artEl = stageEl?.querySelector<HTMLElement>(".featured-hero__art--active") ?? null;
      if (artEl !== lastArtEl) {
        if (lastArtEl) lastArtEl.style.translate = "";
        lastArtEl = artEl;
      }
      if (artEl) artEl.style.translate = `${cur.ax.toFixed(1)}px ${cur.ay.toFixed(1)}px`;
      if (infoEl) infoEl.style.translate = `${cur.ix.toFixed(1)}px ${cur.iy.toFixed(1)}px`;
      if (glareEl) {
        glareEl.style.setProperty("--glare-x", `${gx.toFixed(0)}px`);
        glareEl.style.setProperty("--glare-y", `${gy.toFixed(0)}px`);
      }
    };

    const tick = () => {
      let moving = false;
      for (const k of keys) {
        const d = tgt[k] - cur[k];
        if (Math.abs(d) > EPS) {
          cur[k] += d * LERP;
          moving = true;
        } else {
          cur[k] = tgt[k];
        }
      }
      apply();
      raf = moving || hovering ? requestAnimationFrame(tick) : 0;
      if (!moving && !hovering) {
        // Settled at rest: drop inline styles entirely so the elements
        // return to a clean identity transform (no leftover perspective).
        if (stageEl) stageEl.style.transform = "";
        if (ballEl) ballEl.style.translate = "";
        if (lastArtEl) lastArtEl.style.translate = "";
        if (infoEl) infoEl.style.translate = "";
      }
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (!isEnabled() || !stageEl) return;
      if (!stageRect) stageRect = stageEl.getBoundingClientRect();
      const r = stageRect;
      const nx = clamp1(((e.clientX - r.left) / r.width) * 2 - 1);
      const ny = clamp1(((e.clientY - r.top) / r.height) * 2 - 1);
      tgt.ry = nx * MAX_TILT;
      tgt.rx = -ny * MAX_TILT;
      // Layered depth: watermark slowest, artwork medium, info panel least.
      tgt.bx = nx * 6;
      tgt.by = ny * 4;
      tgt.ax = nx * 10;
      tgt.ay = ny * 7;
      tgt.ix = -nx * 3;
      tgt.iy = -ny * 2;
      gx = e.clientX - r.left;
      gy = e.clientY - r.top;
      schedule();
    };

    const zeroTargets = () => {
      for (const k of keys) tgt[k] = 0;
    };
    const onEnter = () => {
      if (!isEnabled()) return;
      hovering = true;
      section.classList.add("featured-hero--stance");
      stageRect = stageEl?.getBoundingClientRect() ?? null;
      schedule();
    };
    const onLeave = () => {
      hovering = false;
      section.classList.remove("featured-hero--stance");
      zeroTargets();
      schedule();
    };
    // The cached stage rect goes stale on scroll/resize; invalidate so the
    // next move re-measures.
    const invalidate = () => {
      stageRect = null;
    };

    const sync = () => {
      const on = isEnabled();
      section.classList.toggle("featured-hero--tilt", on);
      if (!on) {
        hovering = false;
        section.classList.remove("featured-hero--stance");
        stageRect = null;
        zeroTargets();
        schedule(); // eases back to identity instead of snapping.
      }
    };

    section.addEventListener("pointerenter", onEnter);
    section.addEventListener("pointermove", onMove, { passive: true });
    section.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", invalidate, { passive: true });
    window.addEventListener("resize", invalidate);
    fineMq.addEventListener("change", sync);
    reducedMq.addEventListener("change", sync);
    wideMq.addEventListener("change", sync);
    sync();

    onCleanup(() => {
      section.removeEventListener("pointerenter", onEnter);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", invalidate);
      window.removeEventListener("resize", invalidate);
      fineMq.removeEventListener("change", sync);
      reducedMq.removeEventListener("change", sync);
      wideMq.removeEventListener("change", sync);
      if (raf) cancelAnimationFrame(raf);
      section.classList.remove("featured-hero--tilt", "featured-hero--stance");
      if (stageEl) stageEl.style.transform = "";
      if (ballEl) ballEl.style.translate = "";
      if (lastArtEl) lastArtEl.style.translate = "";
      if (infoEl) infoEl.style.translate = "";
    });
    },
  );

  const primaryType = () => {
    const d = active();
    if (!d || d.types.length === 0) return null;
    return [...d.types].sort((a, b) => a.slot - b.slot)[0].type.name;
  };

  const accent = () => {
    const t = primaryType();
    return t ? typeColor(t) : "var(--ds-primary, #6366f1)";
  };

  const activeName = () => {
    const d = active();
    return d ? prettyName(d.name) : null;
  };

  const allLoaded = () => !loading() && error() === null;

  return (
    <section
      ref={(el) => {
        sectionEl = el;
      }}
      class="featured-hero"
      style={{ "--featured-color": accent(), "--hero-slide": String(slideDir()) }}
      aria-label="Featured squad"
      onPointerEnter={() => setHoverPaused(true)}
      onPointerLeave={() => setHoverPaused(false)}
    >
      {/* Poké-ball watermark, purely decorative. */}
      <span
        ref={(el) => {
          ballEl = el;
        }}
        class="featured-hero__ball"
        aria-hidden="true"
      />

      <Show when={loading()}>
        <div class="featured-hero__skeleton" aria-busy="true" aria-label="Loading featured squad">
          <div class="featured-hero__stage featured-hero__stage--skeleton">
            <Skeleton shape="circle" width={220} height={220} />
          </div>
          <div class="featured-hero__info">
            <Skeleton shape="text" width="30%" />
            <Skeleton shape="text" width="70%" />
            <Skeleton shape="text" width="45%" />
            <Skeleton shape="text" width="55%" />
          </div>
        </div>
        <div class="featured-hero__lineup featured-hero__lineup--skeleton" aria-hidden="true">
          <For each={Array.from({ length: SQUAD_SIZE })}>
            {() => (
              <span class="featured-hero__tile featured-hero__tile--skeleton">
                <Skeleton shape="circle" width={56} height={56} />
              </span>
            )}
          </For>
        </div>
      </Show>

      <Show when={!loading() && error() !== null}>
        <div class="featured-hero__fallback" role="status">
          <p class="featured-hero__fallback-title">The squad slipped away…</p>
          <p class="featured-hero__fallback-text">
            We couldn’t load today’s featured squad. {error()}
          </p>
          <div class="featured-hero__fallback-actions">
            <Button size="sm" variant="secondary" onClick={retry} prefix={<Icon name="refresh-cw" />}>
              Try again
            </Button>
            <Button
              size="sm"
              variant="secondary"
              class="featured-hero__shuffle"
              prefix={
                <span class={shuffleIconClass()}>
                  <Icon name="shuffle" />
                </span>
              }
              onMouseDown={blockNativeDragSelection}
              onClick={shuffle}
            >
              New squad
            </Button>
          </div>
        </div>
      </Show>

      <Show when={allLoaded()}>
        <div class="featured-hero__layout">
          <div
            ref={(el) => {
              stageEl = el;
            }}
            class="featured-hero__stage"
            role="tabpanel"
            id={PANEL_ID}
            aria-labelledby={TAB_ID(activeIndex())}
          >
            {/* All squad artworks are stacked; the active one fades in while
                the others fade out (opacity + transform only — no layout). */}
            <For each={squadIds()}>
              {(id, i) => (
                <Show when={details()[i()]}>
                  {(d) => (
                    <span
                      class={`featured-hero__art${i() === activeIndex() ? " featured-hero__art--active" : ""}`}
                      aria-hidden={i() !== activeIndex() ? "true" : undefined}
                    >
                      <img
                        class="featured-hero__artwork"
                        $key={id}
                        src={d().sprites.officialArtwork ?? d().sprites.home ?? d().sprites.front ?? ""}
                        alt={
                          i() === activeIndex()
                            ? `Official artwork of ${prettyName(d().name)}`
                            : ""
                        }
                        loading="lazy"
                        decoding="async"
                        draggable="false"
                      />
                    </span>
                  )}
                </Show>
              )}
            </For>
            {/* The active member's fetch failed (others are fine): gentle
                in-stage retry instead of nuking the whole hero. */}
            <Show when={active() === null}>
              <div class="featured-hero__stage-retry">
                <p>Couldn’t load this member.</p>
                <Button size="sm" variant="secondary" onClick={retry} prefix={<Icon name="refresh-cw" />}>
                  Retry
                </Button>
              </div>
            </Show>
            {/* Soft light-glare that trails the cursor while the tilt is
                active (opacity gated by .featured-hero--tilt, set by JS). */}
            <span
              ref={(el) => {
                glareEl = el;
              }}
              class="featured-hero__glare"
              aria-hidden="true"
            />
          </div>

          <Show when={active()}>
            {(d) => (
              <div
                ref={(el) => {
                  infoEl = el;
                }}
                class="featured-hero__info"
              >
                <p class="featured-hero__eyebrow">
                  <Icon name="star" size={14} aria-hidden="true" />
                  Squad · {activeIndex() + 1} of {squadIds().length}
                  <span class="featured-hero__dexno">#{String(d().id).padStart(3, "0")}</span>
                </p>
                <h2 class="featured-hero__name">{prettyName(d().name)}</h2>
                {/* $key re-creates the rule on every member change so its
                    draw-in animation replays. */}
                <span class="featured-hero__rule" $key={`rule-${d().id}`} aria-hidden="true" />

                <div class="featured-hero__types">
                  {d().types.map((t) => (
                    <TypeBadge type={t.type.name} />
                  ))}
                </div>

                <dl class="featured-hero__teasers">
                  <div class="featured-hero__teaser">
                    <dt>Height</dt>
                    <dd>{formatHeight(d().height)}</dd>
                  </div>
                  <div class="featured-hero__teaser">
                    <dt>Weight</dt>
                    <dd>{formatWeight(d().weight)}</dd>
                  </div>
                  <Show when={d().baseExperience !== null}>
                    <div class="featured-hero__teaser">
                      <dt>Base XP</dt>
                      <dd>{d().baseExperience}</dd>
                    </div>
                  </Show>
                </dl>

                <div class="featured-hero__actions">
                  <Button
                    size="lg"
                    variant="primary"
                    onClick={() => props.onSelect(d().id)}
                    suffix={<Icon name="arrow-right" />}
                  >
                    View details
                  </Button>
                  <Button
                    size="lg"
                    variant="secondary"
                    class="featured-hero__shuffle"
                    aria-label="Shuffle: roll a new random squad"
                    prefix={
                      <span class={shuffleIconClass()}>
                        <Icon name="shuffle" />
                      </span>
                    }
                    onMouseDown={blockNativeDragSelection}
                    onClick={shuffle}
                  >
                    Shuffle squad
                  </Button>
                </div>
              </div>
            )}
          </Show>
        </div>

        {/* Squad line-up: tablist with roving tabindex. Arrow keys cycle
            members (and promote them); click promotes with a crossfade. */}
        <div
          class="featured-hero__lineup"
          role="tablist"
          aria-label={`Squad line-up${activeName() ? `, active: ${activeName()}` : ""}`}
          onKeyDown={onLineupKeydown}
        >
          <For each={squadIds()}>
            {(id, i) => (
              <button
                type="button"
                role="tab"
                id={TAB_ID(i())}
                aria-controls={PANEL_ID}
                aria-selected={i() === activeIndex() ? "true" : "false"}
                tabindex={i() === activeIndex() ? 0 : -1}
                class={`featured-hero__tile${i() === activeIndex() ? " featured-hero__tile--active" : ""}`}
                style={{ "--tile-color": details()[i()] ? typeColor(
                  [...details()[i()]!.types].sort((a, b) => a.slot - b.slot)[0]?.type.name ?? "",
                ) : "var(--ds-border)", "--tile-i": String(i()) }}
                onMouseDown={blockNativeDragSelection}
                onClick={() => promote(i())}
              >
                <span class="featured-hero__tile-ring">
                  <Show when={details()[i()]}>
                    {(d) => (
                      <img
                        class="featured-hero__tile-sprite"
                        src={d().sprites.front ?? d().sprites.home ?? ""}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable="false"
                      />
                    )}
                  </Show>
                </span>
                <span class="featured-hero__tile-name">
                  {details()[i()] ? prettyName(details()[i()]!.name) : `#${String(id).padStart(3, "0")}`}
                </span>
                <span class="featured-hero__tile-marker" aria-hidden="true" />
              </button>
            )}
          </For>
        </div>
      </Show>
    </section>
  );
}