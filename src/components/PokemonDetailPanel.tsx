import { createEffect } from "solid-js";
import { For, Show } from "@solidjs/web";
import { Badge } from "@neaguio/design-system/badge";
import { Note } from "@neaguio/design-system/note";
import { Spinner } from "@neaguio/design-system/spinner";
import { Stack } from "@neaguio/design-system/stack";
import { Button } from "@neaguio/design-system/button";
import type { PokemonDetail } from "../api";
import { prettyName, typeColor } from "../types";
import EvolutionChain from "./EvolutionChain";
import StatBar from "./StatBar";
import TypeBadge from "./TypeBadge";

interface PokemonDetailProps {
  detail: () => PokemonDetail | undefined;
  loading: () => boolean;
  error: () => string | null;
  onRetry: () => void;
  /** Switch the modal to another Pokémon (e.g. an evolution stage). */
  onSelect: (id: number) => void;
}

/** Body of the Pokémon detail modal: full-bleed hero, then sections. */
export default function PokemonDetailPanel(props: PokemonDetailProps) {
  // All branches are rendered through <Show> so every read of the props
  // happens inside reactive JSX/control flow — no imperative early returns
  // in the component body (those would only run once at mount).
  return (
    <>
      <Show when={props.loading()}>
        <div class="pokemon-detail__loading">
          <Spinner size="lg" label="Loading Pokémon…" />
        </div>
      </Show>

      <Show when={!props.loading() && !props.detail()}>
        <div class="pokemon-detail__error">
          <Note tone="danger" title="Could not load this Pokémon">
            <Stack direction="row" gap={2} align="center">
              <span>{props.error() ?? "Unknown error."}</span>
              <Button size="sm" variant="secondary" onClick={props.onRetry}>
                Retry
              </Button>
            </Stack>
          </Note>
        </div>
      </Show>

      <Show when={!props.loading() && props.detail()}>
        {(d) => {
          const glow = d().types[0]
            ? typeColor(d().types[0].type.name)
            : "var(--ds-primary)";
          const name = prettyName(d().name);
          const artwork = d().sprites.officialArtwork ?? d().sprites.front ?? "";
          // Re-apply the entrance class (with a reflow in between) whenever
          // the viewed Pokémon changes, so switching evolution stages replays
          // the hero/content animations.
          let root: HTMLDivElement | undefined;
          createEffect(
            () => d().id,
            () => {
              const el = root;
              if (!el) return;
              el.classList.remove("pokemon-detail--enter");
              void el.offsetWidth;
              el.classList.add("pokemon-detail--enter");
            },
          );
          return (
            <div ref={root} class="pokemon-detail">
              <header class="pokemon-hero" style={{ "--hero-glow": glow }}>
                <span class="pokemon-hero__pokeball" aria-hidden="true" />

                <div class="pokemon-hero__meta">
                  <span class="pokemon-hero__id">
                    #{String(d().id).padStart(3, "0")}
                  </span>
                  <h3 class="pokemon-hero__name">{name}</h3>
                  <div class="pokemon-hero__types">
                    <For each={d().types}>
                      {(t) => <TypeBadge type={t.type.name} />}
                    </For>
                  </div>
                  <div class="pokemon-hero__chips">
                    <span class="pokemon-hero__chip">↕ {(d().height / 10).toFixed(1)} m</span>
                    <span class="pokemon-hero__chip">⚖ {(d().weight / 10).toFixed(1)} kg</span>
                    <Show when={d().baseExperience !== null}>
                      <span class="pokemon-hero__chip">✦ {d().baseExperience} base XP</span>
                    </Show>
                  </div>
                </div>

                <div class="pokemon-hero__stage">
                  <img
                    class="pokemon-hero__artwork"
                    src={artwork}
                    alt={name}
                    width={240}
                    height={240}
                    draggable="false"
                  />
                </div>
              </header>

              <div class="pokemon-detail__body">
                <section>
                  <h3 class="pokemon-detail__section">Abilities</h3>
                  <div class="pokemon-detail__abilities">
                    <For each={d().abilities}>
                      {(a) => (
                        <Badge tone={a.isHidden ? "outline" : "info"}>
                          {prettyName(a.ability.name)}
                          {a.isHidden ? " (hidden)" : ""}
                        </Badge>
                      )}
                    </For>
                  </div>
                </section>

                <section>
                  <h3 class="pokemon-detail__section">Base stats</h3>
                  <div class="pokemon-detail__stats">
                    <For each={d().stats}>
                      {(s) => <StatBar stat={s.stat.name} value={s.baseStat} />}
                    </For>
                  </div>
                </section>

                <section>
                  <h3 class="pokemon-detail__section">Evolution</h3>
                  <EvolutionChain
                    pokemonName={d().name}
                    currentId={d().id}
                    onSelect={props.onSelect}
                  />
                </section>
              </div>
            </div>
          );
        }}
      </Show>
    </>
  );
}