export const BASE = "https://pokeapi.co/api/v2";

export interface NamedResource {
  name: string;
  url: string;
}

export interface PokemonSummary {
  name: string;
  url: string;
  id: number;
}

export interface PokemonSpriteUrls {
  front: string | null;
  back: string | null;
  officialArtwork: string | null;
  home: string | null;
}

export interface PokemonDetail {
  id: number;
  name: string;
  height: number; // decimetres
  weight: number; // hectograms
  baseExperience: number | null;
  sprites: PokemonSpriteUrls;
  types: { slot: number; type: NamedResource }[];
  stats: { baseStat: number; stat: NamedResource }[];
  abilities: { ability: NamedResource; isHidden: boolean }[];
}

function idFromUrl(url: string): number {
  const match = /\/pokemon\/(\d+)\//.exec(url);
  return match ? Number(match[1]) : 0;
}

export async function fetchList(): Promise<PokemonSummary[]> {
  const res = await fetch(`${BASE}/pokemon?limit=151`);
  if (!res.ok) throw new Error(`Failed to load Pokémon list (${res.status})`);
  const data = (await res.json()) as { results: NamedResource[] };
  return data.results.map((p) => ({ ...p, id: idFromUrl(p.url) }));
}

// ---- type membership (for filtering across all 151 without per-card fetches) ----
// PokéAPI has no "?type=" query on /pokemon, but /type/{name} returns every
// Pokémon belonging to that type in a single response. We cache results at
// module level (and de-duplicate in-flight requests) so toggling chips back
// and forth never re-fetches.

const typeIdsCache = new Map<string, number[]>();
const typeIdsInflight = new Map<string, Promise<number[]>>();

/** Ids (1..151) of gen-1 Pokémon of the given type, cached per type name. */
export async function fetchTypePokemonIds(typeName: string): Promise<number[]> {
  const key = typeName.toLowerCase();
  const cached = typeIdsCache.get(key);
  if (cached) return cached;
  const inflight = typeIdsInflight.get(key);
  if (inflight) return inflight;
  const request = (async () => {
    const res = await fetch(`${BASE}/type/${key}`);
    if (!res.ok) throw new Error(`Failed to load Pokémon of type "${typeName}" (${res.status})`);
    const d = (await res.json()) as { pokemon?: { pokemon: NamedResource }[] };
    const ids = (d.pokemon ?? [])
      .map((entry) => idFromUrl(entry.pokemon.url))
      .filter((id) => id >= 1 && id <= 151);
    typeIdsCache.set(key, ids);
    return ids;
  })();
  typeIdsInflight.set(key, request);
  try {
    return await request;
  } finally {
    typeIdsInflight.delete(key);
  }
}

async function loadPokemon(idOrName: string | number): Promise<PokemonDetail> {
  const res = await fetch(`${BASE}/pokemon/${String(idOrName).toLowerCase()}`);
  if (!res.ok) throw new Error(`Failed to load Pokémon "${idOrName}" (${res.status})`);
  const d = await res.json();
  const s = d.sprites ?? {};
  const other = s.other ?? {};
  return {
    id: d.id,
    name: d.name,
    height: d.height,
    weight: d.weight,
    baseExperience: d.base_experience ?? null,
    sprites: {
      front: s.front_default ?? null,
      back: s.back_default ?? null,
      officialArtwork: other["official-artwork"]?.front_default ?? null,
      home: other.home?.front_default ?? null,
    },
    types: (d.types ?? []).map((t: any) => ({ slot: t.slot, type: t.type })),
    stats: (d.stats ?? []).map((st: any) => ({ baseStat: st.base_stat, stat: st.stat })),
    abilities: (d.abilities ?? []).map((a: any) => ({ ability: a.ability, isHidden: a.is_hidden })),
  };
}
// ---- per-Pokémon detail cache ----
// Module-level cache of in-flight/settled detail promises keyed by numeric id,
// so the squad hero (and the card grid) never re-fetch the same Pokémon.
// Rejected promises are evicted so retry flows can actually retry.
const detailCache = new Map<number, Promise<PokemonDetail>>();

export function fetchPokemon(idOrName: string | number): Promise<PokemonDetail> {
  if (typeof idOrName !== "number") return loadPokemon(idOrName);
  const cached = detailCache.get(idOrName);
  if (cached) return cached;
  const request = loadPokemon(idOrName).catch((err: unknown) => {
    // Evict failures so a retry re-issues the request instead of replaying
    // the cached rejection.
    if (detailCache.get(idOrName) === request) detailCache.delete(idOrName);
    throw err;
  });
  detailCache.set(idOrName, request);
  return request;
}
