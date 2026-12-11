import { createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import { Button } from "@neaguio/design-system/button";
import { Icon } from "@neaguio/design-system/icons";
import { NativeSelect } from "@neaguio/design-system/native-select";
import { GEN1_TYPES, typeColor, typeTextColor, type SortKey } from "../types";

interface FilterBarProps {
  selectedTypes: string[];
  onToggleType: (type: string) => void;
  sortKey: SortKey;
  onSortChange: (sortKey: SortKey) => void;
  hasActiveFilters: boolean;
  onClear: () => void;
  disabled?: boolean;
}

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "id", label: "ID ↑" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "name-desc", label: "Name Z–A" },
];

const PANEL_ID = "pokemon-filter-panel";
/** Must match the `@media (max-width: 700px)` block in styles.css. */
const MOBILE_QUERY = "(max-width: 700px)";

/**
 * Filter bar for the Pokédex list: multi-select type chips (OR matching)
 * built with the official type colors, a sort select, and a "Clear filters"
 * button that only shows while some filter/sort/search is active.
 *
 * Small screens (<=700px) collapse the bar into a single slim sticky row:
 * a "Filters" toggle (with an active-filter count badge) plus a compact sort
 * select. Tapping the toggle expands a panel below the row with the chips
 * and the clear button; it dismisses on outside tap / Escape and animates
 * via max-height/transform (reduced-motion aware). Desktop keeps the full
 * bar with every chip visible.
 */
export default function FilterBar(props: FilterBarProps) {
  // Shadow appears once the bar actually sticks: a 1px sentinel sits right
  // above it and we watch for it leaving the (offset) viewport top. Refs are
  // assigned during view creation, so the observer is set up right after.
  let sentinelEl: HTMLSpanElement | undefined;
  let barEl: HTMLDivElement | undefined;
  let toggleEl: HTMLButtonElement | undefined;

  // ---- mobile collapse state ----
  const mql = window.matchMedia(MOBILE_QUERY);
  const [isMobile, setIsMobile] = createSignal(mql.matches);
  const [panelOpen, setPanelOpen] = createSignal(false);

  const onMqlChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
  mql.addEventListener("change", onMqlChange);
  onCleanup(() => mql.removeEventListener("change", onMqlChange));

  // Resizing back up to desktop should never leave the panel "open".
  createEffect(
    () => isMobile(),
    (mobile) => {
      if (!mobile && panelOpen()) setPanelOpen(false);
    },
  );

  // Number of active filters for the badge: selected types, plus one if the
  // sort deviates from the default, plus one if a search query is active
  // (search input lives in the app toolbar, but counts toward the badge).
  const activeCount = createMemo(() => {
    const types = props.selectedTypes.length;
    const sortActive = props.sortKey !== "id" ? 1 : 0;
    const searchActive =
      props.hasActiveFilters && types === 0 && sortActive === 0 ? 1 : 0;
    return types + sortActive + searchActive;
  });

  const dismissPanel = (refocus: boolean) => {
    setPanelOpen(false);
    if (refocus) toggleEl?.focus();
  };

  // While the panel is open (mobile), Escape closes it and returns focus to
  // the toggle; a pointerdown outside the whole bar also dismisses it.
  createEffect(
    () => panelOpen() && isMobile(),
    (active) => {
      if (!active) return;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") dismissPanel(true);
      };
      const onPointerDown = (e: PointerEvent) => {
        if (barEl && !barEl.contains(e.target as Node)) {
          // Refocus the toggle right here on pointerdown, but cancel the
          // pointer event first: otherwise the browser's default mousedown
          // focus behavior fires right after and moves focus to <body>.
          // preventDefault on pointerdown suppresses the compat mouse events
          // (and their focus stealing) without blocking scroll or clicks.
          e.preventDefault();
          dismissPanel(true);
        }
      };
      document.addEventListener("keydown", onKey);
      document.addEventListener("pointerdown", onPointerDown);
      onCleanup(() => {
        document.removeEventListener("keydown", onKey);
        document.removeEventListener("pointerdown", onPointerDown);
      });
    },
  );

  const sortSelect = (compact: boolean) => (
    <NativeSelect
      aria-label="Sort Pokémon"
      size="sm"
      fullWidth={false}
      class={compact ? "filter-bar__sort filter-bar__sort--compact" : "filter-bar__sort"}
      options={SORT_OPTIONS}
      value={props.sortKey}
      onChange={(e) => props.onSortChange(e.currentTarget.value as SortKey)}
      disabled={props.disabled}
    />
  );

  const typeChips = (
    <div
      class="filter-bar__types"
      role="group"
      aria-label="Filter by type (multiple selection, matches any)"
    >
      {GEN1_TYPES.map((type) => {
        const active = props.selectedTypes.includes(type);
        return (
          <button
            type="button"
            class={`filter-chip${active ? " filter-chip--active" : ""}`}
            style={{
              background: active ? typeColor(type) : "var(--ds-bg-alt)",
              color: active ? typeTextColor(type) : "var(--ds-text)",
              "border-color": typeColor(type),
            }}
            aria-pressed={active ? "true" : "false"}
            disabled={props.disabled}
            onClick={() => props.onToggleType(type)}
          >
            <span
              class="filter-chip__dot"
              aria-hidden="true"
              style={{ background: typeColor(type) }}
            />
            {type}
          </button>
        );
      })}
    </div>
  );

  const view = (
    <>
      <span class="filter-bar-sentinel" ref={sentinelEl} aria-hidden="true" />
      <div
        class={`filter-bar${panelOpen() ? " filter-bar--open" : ""}`}
        ref={barEl}
        role="group"
        aria-label="Filter and sort the Pokémon list"
      >
        {/* Mobile-only slim row: toggle + compact sort. Hidden >=701px. */}
        <div class="filter-bar__summary">
          <button
            type="button"
            ref={toggleEl}
            class={`filter-bar__toggle${activeCount() > 0 ? " filter-bar__toggle--active" : ""}`}
            aria-expanded={panelOpen() ? "true" : "false"}
            aria-controls={PANEL_ID}
            disabled={props.disabled}
            onClick={() => setPanelOpen((v) => !v)}
          >
            <Icon name="filter" size="sm" />
            <span>Filters</span>
            {activeCount() > 0 && (
              <span class="filter-bar__badge">{activeCount()}</span>
            )}
          </button>
          {sortSelect(true)}
        </div>

        {/* Chips + controls. `display: contents` on desktop so the flex
            layout is exactly as before; a collapsible panel on mobile. */}
        <div class="filter-bar__panel" id={PANEL_ID}>
          {typeChips}

          <div class="filter-bar__controls">
            {/* Full-width sort select for the desktop bar; the mobile row
                uses the compact duplicate above (only one is ever visible). */}
            <span class="filter-bar__desktop-sort">{sortSelect(false)}</span>
            {props.hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={props.onClear}>
                Clear filters
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );

  if (sentinelEl && barEl) {
    // Stuck only when the sentinel has genuinely scrolled ABOVE the viewport
    // top. IntersectionObserver alone is not enough:
    //  - it fires an initial callback right away, which can report
    //    "unintersecting" before content has loaded while the sentinel is
    //    still BELOW the fold (ratio 0 in both cases → false "stuck");
    //  - a large instant scroll can skip it entirely, because the ratio is 0
    //    both before and after, so it never observes an intersection change.
    // So the class is computed from the live sentinel rect, driven by both
    // the observer and a scroll listener.
    const updateStuck = () => {
      const rect = sentinelEl.getBoundingClientRect();
      const scrolledPastSentinel = window.scrollY > 0 && rect.top < 0;
      barEl.classList.toggle("filter-bar--stuck", scrolledPastSentinel);
    };
    const onScroll = () => updateStuck();
    window.addEventListener("scroll", onScroll, { passive: true });
    onCleanup(() => window.removeEventListener("scroll", onScroll));

    if (typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(() => updateStuck(), {
        rootMargin: "-11px 0px 0px 0px",
        threshold: 0,
      });
      io.observe(sentinelEl);
      onCleanup(() => io.disconnect());
    }
    updateStuck(); // normalize initial state (guard above → not stuck at top)
  }

  return view;
}