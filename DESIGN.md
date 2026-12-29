# Yoga Design System - Editorial and Software Spec

Dark-first design system covering both calm minimalist showcases and precision software tools.
Blanket bans on visual craft produce sterile grey templates. Restraint, silence, and open canvas are intentional design moves, never empty bugs.

## 1. Mode Selection and Color Mode Default

Always design in **dark mode by default** using the single absolute base canvas `#14141b`.
Do **not** generate light mode or add a theme toggle unless the user explicitly asks for light mode, or the deliverable is a print file, PDF, or Notion doc. When light mode is requested, use the eye-safe Slate-Mist palette in Section 3 so it preserves the exact calm slate-indigo and steel-blue feel without glaring white contrast.

When updating an existing repository, preserve its established structure and font family unless the user asks for a full overhaul, and clarify before overwriting intentional project-specific tokens.

| Mode | Examples | Density | Variance | Negative Space | Default Chrome |
|---|---|---|---|---|---|
| Showcase and Editorial | Portfolios, product suite landings, case studies, brand sites | 2 / 10 | 8 / 10 | 55% to 80% | Quiet wordmark or 2 to 4 plain links only |
| App and Workspace | SaaS apps, trackers, CRMs, settings, dashboards | 6 / 10 | 6 / 10 | 25% to 40% | Concise top bar or 220px rail only when routes earn it |
| Tool and Instrument | IDEs, debuggers, audio editors, node graphs, spatial maps | 8 / 10 | 7 / 10 | 15% to 30% | Edge-to-edge split panes, >= 50% real working artifact |
| Doc, Deck, and Inline HTML | PDF reports, Notion, slides, inline host renders | 3 / 10 | 7 / 10 | 40% to 70% | Slate-Mist `#e9ebf0` print docs, 16:9 slides, transparent host frame |

Declare four dials before building any new view:
- **Density `1-10`:** Low for breathing room and calm reading; high for instruments and dense tables.
- **Variance `1-10`:** Low for focused utility; high for bold asymmetry and monumental hierarchy.
- **Motion `1-10`:** Low for crisp mechanical feedback; medium for calm reveals or tactile deck physics.
- **Quietness `1-10`:** How aggressively extra labels, counters, buttons, and borders stay stripped away.

## 2. Creative Signature, Silence, and Restraint

Every primary view must commit to **1 or 2** unmistakable moves while keeping everything else quiet. Never retreat into a uniform grid of identical grey bordered cards just to feel safe.

Pick moves that match the chosen mode:
1. **Monumental typography:** Giant tight-tracked display headlines or interactive project lists carrying the viewport on `#14141b`.
2. **Intentional negative space:** Leaving 55% to 80% of the viewport as uninterrupted `#14141b` canvas around one portrait, product, or preview deck.
3. **Asymmetric tension:** Uneven column ratios such as `1.4fr 0.75fr` or staggered hero rhythm rather than equal 3-column clones.
4. **Tactile preview artifact:** One crisp live preview card, stacked deck, or masked editorial portrait showing the real product without dashboard chrome.
5. **Steel Blue 10% focal slab:** Up to one solid `#506384` highlight slab per viewport, flat with zero extra borders or corner lines. Optional secondary `#b0afa6` warm stone action slab for Apps and Tools.
6. **Clean pixel-halftone or domain instrument:** One square-cell SVG accent at `0.35` to `1.0` opacity on quiet views, or a real waveform, timeline, graph, or trace pane on Tool views.
7. **Slashed-zero ratio anchor or hairline telemetry strip:** Reserved strictly for Apps and Tools carrying real live numbers.

Do not stack more than two signature moves on one screen. Restraint keeps the chosen move sharp.

### Copy Silence Test

If the title, image, button, or metric already communicates it, delete the supporting line. Silence beats explanation.

| Delete this filler | Use this instead |
|---|---|
| `Overview` + `Monitor your metrics and activity in real time` | `Overview` |
| `Yoga Dharma` with pipe separator before `Bali, Indonesia` | `Yoga Dharma` with spaced `Bali, Indonesia` |
| `1.8h` + `Updated 2m ago` invented timestamp | `1.8 / 6H` |
| `No team members` + `Invite your team to collaborate.` | `No members` + `Invite` button |
| `ACTIVE`, `Online`, `Live`, `Healthy`, `Operational`, `Connected` | Omit completely |
| Colored status dots or rainbow text on `Next`, `Building`, `Shipped` | Quiet mono ink hierarchy: `--fg` `500` for actionable, `--fg-muted` active, `--fg-subtle` done |
| `01 / 04`, `Showing 3 / 3`, `J K switch app` on calm showcases | Omit unless requested |

### Subtle Art Budget

- **Allowed:** One purposeful focal moment per view, such as a refined masked portrait, tactile stacked UI replicas, square-cell pixel-halftone SVG art, or a live working canvas instrument.
- **Banned:** Colored status dots or rainbow status text on ordinary lifecycle labels; ASCII art, box-drawing wireframes, diagonal hatch patterns, glossy 3D blobs, stock filler photography, corner crosshairs, floating glassmorphism blur, and unprompted neon cyan or electric purple gradients.

## 3. Color System, 60 / 30 / 10 Rule, Typography, and Radii

Use **one absolute dark background `#14141b`** across every mode. Never drift to `#0b0c0e`, `#101015`, or pitch black `#000000` for page canvases, and never use blinding `#ffffff` on light mode.

### 60 / 30 / 10 Distribution

| Share | Role | Dark Default | Light When Requested |
|---|---|---|---|
| 60% | Base canvas | `#14141b` absolute background | `#e9ebf0` soft slate-mist canvas |
| 30% | Secondary surfaces and calm ink | `#1c1c26` card, `#242430` raised, `#2c2c3a` active, `#e8e8e2` text | `#f2f3f6` card, `#dfe2e9` raised, `#d5d9e2` active, `#1c1f2b` text |
| 10% | Focal pop accent | `#506384` solid fill, `#93add4` small highlight and ring | `#445878` solid fill, `#3b4f70` highlight and ring |

Keep Steel Blue `#506384` and `#93add4` near or under 10% of visible area so focal actions and key states genuinely pop without tinting the whole page blue.

### Verified Surface and Text Tokens

| Role | Dark Default | Light Slate-Mist | Contrast Floor |
|---|---|---|---|
| Canvas `--bg` | `#14141b` | `#e9ebf0` | Base viewport |
| Recessed Well `--bg-well` | `#101016` | `#dfe2e9` | Inner preview or code area only |
| Card `--card` | `#1c1c26` | `#f2f3f6` | Secondary module surface |
| Raised `--surface` | `#242430` | `#dfe2e9` | Hover fills and controls |
| Active `--active` | `#2c2c3a` | `#d5d9e2` | Pressed rows and selection |
| Foreground `--fg` | `#e8e8e2` | `#1c1f2b` | `13.7:1+` primary ink |
| Muted `--fg-muted` | `#a2a5b2` | `#4b5266` | `5.5:1+` secondary text |
| Subtle `--fg-subtle` | `#9095a6` | `#575f73` | `4.6:1+` AA metadata |
| Border `--border` | `rgba(255,255,255,0.08)` | `rgba(28,31,43,0.12)` | Outer structural hairline |
| Border Subtle `--border-subtle` | `rgba(255,255,255,0.05)` | `rgba(28,31,43,0.07)` | Inner horizontal row rules |
| Pigment `--pigment` | `#506384` | `#445878` | 10% focal pop slab and active fill |
| Pigment Ink `--pigment-fg` | `#f2f4f8` | `#f2f3f6` | `5.51:1` dark, `6.50:1` light |
| Pigment Muted `--pigment-muted` | `#e3e8f2` | `#dce3ee` | `4.94:1` dark, `5.58:1` light |
| Signal `--signal` | `#93add4` | `#3b4f70` | Strokes, rings, compact CTAs |
| Signal Ink `--signal-fg` | `#0f1016` | `#f2f3f6` | `8.29:1` dark on `#93add4` |
| Signal Soft `--signal-soft` | `rgba(147,173,212,0.14)` | `rgba(68,88,120,0.12)` | Quiet selection tint |
| Stone `--stone` | `#b0afa6` | `#d8d6cc` | Optional secondary slab, `#111016` / `#1c1f2b` ink |
| Ring `--ring` | `#93add4` | `#3b4f70` | `2px` keyboard focus ring |
| OK / Warn / Err | `#86bf96` / `#ddb978` / `#e28d82` | `#2f6b45` / `#855e18` / `#a84136` | Urgent failures, warnings, and real numeric deltas only, never routine row statuses |
| Track Cycle 1-6 | `#93add4` `#86bf96` `#ddb978` `#c49ba6` `#9aa4b2` `#b0afa6` | darkened AA siblings | Data series only |

Always use `#e3e8f2` or `#f2f4f8` on `#506384` slabs, `#0f1016` on `#93add4` buttons, and `#a2a5b2` / `#9095a6` for readable dark secondary copy. Never drop contrast to `#7a7a7c` or MD3 `on-primary-container`.

### Typography

- **Primary UI and Prose:** `IBM Plex Sans`, fallback `system-ui, sans-serif`.
- **Data, Code, and Timers:** `IBM Plex Mono`, fallback `ui-monospace, Menlo, monospace`, with `font-variant-numeric: tabular-nums slashed-zero`. Keep `11px` to `12px` editorial meta and table headers in `IBM Plex Sans`, reserving `IBM Plex Mono` for genuinely technical or numeric values.
- **Scale:**
  - Meta and Table Header: `11px` to `12px`, `1.3` line height.
  - Labels: `12px` sentence-case.
  - Body: `13px` to `14px` in Apps and Tools, `15px` to `16px` in Showcase and Editorial, `1.45` to `1.6` line height.
  - Titles and Headings: `15px` card, `18px` to `24px` section, `-0.02em` tracking.
  - Display Figures in Tools: `22px` to `clamp(28px, 5vw, 44px)` mono.
  - Monumental Showcase Type: `clamp(2.25rem, 6.2vw, 6.25rem)`, weight `400` to `500`, `0.98` to `1.04` line height, `-0.045em` tracking.
- **Readable Type Floor:** `11px` minimum for outer UI copy, labels, SVG text, chips, and buttons. Intentionally scaled mini preview thumbnails may use smaller internal proportions.

### Consistent Small-Soft Radii, Borders, and Elevation

Keep corners consistently small yet softly rounded across **every** mode. Never jump between sharp `0px` to `2px` cards, puffy `24px` cards, and pill buttons on the same system.

| Element | Radius | Tailwind Class |
|---|---|---|
| Micro indicators, bar cells, pixel-halftone units | `2px` | `rounded-[2px]` |
| Buttons, inputs, selects, chips, tags, inner wells | `6px` | `rounded-[6px]` |
| Cards, panels, focal slabs, media and preview frames | `8px` | `rounded-[8px]` |
| Floating dialogs, popovers, dropdown menus | `10px` | `rounded-[10px]` |
| Circular icon-only indicators or avatars when needed | `9999px` | `rounded-[9999px]` |

- **One-border-layer cap:** Never nest bordered boxes inside bordered cards or panes. Separate outer regions with one `1px` `--border` hairline and use borderless `--bg-well` tonal fills, whitespace, or single horizontal `--border-subtle` dividers inside cards and dialogs.
- **Elevation:** Static panels use `box-shadow: none`; floating overlays and optional tactile card stacks may use `0 18px 36px -18px rgba(0, 0, 0, 0.72)` dark or `0 14px 28px -16px rgba(28, 31, 43, 0.18)` light.

## 4. Mode-Specific Layout Rules

### 4A. Showcase and Editorial

- Start from content, never an app shell. Keep the canvas `#14141b` open and quiet so 55% to 80% empty space frames one focal object, portrait, or monumental list.
- Use a generous editorial portrait frame rather than a tiny avatar, and vary internal preview composition across adjacent project cards such as horizontal timer bar, full-width ledger list, and compact balance summary.
- Inner preview frames inside bordered cards use tonal `--bg-well` fill with zero border.
- When stacking floating dark preview cards on `#14141b`, lift back cards to `#1c1c26` / `#242430` with subtle `rgba(255,255,255,0.06)` edges so depth stays readable.
- **Do NOT inject:** left sidebars, breadcrumb bars, `Cmd+K` search bars, filter chip bars, route counts, pagination counters, keyboard hint chips, fake dashboards, invented widgets, or token-comparison strips unless requested.
- Prioritize touch and pointer alike with `44px` minimum tap targets on phones instead of hover-only traps.

### 4B. App and Workspace

- Use a concise `48px` top bar or collapsible `220px` left rail only when navigation warrants it. Collapse mobile `390px` cleanly with a single-row `h-11` header and bottom tab bar max 5 routes.
- Break uniform KPI rows with asymmetric splits or one hairline telemetry strip plus one focused `#506384` slab staying within the 10% accent budget.
- Scroll tables inside `overflow-x-auto` containers or stack into compact cards below `640px` without clipping trailing columns. Keep IDs, dates, ratios, and currency on `whitespace-nowrap`.

### 4C. Tool and Instrument

Apply strictly when the product IS a dense tool, IDE, debugger, console, or spatial map:
- **Bottom-Dock Instrument:** Wide top canvas above split control deck and inspector using `lg:grid-cols-[minmax(0,1fr)_340px]`. Align bottom pane heights tightly to content instead of leaving hollow slabs, and render waveforms as dense peak bars or smooth DPR canvas curves.
- **Spatial or Node Canvas:** Interactive SVG or canvas occupying >= 55% open center with compact corner `.overlay` inspectors; stack vertically as scrollable cards below `1024px`.
- **Split Timeline and Diff IDE:** Slim `44px` icon rail beside wide top timeline over split diff and detail panes without bottom clipping at `1280x800`.
- **Dense Workspace Table:** `220px` rail, `48px` breadcrumb bar with one search input, sortable paginated table.
- Lock desktop split shells with `lg:h-screen lg:overflow-hidden` only when internal panes scroll via `min-h-0 flex-1 overflow-y-auto`. Never put raw `overflow: hidden` on `html` or `body`.

### 4D. Inline Host HTML Visuals

Inside host-themed inline renderers such as T3 Code `html_render`, keep `html`, `body`, and the outer wrapper transparent with zero outer frame or banner title. Inherit neutral host `:root` colors and fonts, apply `#506384` / `#93add4` sparingly for the 10% focal cue, keep `6px` to `8px` radii, avoid generic 4-cell KPI grids, and wrap wide tables or SVGs in `overflow-x: auto`.

## 5. Quality Floor and Technical QA

- **Color mode and Stitch safety:** Set `color-scheme` to match active mode. Ignore injected MD3 color keys, `on-primary-container`, `rounded-xl` / `rounded-full` alias overrides, and `Material+Symbols+Outlined` icon fonts. Use explicit `rounded-[6px]`, `rounded-[8px]`, `rounded-[10px]`, inline `16x16` `stroke="currentColor"` SVGs, and `html { font-size: 16px; }`.
- **Contrast and accessibility:** Verify `4.5:1+` contrast on body, labels, and active controls; dimmed unfocused rows in monumental showcase hover lists are exempt so active-to-inactive contrast stays bold. Add visible `2px` `--ring` `:focus-visible` outlines, `aria-label` on icon-only controls, `aria-expanded` and `Escape` close on popovers, `aria-current` on active tabs, and `44px` mobile touch targets.
- **No broken native chrome:** Avoid raw `<select>`, white `<input type="number">` spinners, and unstyled `<input type="date">` icons; use custom `.overlay` listboxes, `inputmode="decimal"`, and token-styled `<input type="range">` tracks. Style thin scrollbars to match the active surface.
- **No dead UI or fake framing:** Every visible control, tab, and link must work with real state or destinations. Zero `href="#"`, zero fake phone or laptop bezels unless requested, zero `setTimeout` label resets, zero `user-select: none` on body or code blocks.
- **Motion:** Default to `120ms cubic-bezier(0.2, 0, 0, 1)` and `100ms scale(0.98)` on compact triggers only. Calm entrance motion is welcome on Showcases behind `prefers-reduced-motion: reduce`.
- **Copy, separators, and names:** Zero `|` pipe characters and zero decorative status dots anywhere in UI copy, headers, rows, badges, or labels. Use whitespace gap, line breaks, commas, or plain words like `in`, `from`, and `to` between titles, locations, and numeric ranges. Zero emojis, em dashes, en dashes, ASCII `->`, Unicode `→`, or parentheses in prose, UI labels, titles, or dynamic JS strings. Ban cliché names: `Kestrel`, `Northstar`, `Vespera`, `Meridian`, `Halcyon`, `Helios`, `Nexus`, `Apex`, `Aether`, `Orion`, `Vanguard`, `Nebula`, `Elena Vance`, `M. Vance`, `S. Patel`, `A. Chen`.
- **Responsive check:** Test desktop `1280px` and mobile `390px` viewports with zero horizontal overflow, zero clipped labels, and real touch usability.

## 6. Dual-Axis Pre-Output Scorecard

Score every design out of 10 across both axes. Never trade boldness for safety or safety for clutter.

| Axis | Points | Pass Check |
|---|---|---|
| Domain Fit and Restraint | 5 | Correct mode chosen; `#14141b` base respected; 60 / 30 / 10 pop kept restrained; 1 or 2 clear creative signature moves; zero invented chrome on showcases; zero uniform card grids |
| Anti-Slop Craft and QA | 5 | Verified dark or requested light contrast; consistent `6px` / `8px` / `10px` radii; zero `|` pipes, status dots, or rainbow statuses; one-border cap; zero overflow at `1280px` and `390px`; zero banned copy, blur slop, native glitches, or dead controls |

A screen passes only when **both** axes score `4 / 5` or higher and total `9 / 10` or higher.

## 7. Quick Start Tokens and Control CSS

```css
/* Default Dark - 60% #14141b / 30% slate surfaces / 10% #506384 pop */
:root {
  color-scheme: dark;
  --bg: #14141b;
  --bg-well: #101016;
  --card: #1c1c26;
  --surface: #242430;
  --active: #2c2c3a;
  --border: rgba(255, 255, 255, 0.08);
  --border-subtle: rgba(255, 255, 255, 0.05);
  --fg: #e8e8e2;
  --fg-muted: #a2a5b2;
  --fg-subtle: #9095a6;
  --pigment: #506384;
  --pigment-fg: #f2f4f8;
  --pigment-muted: #e3e8f2;
  --signal: #93add4;
  --signal-fg: #0f1016;
  --signal-soft: rgba(147, 173, 212, 0.14);
  --stone: #b0afa6;
  --stone-fg: #111016;
  --ring: #93add4;
  --ok: #86bf96;
  --warn: #ddb978;
  --err: #e28d82;
  --radius-control: 6px;
  --radius-card: 8px;
  --radius-overlay: 10px;
  --scrollbar-thumb: rgba(232, 232, 226, 0.18);
  --scrollbar-track: transparent;
}

/* Light Mode - Only When Explicitly Requested or Print Docs */
[data-theme="light"] {
  color-scheme: light;
  --bg: #e9ebf0;
  --bg-well: #dfe2e9;
  --card: #f2f3f6;
  --surface: #dfe2e9;
  --active: #d5d9e2;
  --border: rgba(28, 31, 43, 0.12);
  --border-subtle: rgba(28, 31, 43, 0.07);
  --fg: #1c1f2b;
  --fg-muted: #4b5266;
  --fg-subtle: #575f73;
  --pigment: #445878;
  --pigment-fg: #f2f3f6;
  --pigment-muted: #dce3ee;
  --signal: #3b4f70;
  --signal-fg: #f2f3f6;
  --signal-soft: rgba(68, 88, 120, 0.12);
  --stone: #d8d6cc;
  --stone-fg: #1c1f2b;
  --ring: #3b4f70;
  --ok: #2f6b45;
  --warn: #855e18;
  --err: #a84136;
  --scrollbar-thumb: rgba(28, 31, 43, 0.22);
  --scrollbar-track: transparent;
}

/* Thin token scrollbars */
* {
  scrollbar-width: thin;
  scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);
}
*::-webkit-scrollbar { width: 8px; height: 8px; }
*::-webkit-scrollbar-track { background: var(--scrollbar-track); }
*::-webkit-scrollbar-thumb {
  background-color: var(--scrollbar-thumb);
  border-radius: 9999px;
  border: 2px solid transparent;
  background-clip: content-box;
}

/* Focus ring */
:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }

/* Token-styled range track - update --pct inline on load and input */
input[type="range"] {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 16px;
  background: transparent;
  cursor: pointer;
}
input[type="range"]::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(to right, var(--pigment) var(--pct, 50%), var(--active) var(--pct, 50%));
}
input[type="range"]::-moz-range-track {
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(to right, var(--pigment) var(--pct, 50%), var(--active) var(--pct, 50%));
}
input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 14px;
  height: 14px;
  margin-top: -5px;
  border-radius: 9999px;
  background: var(--fg);
  border: 0;
}
input[type="range"]::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 9999px;
  background: var(--fg);
  border: 0;
}
```
