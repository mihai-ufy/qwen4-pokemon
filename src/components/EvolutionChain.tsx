import { createEffect, createSignal, onCleanup } from "solid-js";
import { For, Show } from "@solidjs/web";
import { Note } from "@neaguio/design-system/note";
import { Spinner } from "@neaguio/design-system/spinner";
import { fetchEvolutionStages, type EvolutionStage } from "../evolution";
import { prettyName } from "../types";

interface EvolutionChainProps {
  /** Name of the currently viewed Pokémon (its chain is fetched). */
  pokemonName: string;
  /** Dex id of the currently viewed Pokémon — its node is highlighted. */
  currentId: number;
  /** Switch the modal to another stage of the chain. */
  onSelect: (id: number) => void;
}

const SPRITE_BASE =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";

/** Horizontal evolution-chain strip: sprite + name per stage, arrows between,
 *  current Pokémon highlighted, other stages navigate the modal in place. */
export default function EvolutionChain(props: EvolutionChainProps) {
  const [stages, setStages] = createSignal<EvolutionStage[]>([]);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);
  const [reloadKey, setReloadKey] = createSignal(0);

  createEffect(
    () => ({ name: props.pokemonName, key: reloadKey() }),
    ({ name }) => {
      let cancelled = false;
      setLoading(true);
      setError(null);
      fetchEvolutionStages(name)
        .then((s) => {
          if (!cancelled) setStages(s);
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setStages([]);
            setError(err instanceof Error ? err.message : String(err));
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

  return (
    <div class="pokemon-evo">
      <Show when={loading()}>
        <Spinner size="sm" label="Loading evolution chain…" />
      </Show>

      <Show when={!loading() && error() !== null}>
        <div class="pokemon-evo__failure">
          <p class="pokemon-evo__failure-text">
            Evolution data unavailable right now.
            <button
              type="button"
              class="pokemon-evo__retry"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              Try again
            </button>
          </p>
        </div>
      </Show>

      <Show when={!loading() && error() === null && stages().length <= 1}>
        <p class="pokemon-evo__solo">
          <span class="pokemon-evo__node pokemon-evo__node--current" aria-current="true">
            <span class="pokemon-evo__sprite-wrap">
              <img
                class="pokemon-evo__sprite"
                src={`${SPRITE_BASE}/${props.currentId}.png`}
                alt={prettyName(props.pokemonName)}
                width={64}
                height={64}
                draggable="false"
              />
            </span>
            <span class="pokemon-evo__name">{prettyName(props.pokemonName)}</span>
          </span>
          <span class="pokemon-evo__solo-note">does not evolve</span>
        </p>
      </Show>

      <Show when={!loading() && error() === null && stages().length > 1}>
        <div class="pokemon-evo__track">
          <For each={stages()}>
            {(stage, i) => {
              const isCurrent = () => stage.id === props.currentId;
              return (
                <>
                  <Show when={i() > 0}>
                    <span class="pokemon-evo__arrow" aria-hidden="true">
                      →
                    </span>
                  </Show>
                  <button
                    type="button"
                    class={`pokemon-evo__node${isCurrent() ? " pokemon-evo__node--current" : ""}`}
                    aria-current={isCurrent() ? "true" : undefined}
                    aria-label={
                      isCurrent()
                        ? `${prettyName(stage.name)} (current)`
                        : `View ${prettyName(stage.name)}`
                    }
                    disabled={isCurrent()}
                    onClick={() => {
                      if (!isCurrent()) props.onSelect(stage.id);
                    }}
                  >
                    <Show
                      when={stage.spriteUrl !== ""}
                      fallback={
                        <span class="pokemon-evo__sprite-wrap pokemon-evo__sprite-wrap--empty" aria-hidden="true">
                          ?
                        </span>
                      }
                    >
                      <span class="pokemon-evo__sprite-wrap">
                        <img
                          class="pokemon-evo__sprite"
                          src={stage.spriteUrl}
                          alt={prettyName(stage.name)}
                          width={64}
                          height={64}
                          loading="lazy"
                          draggable="false"
                        />
                      </span>
                    </Show>
                    <span class="pokemon-evo__name">{prettyName(stage.name)}</span>
                  </button>
                </>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
}