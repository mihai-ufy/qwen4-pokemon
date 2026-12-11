import { BASE } from "./api";

/** A single flattened stage of an evolution chain. */
export interface EvolutionStage {
  /** Pokédex id (parsed from the species URL — matches the dex number for the Kanto lines). */
  id: number;
  name: string;
  spriteUrl: string;
}

interface ChainNode {
  species: { name: string; url: string };
  evolves_to: ChainNode[];
}

const SPRITE_BASE =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";

/** Module-level caches: a Pokémon name resolves to its species URL, a chain
 *  URL resolves to the flattened stage list. Failed requests are evicted so a
 *  later retry can re-fetch. */
const speciesUrlCache = new Map<string, Promise<string | null>>();
const chainCache = new Map<string, Promise<EvolutionStage[]>>();

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed (${res.status}): ${url}`);
  return res.json();
}

function idFromUrl(url: string, prefix: string): number {
  const match = new RegExp(`\\/${prefix}\\/(\\d+)\\/`).exec(url);
  return match ? Number(match[1]) : 0;
}

function stageFromNode(node: ChainNode): EvolutionStage {
  const id = idFromUrl(node.species.url, "pokemon-species");
  return {
    id,
    name: node.species.name,
    spriteUrl: id ? `${SPRITE_BASE}/${id}.png` : "",
  };
}

/** Flatten the nested chain (BFS) so branch evolutions (Eevee, Slowpoke, …)
 *  render as a readable sequence of stages. */
function flattenChain(root: ChainNode): EvolutionStage[] {
  const out: EvolutionStage[] = [];
  const queue: ChainNode[] = [root];
  while (queue.length > 0) {
    const node = queue.shift()!;
    out.push(stageFromNode(node));
    for (const child of node.evolves_to ?? []) queue.push(child);
  }
  return out;
}

function getSpeciesUrl(name: string): Promise<string | null> {
  let pending = speciesUrlCache.get(name);
  if (!pending) {
    pending = getJson(`${BASE}/pokemon-species/${name}`).then(
      (d) => (d as { evolution_chain?: { url?: string } }).evolution_chain?.url ?? null,
    );
    pending.catch(() => speciesUrlCache.delete(name));
    speciesUrlCache.set(name, pending);
  }
  return pending;
}

/** Resolve a Pokémon to its (flattened) evolution chain. Cached per name;
 *  resolves to an empty array for species with no evolution chain. */
export function fetchEvolutionStages(pokemonName: string): Promise<EvolutionStage[]> {
  return getSpeciesUrl(pokemonName.toLowerCase()).then((chainUrl) => {
    if (!chainUrl) return [];
    let pending = chainCache.get(chainUrl);
    if (!pending) {
      pending = getJson(chainUrl).then((d) =>
        flattenChain((d as { chain: ChainNode }).chain),
      );
      pending.catch(() => chainCache.delete(chainUrl));
      chainCache.set(chainUrl, pending);
    }
    return pending;
  });
}