# Builders

All builders live in `scripts/diagram-kit.mjs` and return an SVG string. Coordinates are SVG pixels at 1×
(the PNG is 2×). `x`, `y` of a box are its top-left corner unless a builder says otherwise. A line is a list of
points `[[x, y], …]`; segment `n` runs from point `n` to point `n + 1`. A label is centred on segment `labelSeg`
(default 0). `\n` breaks a line only where [Line breaks](#line-breaks) says so.

Colours: blue boxes are this system; green square-cornered boxes are external systems; grey is a database or a
note. Shared helpers: `C` (colours), `FONT`, `esc`, `textLines(x, y, label, size, color, weight)`, `svg(W, H, body)`,
and `side(box, 'l' | 'r' | 't' | 'b', off = 0)` → the point on that side's centre, shifted by `off` along it. A
"box" for `side` is `{ l, r, t, b, cx, cy }`; `domainModel` and `stateMachine` pass these to your `pts` functions.

## Sizing labels

A label's white box is `13 × (characters in its longest line) + 12` px wide (`+ 10` in `swimlane`) and `17 × lines + 6` px tall (single-line
labels in `swimlane`, `domainModel` and `sequence` are 20 or 18 px tall). Arrowheads are about 13 px long. So a
labelled straight line between two boxes needs a gap of at least the label width + 2 × 13 px + some air: about
**label width + 40 px**. A 4-character label (64 px) needs roughly a 105 px gap; 90 px is too tight.

## Line breaks

`\n` wraps correctly (the text and its white box both grow) in:

- box and node labels: `swimlane` nodes and `pain`, `vmodel` boxes, `context` title / names / labels,
  `domainModel` entity names, `stateMachine` nodes, `sequence` participant names, `blockDiagram` nodes;
- edge labels in `context`, `stateMachine` and `blockDiagram`.

It **breaks the figure** elsewhere — do not use it there; shorten the text instead:

- edge labels in `swimlane` and `domainModel`, and `sequence` messages: the text wraps but the white box stays one
  line high (the message line runs through the second line);
- `sequence` self-call text and `alt` / `else` conditions, group titles, entity attributes, legend texts: drawn on
  one line, `\n` shows as a space.

## swimlane

`swimlane({ lanes, cols, nodes, edges })` — size is computed.

- `lanes`: lane titles, top to bottom.
- `cols`: number of columns (150 px each, after a 110 px lane header).
- `nodes`: `{ id, lane, col, label, pain? }` — `lane` 0-based, `col` 1-based; box 124×48 centred in the cell;
  `pain` is a red note under the box.
- `edges`: `{ from, to, route?, label?, labelSeg?, dashed? }` — `route: 'hv'` goes horizontal then vertical,
  `'vh'` vertical then horizontal, omitted is straight.

Copy: `brd-as-is`, `brd-to-be`.

## vmodel

`vmodel({ left, right, pairLabel, footLeft, footRight } = {})` — fixed 1100×400.

- `left`, `right`: four labels each, top to bottom (documents; their tests).
- `pairLabel`: text on the dashed pairing lines (first three levels). `footLeft`, `footRight`: captions.
- All default to the spec-series text.

Copy: `v-model`.

## context

`context({ title, left, right, legend })` — width 1000, height from the longer side.

- `title`: the system in the centre.
- `left`, `right`: `{ name, label, kind?, both? }` — `kind: 'system'` draws a green external system, otherwise a
  rounded person box; `both: true` puts arrowheads on both ends; `label` is the exchange.
- `legend`: `{ left, right }` captions under each side; defaults are 人員（圓角） / 外部系統（方角）.

Copy: `srs-context`.

## domainModel

`domainModel({ W, H, entities, links, legend })`

- `entities`: `{ id, x, y, name, attrs, w?, src? }` — `w` defaults to 210, height follows `attrs`;
  `src: 'erp'` draws it green as data owned by an external system.
- `links`: `{ pts: (B) => points, m1?, m2?, label?, labelSeg?, labelDy? }` — `B[id]` is each entity's box; build
  endpoints with `side(B.x, …)`. `m1`/`m2` are multiplicities drawn near the first and last point. No arrowheads.
- `legend`: `true` for the default texts, or `{ note, own, external }` to replace any of them; omit for none.

Copy: `sa-domain`.

## stateMachine

`stateMachine({ W, H, nodes, group, edges })`

- `nodes`: `{ id, x, y, label, terminal?, dashed? }` — 170×54 rounded box at top-left `x, y`; `terminal` draws a
  thick border (final state); `dashed` marks an undecided state. `{ id, start: true, x, y }` is the start dot,
  centred at `x, y`.
- `group`: optional dashed region `{ x, y, w, h, label }` behind the nodes.
- `edges`: `{ pts: (P) => points, label?, labelSeg?, dx?, dy?, dashed? }` — `P[id]` is each node's box; `dx`/`dy`
  nudge the label.

Copy: `sa-state`.

## sequence

`sequence({ W, parts, steps })` — height grows with the steps.

- `parts`: `{ id, name, x, kind? }` — `x` is the lifeline's centre; `kind: 'system'` draws an external system.
- `steps`, in order:
  - `{ from, to, text, reply? }` — a message; `reply` is dashed; `from === to` is a self-call.
  - `{ alt: '［condition］' }` opens a frame, `{ else: '［condition］' }` adds a section, `{ end: true }` closes it.
  - `{ pad: n }` adds `n` px of space: use 18 after `alt`/`else` and 14 after `end` so labels do not collide.

Copy: `sa-sequence` (no pads), `sd-runtime` (with pads, the current practice).

## blockDiagram

`blockDiagram({ W, H, groups, nodes, edges, legend })`

- `groups`: `{ x, y, w, h, label }` dashed containers, drawn first.
- `nodes`: `{ x, y, w, h, label, kind?, size? }` — `kind: 'ext'` green external system, `'db'` a cylinder,
  otherwise a blue component; `size` is the font size (default 14).
- `edges`: `{ pts, label?, labelSeg? }` — `pts` are literal points; every edge has an arrowhead at its end.
- `legend`: `true` for the default texts, or `{ own, external, db, arrows }` to replace any of them; omit for none.

Copy: `sd-components` (it computes column positions in a closure so rows stay aligned).
