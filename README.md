# Pokédex — Pokémon App (Vite + SolidJS)

A Pokémon app for the **first 151 Pokémon (Kanto)**, built with **Vite**, **SolidJS 2** (TypeScript) and the
[`@neaguio/design-system`](https://www.npmjs.com/package/@neaguio/design-system) package. Data comes from
[PokéAPI](https://pokeapi.co).

> The previous static (plain HTML/CSS/JS) version was moved to `.old-static/` and has been replaced by this app.

## UI: @neaguio/design-system

`@neaguio/design-system` **does exist on npm** (`@0.5.1`, MIT) and is used for all UI components and styling in
this project:

- `Button`, `Card` (interactive Pokémon cards), `Badge` (types, ids, height/weight, abilities)
- `TextField` (search box with icon prefix), `Icon` (Lucide icons)
- `Modal` (Pokémon detail dialog), `Spinner` (detail loading), `Skeleton` (list loading)
- `Progress` (base-stat bars, see `src/components/StatBar.tsx`), `Note` (error states), `EmptyState` (no search results)
- `Stack` (layout), `ThemeToggle` (light/dark theme switcher in the header)

The design system requires **Solid 2** (`solid-js@^2` + `@solidjs/web`), so this project uses Solid 2 with
`@solidjs/vite-plugin` (the renamed successor of `vite-plugin-solid@next`). Component styles load with the code
via the library's subpath entry points (`@neaguio/design-system/button`, etc.) and live in the `@layer ds`
cascade layer; app styles in `src/styles.css` are unlayered and therefore win over the library's.

## Features

- **List of the first 151 Pokémon**, paginated 20 at a time with a **"Load more"** button
  (cards show sprite, name, id and type badges — types are fetched lazily per visible card).
- **Detail modal** on click: official artwork + front sprite, type badges, height/weight/base XP,
  **base stats with bars** and **abilities** (hidden abilities outlined).
- **Search box** filtering by name (client-side over the 151-entry list).
- **Loading states** (skeleton grid for the list, spinner in the modal) and **error states**
  with retry buttons (list and detail fetches are independent).
- **Responsive** card grid, sticky header, dark mode via the theme toggle.

## Getting started

```bash
npm install
npm run dev      # dev server
npm run build    # production build (verified passing)
npm run preview  # preview the production build
```

## Project structure

```
src/
  api.ts                          PokéAPI client + normalisation (list + detail)
  types.ts                        type→badge tone map, name/stat formatting
  App.tsx                         app state: list, pagination, search, modal
  index.tsx                       entry point (render from @solidjs/web)
  styles.css                      app layout styles (unlayered, beat @layer ds)
  components/
    PokemonCard.tsx               list card (Card + sprite + type Badges)
    PokemonDetailPanel.tsx        modal body: artwork, types, stats, abilities
    StatBar.tsx                   base-stat bar built on the DS Progress component
```

Old static app files (index.html, css/, js/) are preserved in `.old-static/` and can be deleted.