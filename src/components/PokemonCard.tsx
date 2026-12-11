import { For, Show } from "@solidjs/web";
import { createMemo } from "solid-js";
import { Badge } from "@neaguio/design-system/badge";
import { Card } from "@neaguio/design-system/card";
import type { PokemonSummary } from "../api";
import { prettyName, typeColor } from "../types";
import TypeBadge from "./TypeBadge";

interface PokemonCardProps {
  pokemon: PokemonSummary;
  types: string[];
  onSelect: (id: number) => void;
  /** Stagger offset (ms) for the entrance animation. */
  enterDelay?: number;
}

export default function PokemonCard(props: PokemonCardProps) {
  const spriteUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${props.pokemon.id}.png`;
  const open = () => props.onSelect(props.pokemon.id);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  };

  // Soft radial tint on the sprite backdrop, colored by the primary type.
  //
  // NOTE: `types` is fetched lazily (see App.tsx) and arrives *after* the card
  // first renders, so the color lookups below must be reactive — they are
  // read inline in the JSX so Solid's prop/effect tracking picks up updates.
  //
  // DEFECT A FIX: passing a memo *accessor function* (or an object) as the
  // `style` prop through Card -> Dynamic dropped the whole style attribute
  // (the function is never invoked at that boundary), so `--card-glow` never
  // reached the DOM and every card fell back to the default indigo glow.
  // Emitting an inline style *string* (compiled to a reactive getter) makes
  // the value — including the custom property — land in the style attribute.
  const primary = createMemo(() => {
    const t = props.types[0];
    return t ? typeColor(t) : undefined;
  });

  return (
    <Card
      interactive
      padding="sm"
      class="pokemon-card"
      style={`animation-delay: ${props.enterDelay ?? 0}ms;${primary() ? ` --card-glow: ${primary()};` : ""}`}
      role="button"
      tabindex={0}
      aria-label={`View details for ${prettyName(props.pokemon.name)}`}
      onClick={open}
      onKeyDown={onKey}
    >
      <div
        class="pokemon-card__sprite"
        style={{
          background: primary()
            ? `radial-gradient(circle, color-mix(in srgb, ${primary()} 26%, transparent) 0 62%, transparent 63%)`
            : undefined,
        }}
      >
        <img src={spriteUrl} alt={prettyName(props.pokemon.name)} loading="lazy" width={96} height={96} draggable="false" />
      </div>
      <span class="pokemon-card__id">#{String(props.pokemon.id).padStart(3, "0")}</span>
      <div class="pokemon-card__meta">
        <h3 class="pokemon-card__name">{prettyName(props.pokemon.name)}</h3>
      </div>
      <Show when={props.types.length > 0} fallback={<Badge tone="outline" size="sm">…</Badge>}>
        <div class="pokemon-card__types">
          <For each={props.types}>
            {(t) => <TypeBadge type={t} size="sm" />}
          </For>
        </div>
      </Show>
    </Card>
  );
}