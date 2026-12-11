/** Official Pokémon type colors (gen 1 onward). */
export const TYPE_COLORS: Record<string, string> = {
  normal: "#A8A77A",
  fighting: "#C22E28",
  flying: "#A98FF3",
  poison: "#A33EA1",
  ground: "#E2BF65",
  rock: "#B6A136",
  bug: "#A6B91A",
  ghost: "#735797",
  steel: "#B7B7CE",
  fire: "#EE8130",
  water: "#6390F0",
  grass: "#7AC74C",
  electric: "#F7D02C",
  psychic: "#F95587",
  ice: "#96D9D6",
  dragon: "#6F35FC",
  dark: "#705746",
  fairy: "#D685AD",
};

/** Sort options for the Pokédex list. */
export type SortKey = "id" | "name-asc" | "name-desc";

/** The 16 type names that appear in the first generation (gen 1), for filter chips. */
export const GEN1_TYPES = [
  "normal",
  "fire",
  "water",
  "grass",
  "electric",
  "ice",
  "fighting",
  "poison",
  "flying",
  "psychic",
  "bug",
  "rock",
  "ground",
  "ghost",
  "dragon",
  "fairy",
] as const;

const FALLBACK_TYPE_COLOR = "#6B7280";

export function typeColor(type: string): string {
  return TYPE_COLORS[type] ?? FALLBACK_TYPE_COLOR;
}

function relativeLuminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** Readable foreground (dark or white) for a type-colored badge. */
export function typeTextColor(type: string): string {
  return relativeLuminance(typeColor(type)) > 0.58 ? "#1A1A2E" : "#FFFFFF";
}

export function prettyName(name: string): string {
  return name
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("-");
}

export const STAT_LABELS: Record<string, string> = {
  hp: "HP",
  attack: "Attack",
  defense: "Defense",
  "special-attack": "Sp. Atk",
  "special-defense": "Sp. Def",
  speed: "Speed",
};