import { createEffect, createMemo, createSignal, onCleanup, untrack } from "solid-js";
import { For, Show } from "@solidjs/web";
import { Button } from "@neaguio/design-system/button";
import { EmptyState } from "@neaguio/design-system/empty-state";
import { Icon } from "@neaguio/design-system/icons";
import { Modal } from "@neaguio/design-system/modal";
import { Note } from "@neaguio/design-system/note";
import { Skeleton } from "@neaguio/design-system/skeleton";
import { TextField } from "@neaguio/design-system/text-field";
import { ThemeToggle } from "@neaguio/design-system/theme-switcher";
import { persistTheme } from "./theme";
import { fetchList, fetchPokemon, fetchTypePokemonIds, type PokemonDetail, type PokemonSummary } from "./api";
import { prettyName, type SortKey } from "./types";
import FeaturedHero from "./components/FeaturedHero";
import FilterBar from "./components/FilterBar";
import PokemonCard from "./components/PokemonCard";
import PokemonDetailPanel from "./components/PokemonDetailPanel";

const PAGE_SIZE = 20;
const TYPES_BATCH = 25;

/** Lowercase, drop apostrophes/periods, collapse dash/space runs to single spaces. */
function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.'’`]/g, "")
    .replace(/[\s\-_]+/g, " ")
    .trim();
}

/** Strip everything that is not a letter or digit (for compact matching). */
function compactSearch(value: string): string {
  return value.replace(/[^a-z0-9]/g, "");
}

export default function App() {
  // ---- list state ----
  const [all, setAll] = createSignal<PokemonSummary[]>([]);
  const [listLoading, setListLoading] = createSignal(true);
  const [listError, setListError] = createSignal<string | null>(null);
  const [reloadKey, setReloadKey] = createSignal(0);

  const [query, setQuery] = createSignal("");
  const [visibleCount, setVisibleCount] = createSignal(PAGE_SIZE);
  const [types, setTypes] = createSignal<Record<number, string[]>>({});

  // ---- filter state ----
  const [selectedTypes, setSelectedTypes] = createSignal<string[]>([]);
  const [sortKey, setSortKey] = createSignal<SortKey>("id");
  // Ids of gen-1 Pokémon belonging to each selected type (from /type/{name}).
  const [typeMatchIds, setTypeMatchIds] = createSignal<Record<string, number[]>>({});
  const [typeFilterLoading, setTypeFilterLoading] = createSignal(false);
  const [typeFilterError, setTypeFilterError] = createSignal<string | null>(null);

  const typeFilterActive = createMemo(() => selectedTypes().length > 0);

  // Union of ids across the selected types (OR matching). Null until every
  // selected type's membership data has arrived.
  const typeUnion = createMemo(() => {
    const selected = selectedTypes();
    if (selected.length === 0) return null;
    const map = typeMatchIds();
    const union = new Set<number>();
    for (const t of selected) {
      const ids = map[t];
      if (!ids) return null; // still loading this type
      for (const id of ids) union.add(id);
    }
    return union;
  });

  // Fetch type membership (PokéAPI /type/{name}) for any newly selected type.
  // Cached at module level in api.ts, so re-toggling chips is free.
  createEffect(
    () => `${selectedTypes().join(",")}|${reloadKey()}`,
    () => {
    const missing = selectedTypes().filter((t) => untrack(() => typeMatchIds()[t]) === undefined);
    if (missing.length === 0) {
      setTypeFilterError(null);
      return;
    }
    let cancelled = false;
    setTypeFilterLoading(true);
    setTypeFilterError(null);
    Promise.allSettled(missing.map((t) => fetchTypePokemonIds(t)))
      .then((results) => {
        if (cancelled) return;
        let failed = false;
        setTypeMatchIds((prev) => {
          const next = { ...prev };
          missing.forEach((t, i) => {
            const r = results[i];
            if (r.status === "fulfilled") next[t] = r.value;
            else failed = true;
          });
          return next;
        });
        setTypeFilterError(failed ? "Some type filters could not be loaded. Clear and retry." : null);
      })
      .finally(() => {
        if (!cancelled) setTypeFilterLoading(false);
      });
    onCleanup(() => {
      cancelled = true;
    });
    },
  );

  const toggleType = (type: string) => {
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
    setVisibleCount(PAGE_SIZE);
  };

  const hasActiveFilters = createMemo(
    () => typeFilterActive() || sortKey() !== "id" || query().trim().length > 0,
  );

  const clearFilters = () => {
    setSelectedTypes([]);
    setSortKey("id");
    setQuery("");
    setVisibleCount(PAGE_SIZE);
  };

  // ---- detail modal state ----
  const [selectedId, setSelectedId] = createSignal<number | null>(null);
  const [detail, setDetail] = createSignal<PokemonDetail | undefined>(undefined);
  const [detailLoading, setDetailLoading] = createSignal(false);
  const [detailError, setDetailError] = createSignal<string | null>(null);
  const [detailReloadKey, setDetailReloadKey] = createSignal(0);

  // Fetch the list of the first 151 Pokémon (re-runs on retry).
  createEffect(
    () => reloadKey(),
    () => {
    let cancelled = false;
    setListLoading(true);
    setListError(null);
    fetchList()
      .then((data) => {
        if (!cancelled) setAll(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setListError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setListLoading(false);
      });
    onCleanup(() => {
      cancelled = true;
    });
    },
  );

  const filtered = createMemo(() => {
    const q = normalizeSearch(query());
    const union = typeUnion();
    let list = all();

    // Type filter: OR-match against the union of ids from /type/{name}, which
    // covers all 151 Pokémon (not just the visible ones). While the union is
    // still loading the result is empty and the grid shows a loading state.
    if (union) {
      list = list.filter((p) => union.has(p.id));
    } else if (typeFilterActive()) {
      list = [];
    }

    if (q) {
      const qCompact = compactSearch(q);
      list = list.filter((p) => {
        const name = normalizeSearch(p.name);
        // Match on the spaced form ("mr mime" ~ "mr-mime") and, as a fallback
        // for punctuation-as-separator queries like "farfetch-d", on a
        // punctuation-stripped compact form ("farfetchd").
        return name.includes(q) || compactSearch(name).includes(qCompact);
      });
    }

    const sort = sortKey();
    if (sort === "name-asc") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sort === "name-desc") {
      return [...list].sort((a, b) => b.name.localeCompare(a.name));
    }
    return list;
  });

  const visible = createMemo(() => filtered().slice(0, visibleCount()));
  const remaining = createMemo(() => Math.max(0, filtered().length - visibleCount()));

  // While type-filter membership data is in flight, show skeletons instead of
  // an (incorrectly) empty grid.
  const busy = createMemo(() => listLoading() || typeFilterLoading());

  // Lazily fetch types for the currently visible cards, in small batches.
  createEffect(
    () => visible(),
    (list) => {
    const ids = list
      .map((p) => p.id)
      .filter((id) => untrack(() => types()[id]) === undefined);
    if (ids.length === 0) return;
    let cancelled = false;
    (async () => {
      for (let i = 0; i < ids.length; i += TYPES_BATCH) {
        const chunk = ids.slice(i, i + TYPES_BATCH);
        const results = await Promise.allSettled(chunk.map((id) => fetchPokemon(id)));
        if (cancelled) return;
        setTypes((prev) => {
          const next = { ...prev };
          chunk.forEach((id, j) => {
            const r = results[j];
            if (r.status === "fulfilled") next[id] = r.value.types.map((t) => t.type.name);
          });
          return next;
        });
      }
    })();
    onCleanup(() => {
      cancelled = true;
    });
    },
  );

  // Fetch the detail of the selected Pokémon whenever selection or retry changes.
  createEffect(
    () => ({ id: selectedId(), key: detailReloadKey() }),
    ({ id }) => {
    if (id === null) {
      setDetail(undefined);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }
    let cancelled = false;
    setDetail(undefined);
    setDetailError(null);
    setDetailLoading(true);
    fetchPokemon(id)
      .then((d) => {
        if (!cancelled) setDetail(d);
      })
      .catch((err: unknown) => {
        if (!cancelled) setDetailError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    onCleanup(() => {
      // Stale-response guard: ignore in-flight results, and make sure the
      // loading flag is cleared even if the modal is closed (or the
      // selection switches) mid-fetch.
      cancelled = true;
      setDetailLoading(false);
    });
    },
  );

  const closeDetail = () => setSelectedId(null);

  const modalTitle = createMemo(() => {
    const id = selectedId();
    if (id === null) return "";
    const d = detail();
    if (d) return prettyName(d.name);
    return `Pokémon #${String(id).padStart(3, "0")}`;
  });

  return (
    <div class="app">
      <header class="app__header">
        <div class="app__header-inner">
          <div class="app__brand">
            <span class="app__logo" aria-hidden="true" />
            <div class="app__brand-text">
              <h1 class="app__title">Pokédex</h1>
              <p class="app__subtitle">Every Pokémon of the first generation, at a glance.</p>
            </div>
          </div>
          <div class="app__header-side">
            <div class="app__stats" aria-label="Dex statistics">
              <span class="app__stat-chip">
                <span class="app__stat-dot" aria-hidden="true" />151 Pokémon
              </span>
              <span class="app__stat-chip">Kanto region</span>
            </div>
            <ThemeToggle onChange={persistTheme} />
          </div>
        </div>
        <span class="app__header-rule" aria-hidden="true" />
      </header>

      <main class="app__main">
        <FeaturedHero onSelect={setSelectedId} paused={() => selectedId() !== null} />

        <div class="app__toolbar">
          <TextField
            aria-label="Search Pokémon by name"
            placeholder="Search by name… (e.g. pikachu)"
            value={query()}
            onInput={(e) => {
              setQuery(e.currentTarget.value);
              setVisibleCount(PAGE_SIZE);
            }}
            prefix={<Icon name="search" />}
            size="lg"
            class="app__search"
          />
        </div>

        <FilterBar
          selectedTypes={selectedTypes()}
          onToggleType={toggleType}
          sortKey={sortKey()}
          onSortChange={(s) => {
            setSortKey(s);
            setVisibleCount(PAGE_SIZE);
          }}
          hasActiveFilters={hasActiveFilters()}
          onClear={clearFilters}
        />

        <Show when={typeFilterError()}>
          {(msg) => (
            <Note tone="warning" title="Some type filters failed to load" action={<Button size="sm" variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>Retry</Button>}>
              {msg()}
            </Note>
          )}
        </Show>

        <Show when={listError()}>
          {(msg) => (
            <Note tone="danger" title="Could not load the Pokémon list" action={<Button size="sm" variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>Retry</Button>}>
              {msg()}
            </Note>
          )}
        </Show>

        <Show when={busy() && !listError()}>
          <div class="pokemon-grid">
            <For each={Array.from({ length: 12 })}>
              {() => (
                <div class="pokemon-card pokemon-card--skeleton">
                  <Skeleton shape="circle" width={96} height={96} />
                  <Skeleton shape="text" width="70%" />
                  <Skeleton shape="text" width="40%" />
                </div>
              )}
            </For>
          </div>
        </Show>

        <Show when={!busy() && !listError() && filtered().length === 0}>
          <EmptyState
            title="No Pokémon found"
            description={
              typeFilterActive()
                ? `No ${selectedTypes().join(", ")} Pokémon match${query().trim() ? ` “${query().trim()}”` : " the active filters"}. Try clearing a filter.`
                : `Nothing matches “${query().trim()}”. Try another name.`
            }
            icon={<Icon name="search" size={32} />}
          />
        </Show>

        <Show when={!busy() && !listError() && filtered().length > 0}>
          <>
            <div class="pokemon-grid-head">
              <h2 class="pokemon-grid-title">All Pokémon</h2>
              <span class="pokemon-grid-count">
                {filtered().length} of {all().length} {hasActiveFilters() ? "match" : "shown"}
              </span>
            </div>
            <div class="pokemon-grid">
              <For each={visible()}>
                {(p, i) => (
                  <PokemonCard
                    pokemon={p}
                    types={types()[p.id] ?? []}
                    onSelect={setSelectedId}
                    enterDelay={(i() % PAGE_SIZE) * 45}
                  />
                )}
              </For>
            </div>

            <div class="app__load-more">
              <Show
                when={remaining() > 0}
                fallback={
                  <p class="app__end">
                    {query().trim()
                      ? `You’ve reached the end of the results — ${filtered().length} Pokémon.`
                      : `You’ve reached the end of the Kanto dex — ${filtered().length} Pokémon.`}
                  </p>
                }
              >
                <Button
                  variant="secondary"
                  size="lg"
                  suffix={<Icon name="chevron-down" />}
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                >
                  Load more ({remaining()} remaining)
                </Button>
              </Show>
            </div>
          </>
        </Show>
      </main>

      <footer class="app__footer">
        <span class="app__footer-ball" aria-hidden="true" />
        <p class="app__footer-note">
          Pokémon data from PokéAPI · A fan-made dex, not affiliated with Nintendo.
        </p>
      </footer>

      <Modal
        open={selectedId() !== null}
        onOpenChange={(open) => {
          if (!open) closeDetail();
        }}
        title={modalTitle()}
        description="Base stats, types and abilities from PokéAPI."
        size="lg"
        class="pokemon-modal"
        actions={<Button variant="secondary" onClick={closeDetail}>Close</Button>}
      >
        <PokemonDetailPanel
          detail={detail}
          loading={detailLoading}
          error={detailError}
          onRetry={() => setDetailReloadKey((k) => k + 1)}
          onSelect={setSelectedId}
        />
      </Modal>
    </div>
  );
}