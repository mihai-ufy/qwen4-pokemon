#!/usr/bin/env node
// Design-system CLI for agents: find which component to use, and how.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// The repo reads the source; the published package ships only the minified copy build:lib writes to lib/.
const registryFile = [join(root, "cli", "registry.json"), join(root, "lib", "registry.json")].find(existsSync);
// The package ships the built copy (lib/tokens), not src/.
const tokensFile = [join(root, "src", "tokens", "tokens.css"), join(root, "lib", "tokens", "tokens.css")].find(existsSync);
const registry = JSON.parse(readFileSync(registryFile, "utf8"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

const BANNER = `
 ###### ##### ######      ###### ##      ##
 ##     ##    ##          ##     ##      ##
 ###### ####  ######      ##     ##      ##
 ##  ## ##        ##  ##  ##     ##      ##
 ######  ##### ######      ###### ####### ##
`;

const HELP = `Usage: ds [options] <command>

Design system tooling for agents. Add --json to any command for machine output.

Options:
  -V, --version
  -h, --help
  --json                          JSON output

Commands:
  docs list [--category c] [--status available|planned]
  docs lookup <Component>         props, usage guidance, example
  docs search <query...>          ranked search by name/keywords/use cases
  docs suggest <task description> which components to use for a page/task
  docs categories
  tokens [query]                  design tokens (CSS variables)
  validate                        check registry against src/index.ts exports (repo only)
`;

const json = (o) => console.log(JSON.stringify(o, null, 2));
const fail = (m) => { console.error(m); process.exit(1); };
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const words = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1);
const STOP = new Set(["the", "to", "of", "and", "for", "a", "an", "in", "on", "with", "page", "need", "want", "that", "is", "be", "use", "user", "users"]);

const meta = (c) => ({
  name: c.name, status: c.status, kind: "component", category: c.category,
  import: c.import ?? null, package: registry.package, description: c.description,
});

/** Export names a registry entry owns: `exports` when listed, else its `import`. */
const exportsOf = (c) => c.exports ?? (c.import ? [c.import] : []);

function find(name) {
  const n = norm(name);
  return registry.components.find((c) => norm(c.name) === n);
}

function score(c, terms, phrase) {
  let s = 0;
  const name = c.name.toLowerCase();
  if (phrase && name.includes(phrase)) s += 10;
  if (name === phrase) s += 20;
  const hay = {
    kw: (c.keywords ?? []).join(" ").toLowerCase(),
    use: (c.useWhen ?? []).join(" ").toLowerCase(),
    desc: c.description.toLowerCase(),
    cat: c.category,
    avoid: (c.avoidWhen ?? []).join(" ").toLowerCase(),
  };
  for (const t of terms) {
    if (name === t) s += 8; else if (name.includes(t)) s += 5;
    if (hay.kw.includes(t)) s += 4;
    if (hay.use.includes(t)) s += 3;
    if (hay.desc.includes(t)) s += 2;
    if (hay.cat.includes(t)) s += 1;
    if (hay.avoid.includes(t)) s -= 1;
  }
  if (c.status === "available" && s > 0) s += 0.5;
  return s;
}

function rank(query) {
  const terms = words(query).filter((w) => !STOP.has(w));
  const phrase = query.toLowerCase().trim();
  return registry.components
    .map((c) => ({ c, s: score(c, terms, phrase) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.c.name.localeCompare(b.c.name));
}

function line(c) {
  return `${c.name.padEnd(12)} ${c.status === "available" ? "      " : "[plan]"} ${c.category.padEnd(13)} ${c.description}`;
}

function tokens() {
  const css = readFileSync(tokensFile, "utf8");
  const out = [];
  for (const block of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (!block[2].includes("--ds-")) continue;
    const scope = block[1].includes("dark") ? "dark" : "default";
    for (const m of block[2].matchAll(/(--ds-[\w-]+)\s*:\s*([^;]+);/g)) {
      const name = m[1], group = name.split("-")[3];
      out.push({ name, value: m[2].trim(), scope, group });
    }
  }
  return out;
}

/**
 * Value exports of a module (default src/index.ts) mapped to the file that re-exports them, following
 * `export * from "./x"` into ./x.ts(x) or ./x/index.ts(x). Type-only exports are skipped.
 */
function publicExports(file = join(root, "src/index.ts"), out = new Map()) {
  const src = readFileSync(file, "utf8");
  const resolve = (spec) => [".ts", ".tsx", "/index.ts", "/index.tsx"].map((ext) => join(dirname(file), spec + ext)).find(existsSync);
  for (const m of src.matchAll(/export\s*\{\s*([^}]*?)\s*(?:,\s*type[^}]*)?\}\s*from\s*"([^"]+)"/g)) {
    const from = m[2].startsWith(".") ? resolve(m[2]) ?? file : file;
    for (const x of m[1].split(",").map((x) => x.trim()).filter((x) => x && !x.startsWith("type "))) out.set(x.split(/\s+as\s+/).pop(), from);
  }
  for (const m of src.matchAll(/export\s*\*\s*from\s*"(\.[^"]+)"/g)) {
    const next = resolve(m[1]);
    if (next) publicExports(next, out);
  }
  return out;
}

function validate() {
  const sources = publicExports();
  const exported = [...sources.keys()];
  const errors = [];
  const owner = new Map(registry.components.flatMap((c) => exportsOf(c).map((e) => [e, c])));
  for (const e of exported) {
    const c = owner.get(e);
    if (!c) errors.push(`export ${e} missing from registry`);
    else if (c.status !== "available") errors.push(`${e} is exported but status is "${c.status}"`);
  }
  for (const c of registry.components.filter((c) => c.status === "available")) {
    for (const e of exportsOf(c)) if (!sources.has(e)) errors.push(`${c.name} marked available but ${e} not exported`);
    if (!c.props) errors.push(`${c.name} has no props documented`);
  }
  return { ok: !errors.length, exported, sources: Object.fromEntries([...sources].map(([k, f]) => [k, f.slice(root.length + 1)])), errors };
}

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    json: { type: "boolean" }, help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "V" },
    category: { type: "string" }, status: { type: "string" },
  },
});

const [cmd, sub, ...rest] = positionals;
if (opt.version) { console.log(pkg.version); process.exit(0); }
if (opt.help || !cmd || cmd === "help") {
  if (process.stdout.isTTY && !opt.json) console.log(BANNER);
  console.log(HELP); process.exit(0);
}

if (cmd === "tokens") {
  const q = [sub, ...rest].filter(Boolean).join(" ").toLowerCase();
  const list = tokens().filter((t) => !q || `${t.name} ${t.value} ${t.group}`.toLowerCase().includes(q));
  if (opt.json) json(list); else list.forEach((t) => console.log(`${t.name.padEnd(24)} ${t.value}${t.scope === "dark" ? "  (dark)" : ""}`));
} else if (cmd === "validate") {
  if (!existsSync(join(root, "src/index.ts"))) fail("ds validate checks the design-system source; run it in a clone of the repository.");
  const r = validate();
  if (opt.json) json(r); else console.log(r.ok ? "registry OK" : r.errors.join("\n"));
  process.exit(r.ok ? 0 : 1);
} else if (cmd === "docs") {
  if (sub === "list") {
    const list = registry.components.filter((c) =>
      (!opt.category || c.category === opt.category) && (!opt.status || c.status === opt.status));
    if (opt.json) json(list.map(meta)); else list.forEach((c) => console.log(line(c)));
  } else if (sub === "categories") {
    const cats = {};
    for (const c of registry.components) (cats[c.category] ??= []).push(c.name);
    if (opt.json) json(cats); else for (const [k, v] of Object.entries(cats)) console.log(`${k.padEnd(14)} ${v.join(", ")}`);
  } else if (sub === "lookup") {
    const q = rest.join(" ");
    if (!q) fail("Usage: ds docs lookup <Component> [--json]");
    const c = find(q);
    if (!c) {
      const near = rank(q).slice(0, 3).map((x) => x.c.name);
      fail(`No component "${q}".${near.length ? ` Did you mean: ${near.join(", ")}?` : ""} Try: ds docs search <query>`);
    }
    if (opt.json) {
      json({
        name: c.name, metadata: meta(c), useWhen: c.useWhen ?? [], avoidWhen: c.avoidWhen ?? [],
        props: c.props ?? [], example: c.example ?? null, related: c.related ?? [],
      });
    } else {
      console.log(`${c.name} (${c.status}, ${c.category})\n${c.description}`);
      if (c.import) console.log(`\nimport { ${c.import} } from "${registry.package}";`);
      if (c.status === "planned") console.log("\nNOT IMPLEMENTED YET: do not import. Compose from native elements + tokens or use a related component.");
      if (c.useWhen) console.log(`\nUse when:\n${c.useWhen.map((x) => "  - " + x).join("\n")}`);
      if (c.avoidWhen) console.log(`Avoid when:\n${c.avoidWhen.map((x) => "  - " + x).join("\n")}`);
      if (c.props) console.log(`\nProps:\n${c.props.map((p) => `  ${p.name}${p.required ? " *" : ""}: ${p.type}${p.default ? ` = ${p.default}` : ""}\n      ${p.description}`).join("\n")}`);
      if (c.example) console.log(`\nExample:\n  ${c.example}`);
      if (c.related) console.log(`\nRelated: ${c.related.join(", ")}`);
    }
  } else if (sub === "search" || sub === "suggest") {
    const q = rest.join(" ");
    if (!q) fail(`Usage: ds docs ${sub} <query>`);
    const hits = rank(q).slice(0, sub === "suggest" ? 6 : 10);
    if (opt.json) json(hits.map((x) => ({ ...meta(x.c), score: x.s })));
    else if (!hits.length) console.log("No matches. Try `ds docs list` or `ds docs categories`.");
    else {
      hits.forEach((x) => console.log(line(x.c)));
      if (hits.some((x) => x.c.status === "planned")) console.log("\n[plan] = documented but not implemented yet");
    }
  } else fail("Usage: ds docs <list|lookup|search|suggest|categories>");
} else fail(`Unknown command "${cmd}". Run ds --help`);
