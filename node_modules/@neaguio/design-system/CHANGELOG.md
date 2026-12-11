# Changelog

All notable changes to this package are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the package uses [semantic versioning](https://semver.org) (pre-1.0: breaking changes bump the minor version).

## [Unreleased]

## [0.5.1] - 2026-12-05

### Added

- `Table` takes `fullWidth` and `plainHeaders`, for a table inside text such as Markdown in a chat message. `fullWidth={false}` sizes the table and its bordered wrapper to the content, up to the container's width. `plainHeaders` shows header text as written, at the cells' text size, instead of as small uppercase labels, so a `file.ts` header no longer reads `FILE.TS`. Add `wrap` for long cells. The defaults are unchanged.
- `createCopy` reports a failed clipboard write (permission denied, a page that is not https): a third item, `failed()`, holds the key for 1.5 s, for a "Copy failed" message, and `copy()` resolves to `true` or `false`. A failure also clears a `copied()` flag left from an earlier copy. `const [copied, copy] = createCopy()` works as before.

### Fixed

- A dialog (`Modal`, `Drawer`, `AlertDialog`, `CommandMenu`) opened from an item of a `Menu`, `Menubar`, `SplitButton`, `ModelSelector` or `ReasoningEffortSelector` gives focus back to the menu's trigger (e.g. the "⋯" button) when it closes. Since 0.5.0 focus dropped to the top of the page: the dialog gave it back to the item that opened it, which had gone with the menu. A dialog without a trigger now returns focus to whatever had it just before the dialog took focus.
- Closing a dialog no longer logs a `STRICT_READ_UNTRACKED` warning in a Solid development build.
- `Table` (and `DataTable`) `wrap`: text wraps between words. A table with `wrap` broke short words when the columns were tight, `file.ts` becoming "file.t" / "s", because a word could break anywhere. A word too long for its column now makes the table scroll sideways, like a table without `wrap`.
- `CodeBlock` and `Snippet` say "Copy failed" (button text and accessible name, for 1.5 s) when the browser refuses the clipboard write. The button used to stay on "Copy", so nothing told the reader the text was not copied.
- A long `Modal` title no longer runs under the close button: the header keeps clear of it (and only when `showClose` is on). `Drawer`'s header kept 8px too little room for the same button and now matches.

## [0.5.0] - 2026-12-05

### Added

- `ButtonLink`: a link (`<a href>`) that looks like a Button, with the same `variant`, `size`, `shape`, `prefix`, `suffix` and `fullWidth`. Links styled as buttons, icon-only ones included (`shape="circle"` plus `aria-label`), no longer need the internal `ds-btn` classes. `target="_blank"` gets `rel="noopener noreferrer"` unless you pass `rel`.
- `Text` takes `lines`: the text wraps up to that many lines and the last one ends with an ellipsis (`lines={2}` for a two-line title). `truncate` still keeps it to one line.
- `Table` takes `wrap`, and `TableCell` and `TableHeaderCell` take `wrap`, to let cell text wrap onto several lines. `DataTable` columns take `wrap` too. Cells still stay on one line by default.
- `class` on the root element of `Avatar`, `AvatarGroup`, `Checkbox`, `Switch`, `Collapse`, `CollapseGroup` and `Select`, and on the panel of `Modal`, `Drawer`, `AlertDialog` and `Popover`. `Avatar`, `Checkbox` and `Switch` also take `title` (a tooltip on the whole control), and `AvatarGroup` takes `aria-label`.
- Control height tokens `--ds-control-height-sm|md|lg` (32, 40 and 48px), shared by Button, SplitButton and the single-line fields (see Changed).
- `Menu` takes `triggerShape` (`"square"`, `"pill"` or `"circle"`), so a round icon-only trigger such as "⋯" no longer needs the internal `ds-btn` classes in `triggerClass`.
- `Text` takes `size="inherit"` and `weight="inherit"`: no size or weight token, so it takes the size, line height and weight of the text around it (a muted word inside an `ItemTitle`, a `Toggle` or a `Modal` title). The defaults are unchanged (`md`, `regular`).
- `Text` takes `color="warning"`.
- `CodeBlock` takes `maxHeight` (px number or CSS length): the code area scrolls past it, under the header. No cap by default, as before.
- `Item` takes `type` when rendered `as="button"` (default `"button"`), so it can submit a form with `type="submit"`.
- `createCopy` is exported from the package root (and `@neaguio/design-system/create-copy`): copies text to the clipboard and flags it for 1.5 s, for custom copy buttons.
- `ShowMore` reads `--ds-showmore-fade` for the color its fade ends in (default `--ds-surface`). Set it to `var(--ds-bg)` when the content sits on the page background rather than in a card.

### Changed

- All of the library's CSS is now in a cascade layer, `@layer ds`. Your own CSS (unlayered) now wins over the library's whatever its specificity or load order: `.my-button { padding: 0 24px }` on a Button, or a `font-size` on a `Text` through `class`, now applies even if the component's stylesheet loads later (a lazy route) or uses a longer selector. Before, many such rules lost. Token overrides (`:root { --ds-primary: … }`) no longer need to load after the library either. One thing to check: broad element rules in your CSS now reach inside components too. A global reset such as `* { margin: 0; padding: 0 }`, or `.prose h3 { margin: … }` around a component, overrides the library where it used to lose. Scope such rules away from components, or put them in a layer of their own ordered before `ds`: `@layer reset, ds;` placed before the library's CSS loads (a `<style>` in `index.html`, or the top of a stylesheet imported before the first component). The docs site does this for its `touch-action` rule. With Tailwind v4, whose layers (preflight included) would otherwise come before `ds`, put `@layer theme, base, ds, components, utilities;` before `@import "tailwindcss"` so its utilities still beat component styles.
- Buttons and single-line fields share one height per size, so a Button sits level with the field beside it: 32px (`sm`), 40px (`md`) and 48px (`lg`), from the new `--ds-control-height-*` tokens. Button `md` grows from 38 to 40px and `lg` from 44 to 48px (`circle` widths follow). The fields used to size themselves from padding and line height and come out at about 33.5, 43 and 48.5px. They now have these heights as a minimum (TextField, NativeSelect, Select, Combobox, and plain `<input class="ds-input">`), with their text centred. DatePicker (36px) and InputGroup (36px) move to 40px. SplitButton follows the same tokens.
- `Text` `color="danger"` and `color="success"` use `--ds-danger-text` and `--ds-success-text` (like the new `warning`, `--ds-warning-text`): lighter on dark backgrounds and darker on light ones, for readable text, instead of the base hues meant for fills and borders. `primary` keeps `--ds-primary`.
- The `CodeBlock` code area scrolls on both axes (`overflow: auto`), so content capped by `maxHeight` or by your own CSS on `.ds-codeblock__pre` can scroll.
- `@kobalte/core` is no longer a dependency: no component uses it any more (see below). Uninstall it unless your app uses it directly. The root entry and every per-component entry point now build without it. Gzipped JS for an admin-dashboard test app (DataTable, Modal, Select, Menu, DatePicker, Toast, Chart, Tooltip and Tabs, Solid included) drops from 87.6 to 42.2 KB.
- Tooltip (and Description's hint and RelativeTimeCard, which use it), InlineCitationCard and ContextCard no longer use Kobalte. They share an in-house hover overlay. Browser support is unchanged. Gzipped JS for an app using just one of them, Solid included: Tooltip 40.1 → 21.2 KB, Description 40.4 → 21.4 KB, RelativeTimeCard 40.5 → 21.6 KB, InlineCitationCard 40.9 → 22.9 KB. Props, roles, `data-expanded`/`data-closed`, class names, the open/close delays and dismissal (Escape, a press outside, the pointer leaving) are unchanged. Their transform origin is `--ds-floating-transform-origin`; tooltips and InlineCitationCard used Kobalte's `--kb-tooltip-content-transform-origin` / `--kb-hovercard-content-transform-origin`, which only matters if your own CSS used them.
- Modal, Drawer, AlertDialog, CommandMenu, Popover and DatePicker no longer use Kobalte: they share an in-house dialog (focus moved in on open and back to the trigger on close, Tab kept inside, the rest of the page hidden from screen readers and not scrolling, Escape and a press outside closing the innermost one), and Popover and DatePicker are positioned like the tooltips. Gzipped JS for an app using just one of them, Solid included: Modal 34.8 → 20.2 KB, Drawer 34.7 → 20.2 KB, AlertDialog 34.6 → 19.4 KB, CommandMenu 34.8 → 19.4 KB, Popover 42.8 → 22.7 KB, DatePicker 47.0 → 26.8 KB. Props, roles, ARIA attributes, `data-expanded`/`data-closed` and class names are unchanged. Popover's and DatePicker's transform origin is now `--ds-floating-transform-origin` instead of `--kb-popover-content-transform-origin`. A Popover or DatePicker inside a Modal or Drawer is now portaled into it, so it stacks above it.
- Drawer and AlertDialog wrap their `trigger` like Modal does: a Button (or any control) stays the only tab stop, inside a presentational wrapper that hands it focus; text or an icon is wrapped in a button. Drawer used to put a second, `role="button"` tab stop around the control, and AlertDialog left a text trigger unreachable by keyboard.
- A dialog opened without a trigger (CommandMenu with Cmd/Ctrl+K, a controlled Modal) gives focus back on close to the element that had it before.
- Menu, ContextMenu, Menubar (with its submenus, checkbox and radio items), SplitButton, ModelSelector and ReasoningEffortSelector no longer use Kobalte: they share an in-house menu with the same roles, ARIA attributes, `data-highlighted` / `data-disabled` / `data-expanded` and keyboard support (arrows, Home/End, typeahead, Enter/Space, Escape, submenus on hover or the arrow keys, ArrowLeft/Right between menubar menus). Gzipped JS for an app using just one of them: Menu 55.1 → 24.0 KB, ContextMenu 55.4 → 24.0 KB, Menubar 54.0 → 23.8 KB. One difference: an open menu no longer hides the rest of the page from screen readers or blocks the page, so a click outside closes the menu and also reaches what was clicked. ModelSelector's list height cap uses `--ds-floating-available-height` instead of `--kb-popper-available-height`.
- Select no longer uses Kobalte (55.5 → 24.4 KB gzipped for a one-Select app). Classes, roles, ARIA, data attributes, keyboard support (arrows, Home/End, PageUp/PageDown, typeahead, Enter/Space, Escape), the hidden native `<select>` for forms and form reset are kept. Differences: the list opens on click rather than on mouse press (no press-drag-release picking); Tab closes the list and leaves focus on the trigger; typing a letter on the closed trigger never clears the value; keyboard opening starts on the first enabled option. The list's minimum width is `--ds-floating-anchor-width` (was `--kb-popper-anchor-width`) and its height is capped to the space available in the viewport.
- Toast no longer uses Kobalte (40.9 → 21.1 KB gzipped for a one-Toaster app). The `toast` API, roles, ARIA, timers (paused on hover, focus and window blur), the limit of 5 with a queue, Alt+T to reach the toasts and swipe to dismiss are kept. The closing animation now plays however a toast closes, including `toast.dismiss(id)`; `duration: Infinity` keeps a toast until it is dismissed; a swipe that starts on the action button no longer presses it. The swipe offsets are `--ds-toast-swipe-move-x` / `--ds-toast-swipe-end-x` (were `--kb-toast-swipe-*`). Toasts stay visible to screen readers and clickable while a Modal is open, without closing it.
- The package has no dependencies of its own, only its peers `solid-js` and `@solidjs/web`. Tooltips, hover cards, popovers, menus, Select and DatePicker are positioned by in-house code instead of Floating UI (which 0.4.0 installed through Kobalte), with the same geometry: the same placements and gaps, flipping to the other side when there is no room, shifting to stay 8px inside the viewport, and the same `--ds-floating-*` variables. Menus now also expose `--ds-floating-anchor-width` (the trigger's width; `0px` for a ContextMenu, anchored at the pointer), like Select.
- The JSX-preserving build that the `solid` export condition serves (`lib/solid/`) no longer ships a second copy of the modules without JSX (icon sets, glyphs, positioning, focus and theme helpers): it re-exports them from the compiled build, so apps that mix both conditions also load each of them once. `src/tokens/tokens.css` is no longer in the package; the `ds` CLI reads `lib/tokens/tokens.css`, the copy the components import. The package unpacks to 1.53 MB (0.4.0: 1.55 MB, plus Kobalte and its dependencies).

### Fixed

- `Modal`, `AlertDialog`, `Drawer` and `CommandMenu` close again in Chromium: their closing animation reused the opening keyframes in reverse, which the browser does not replay, so the dialog stayed on screen (and blocked the page) after Escape, Cancel or a confirm. They now have their own exit keyframes.
- Dialogs (`Modal`, `AlertDialog`, `Drawer`, `CommandMenu`, `Popover`, `DatePicker`) give focus back to the trigger when closed by a click on the overlay, instead of leaving it on `<body>`.
- `Calendar` keeps focus on the clicked day instead of dropping it to `<body>`.
- `Combobox` and `MultiSelect` reopen on the selected option rather than wherever the last search left off, and `Combobox`, `MultiSelect` and `CommandMenu` scroll the active option into view as the arrow keys move it.
- A controlled single `ToggleGroup` cleared by its parent (`value={undefined}`) shows nothing pressed, instead of a stale earlier choice after the second clear.
- `InputGroup` shows its focus border colour: it used `--ds-ring` (a shadow value) as a colour.
- No `STRICT_READ_UNTRACKED` dev warnings from `Accordion`, `Collapse`, `Tooltip`, the hover cards, `Slider`, `FileTree`, `Reasoning` and `Terminal`.
- AlertDialog: screen readers announce its buttons by their labels ("Cancel", "Delete", …). Both used to be announced as "Dismiss": they were Kobalte close buttons, which set `aria-label="Dismiss"`. They are now plain Buttons that close the dialog.
- Menu, ContextMenu, ModelSelector and ReasoningEffortSelector: a dialog opened from a menu item keeps focus. The menu used to give focus back to its trigger (e.g. the "⋯" button) a couple of frames after closing, which pulled it out of the dialog that had just opened. Focus still returns to the trigger when nothing else took it (Escape, a plain item).
- Switch: the track keeps its size next to a long label, which now wraps instead of squeezing it.
- `Item` rendered as a link or a button inside an `ItemGroup` (`role="list"`) sits in a `role="listitem"` wrapper (`.ds-item-group__item`), so the list contains only list items. The link or button keeps its own role. Items rendered as a `div` or `section` already got `role="listitem"`.
- `SplitButton`: both halves always have the same height. The wrapper (`.ds-split`, now also `.ds-split--sm|md|lg`) holds the size's height and the main button and the arrow stretch to the taller of the two. Before, a minimum height your app gave to only one of them did not reach the other. For example, a 44px touch-target rule that skips buttons with `aria-haspopup` left the arrow at 38px next to a 44px main button.
- `MessageScroller` forwards `ref` to its scrollable viewport. The component's own ref used to override it, so the viewport could not be reached.
- Tooltip: the tooltip is also referenced from the focusable child's `aria-describedby`, not only from the wrapper span, so screen readers announce it when the child is focused (e.g. Description's `?` hint).
- InlineCitationCard no longer halts the reactive system when it opens in a Solid 2 development build (Kobalte's HoverCard created a listener inside an effect, which Solid 2 rejects).
- InlineCitationCard and ContextCard: the controls inside an open card can be reached by keyboard. Tab from the trigger moves into the card (the citation card's previous/next arrows and source link). Tab from the last control moves on to whatever follows the trigger, and Shift+Tab from the first goes back to the trigger.
- Tooltip `inverted` now looks different from the default: surface colours with a border instead of the contrasting fill. It had no style of its own, so it looked the same as the default.
- Tooltip and InlineCitationCard inside a Modal, Drawer or Popover render into that dialog, so pressing inside the card no longer counts as a press outside the dialog. Escape closes the tooltip or card first and leaves the dialog open. Escape from inside a card returns focus to its trigger.
- The module-level contexts (direction, icon set, disclosure, sidebar, carousel, …) are marked `/* @__PURE__ */`, so a bundler that does not read the package's `sideEffects` list can still drop them when the component is unused.

## [0.4.0] - 2026-12-03

### Added

- Per-component entry points: `import { Button } from "@neaguio/design-system/button"` (also `/data-table`, `/prompt-input`, … one per component module, named after it in kebab-case). Each exports what the root exports from that module, types included, and loads the tokens and global styles itself. With `vite-plugin-solid`, which does not pre-bundle the package, a dev server loads about 20 modules for `Button` from its subpath instead of about 360 from the root (cold first load about 0.2 s instead of 0.5 s). They also help bundlers that ignore `sideEffects`. The root entry is unchanged.
- `ToolHeader` takes a `detail` (the command or file a call works on), shown after the name in monospace and truncated, with the full text as its tooltip.
- `ToolState` gains `interrupted` for calls that never got a result (an interrupted or replayed session): a neutral "Interrupted" badge without the spinner that `input-available` shows forever.
- `ToolOutput` takes a `language` label; without it, string output is labelled `text` instead of `json`.
- `Questionnaire` takes `disabled` and `busy` (locks the controls, `aria-busy`, Submit shows a spinner) and an `actions` slot for extra buttons such as "Decline". When `onSubmit` returns a Promise the form stays busy until it settles, so answers cannot be sent twice.
- Tabs: `class` prop for the root element.
- Menu: `triggerVariant` and `triggerSize` style the trigger with any Button variant and size, without passing internal `ds-btn` classes through `triggerClass`.
- Modal: `onSubmit` wraps the body and actions in one `<form>`, so a `type="submit"` button in `actions` submits the fields in the body without a `form=` id.
- `NativeSelect` takes `fullWidth`. It still fills its container by default, like the other form fields; `fullWidth={false}` sizes the select to its options (for example in a toolbar).
- `Textarea` can be named with `aria-label` or `aria-labelledby` instead of a visible `label`, like `TextField`. One of the three is required.
- `Card` takes `href` to render the whole card as a link (`<a class="ds-card">`, with the interactive hover and focus styles); `target` and `rel` pass through.
- `BreadcrumbLink` with `onClick` and no `href` renders a `<button type="button">` styled like the links, for navigation driven by app state instead of URLs.
- Missing prop and option types are exported from the package root: `AspectRatioProps`, `BadgeProps`, `BreadcrumbProps`, `BreadcrumbLinkProps`, `ButtonGroupProps`, `ButtonGroupSeparatorProps`, `CardProps`, `CarouselContentProps`, `CarouselItemProps`, `CarouselButtonProps`, `CollapseSize`, `CollapseGroupItem`, `ContextMenuProps`, `FieldProps`, `FieldControlProps`, `InputOtpProps`, the `Menubar*Props` types, `NativeSelectProps`, `NativeSelectOption`, `NativeSelectGroup`, `TableProps`, `TableSectionProps`, `TableCellProps`, `TableHeaderCellProps`, `ToastType`, `ToggleGroupProps` and `ToggleGroupItem`.
- `PromptInput` can drive a real send. `onSubmit` may return a Promise: while it is pending the form is `aria-busy`, read-only and cannot send twice; the text and attachments are cleared when it resolves and kept when it rejects. The error goes to the new `onSubmitError(error, message)`; without it the error is re-thrown, so a failing send is never swallowed.
- `PromptInput` text and attachments are controllable: `value`/`defaultValue`/`onValueChange` and `files`/`defaultFiles`/`onFilesChange` (also the way to add files from outside the field, e.g. a page-wide drop). A successful send reports `""` and `[]` through the change handlers.
- `PromptInput` `onFilesRejected(files, "max-files")`: files over `maxFiles` (still 5 by default) are reported instead of dropped silently.
- `PromptInput` `actions`: extra actions right before the submit button. As a function it receives `{ submit(handler?), canSend() }` (type `PromptInputActionsApi`), so a second send action such as "Interrupt and send" sends the draft with the same busy/clear/keep rules, also while streaming.

### Changed

- Fewer components depend on Kobalte. Checkbox and Switch are now native `<input type="checkbox">` elements (Switch with `role="switch"`), visually hidden next to the styled control; Avatar loads its image itself; Collapse, CollapseGroup, Accordion and the AI disclosures (Reasoning, Tool, Task, Sources, ChainOfThought, Plan, Subagent, Trace) share a small in-house disclosure primitive; Tabs and ToggleGroup share an in-house roving-focus helper. Roles, ARIA state, data attributes (`data-expanded`, `data-checked`, `data-selected`, …), keyboard behaviour and class names are unchanged, so an app that only uses these and other simple components no longer loads `@kobalte/core` at all. Gzipped JS for an app using just one of them, Solid included: Accordion 35.8 → 17.0 KB, Tabs 38.1 → 15.8 KB, ToggleGroup 35.9 → 19.2 KB, Checkbox 29.5 → 17.8 KB, Collapse 28.5 → 18.5 KB, Task or Tool 27.9 → 17.4 KB, Switch 21.5 → 15.8 KB, Avatar 19.2 → 12.9 KB. Kobalte still powers Select, Menu, ContextMenu, Menubar, Modal, Drawer, AlertDialog, Popover, Tooltip, Toast and the hover cards.
- The height animation of disclosure content reads `--ds-disclosure-height` instead of Kobalte's `--kb-collapsible-content-height` / `--kb-accordion-content-height`, and the Tabs indicator reads `--ds-tabs-indicator-size` / `--ds-tabs-indicator-offset`. Only relevant if your own CSS used the old variables.
- Tabs: arrow keys, Home and End now work in every environment (Kobalte's handler did not fire under jsdom); with panels, every tab has `aria-controls`, not only the selected one. ToggleGroup: the tab stop is the last focused item, then the first pressed one.
- Controlled components (`value`/`checked`/`open` props) no longer record a change the parent did not apply: if the parent later drops the prop, the component falls back to its default instead of the rejected change.
- Checkbox and Switch return to `defaultChecked` when their form is reset (reported through `onChange`).
- The base styles of `.ds-btn`, `.ds-card`, `.ds-badge`, `.ds-switch`, `.ds-field` and `.ds-input` no longer load with every import from the package root; they ship with the components that use them (Button, Card, Badge, Switch, the form fields, and Field and Label for `<input class="ds-input">`), so unused ones are tree-shaken. If you use these classes on your own elements, import at least one component that renders them. The global part, the 16px text on touch screens that stops iOS Safari zooming, still loads from the root.
- Components no longer bundle the whole Lucide set (96 glyphs, about 4.4 KB gzipped) to draw a few icons. Each one imports only the glyphs it draws, as fallbacks for the active set, so an app using `Select` alone ships about 4 KB less JS. `IconProvider` sets and overrides still apply by name. The full Lucide map is bundled only when the app uses the public `Icon`, `useIconSet`, `resolveIcon` or `lucide`.
- `Reasoning` without a `duration` and without having streamed (e.g. a replayed log) is labelled "Reasoning" instead of the invented "Thought for a few seconds".
- Smaller package: about 1.4 MB unpacked instead of 2.7 MB, and 316 KB packed instead of 553 KB. Source maps are no longer shipped (the JS is unminified and `lib/solid/` is plain JSX, so it stays readable when debugging). Each stylesheet now ships once in `lib/`, and the `solid` build imports it from there. The `ds` CLI's registry is minified and moves from `cli/registry.json` to `lib/registry.json`.
- Terminal: `maxHeight` also takes a CSS length string ("50vh", "none"); numbers are still pixels. The panel is now a flex column, so with `maxHeight="none"` a Terminal stretched by its parent (e.g. `flex: 1`) gives the space to the scroll area.
- `PromptInput` clears the field after `onSubmit` returns (a microtask later for synchronous handlers), not before it is known whether the send worked. `onSubmit` is typed `(message) => unknown`.

### Fixed

- Tabs: when no item has `content`, only the tab strip renders. Previously every item got an empty, padded panel, and the selected one was an extra tab stop.
- Modal: a Button `trigger` is no longer nested inside a focusable `role="button"` span (two tab stops, one interactive element inside another). The wrapper is presentational and forwards focus to the Button, as in AlertDialog. A text trigger is now a real button, so Enter and Space open the modal.
- `MessageScroller` keeps following the end when content grows without a DOM change (an image or embed finishing loading): it now also observes the size of its content. The rows sit in a new `.ds-message-scroller__content` wrapper inside the viewport, which carries the column layout and gap.
- `Questionnaire` reads `items` once per change instead of on every access, so items written inline in JSX no longer rebuild their prompt and label elements on each render step.
- iOS Safari no longer zooms the page when a form field gets focus: on touch screens (`pointer: coarse`) the text in text fields, textareas, native selects, input groups, comboboxes, the command menu search, the feedback comment box, the chat input, the questionnaire answer field and the prompt input is at least 16px. Desktop sizes are unchanged. The floor is the new `--ds-text-control-min` token (`0px`, `16px` on touch screens).
- `Label` wrapping a text input, textarea or select (instead of using `for`) puts the control on its own full-width row under the label text. It used to squeeze it into one centered row next to the text. Checkboxes and radios still sit inline.
- `Field`'s label sits 4px above its control, like `TextField`, `Textarea` and `Combobox`; it was 8px. Horizontal fields keep the 8px gap between the label column and the control.
- `ContextMenu`, `ModelSelector` and `ReasoningEffortSelector` keep keyboard focus on the highlighted item. A frame after opening, focus used to move to the menu container, so Enter selected nothing and screen readers announced the menu instead of the item. (`Menu` got the same fix in 0.3.0.)

## [0.3.0] - 2026-12-02

First release published to npm.

### Added

- Published as `@neaguio/design-system`, with entry points `.`, `./icons` and `./icons/<set>` (`tabler`, `phosphor`, `remix`, `hugeicons`).
- Compiled ES modules with source maps and TypeScript declarations that resolve under `moduleResolution: "bundler"` and `"nodenext"`.
- A `solid` export condition with JSX-preserving source, so `vite-plugin-solid` compiles the library for SSR and hydration (SolidStart).
- Per-component stylesheets with `sideEffects` metadata: bundles only carry the CSS of the components they use.
- The `ds` CLI is installed with the package (`npx ds docs lookup Button`).

### Changed

- Package exports point at the compiled `lib/` build instead of the TypeScript sources.
- `solid-js` and `@solidjs/web` are peer dependencies (`^2.0.0`); `@kobalte/core` remains a regular dependency.
- The package is built with TypeScript 7 and Vite 8. Supported tooling for apps: Vite 8 and TypeScript 5.7 or newer (Solid 2's own type declarations need TypeScript 5.7).

[Unreleased]: https://github.com/mihai-ufy/design-system/compare/v0.5.1...HEAD
[0.5.1]: https://github.com/mihai-ufy/design-system/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/mihai-ufy/design-system/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/mihai-ufy/design-system/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/mihai-ufy/design-system/releases/tag/v0.3.0
