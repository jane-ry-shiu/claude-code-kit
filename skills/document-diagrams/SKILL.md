---
name: document-diagrams
description: "Use when a flow, a state change, an entity relation, an order of calls, a component layout or a system boundary goes into a Confluence page, a Jira ticket or a document as a finished figure — swimlane, V-model, context, domain model, state machine, sequence or component diagram — and whenever you are about to draw one as text in a code block. Not for diagrams edited live in a discussion tool (Mermaid in the UX flow POC), and not for annotated screenshots."
---

# Document Diagrams

## Overview

A figure in a document is read without you there. It must look the same in every viewer, CJK text must line up,
and lines must turn where the reader expects them to. Automatic layout (Mermaid, Graphviz) decides where boxes sit
and where lines bend; this skill does not. Every box gets a coordinate, every line is a list of segments, and a
builder turns that into SVG that headless Chrome screenshots to PNG at 2× scale.

**Never draw flows or aligned columns as text.** CJK glyphs and box-drawing characters are not one fixed width in
Confluence's code font, so columns drift. Mappings (A → B, field ↔ rule) go in tables; a plain list may stay in a
code block.

## Which builder

| The content | Builder | Example to copy |
|---|---|---|
| Steps passed between roles or departments | `swimlane` | `brd-as-is`, `brd-to-be` |
| Documents paired with the tests that check them | `vmodel` | `v-model` |
| The system, the people using it, the systems around it | `context` | `srs-context` |
| Entities, their attributes and multiplicities | `domainModel` | `sa-domain` |
| States and the events that move between them | `stateMachine` | `sa-state` |
| Who calls whom, in what order, with alternatives | `sequence` | `sa-sequence`, `sd-runtime` |
| Components, groups, databases, external systems | `blockDiagram` | `sd-components` |

Input fields and coordinate conventions per builder: [references/builders.md](references/builders.md).
All examples live in `examples/spec-doc-series.diagrams.mjs`.

## Workflow

1. Write a diagrams file of your own in the scratch dir (never edit the kit or the examples to draw a new figure).
   It imports the builders from this skill's `scripts/diagram-kit.mjs` by absolute path and default-exports
   `[{ name, svg }]`. Start from the nearest example.
2. Place boxes on a grid: shared x for a column, shared y for a row. Leave room for labels between boxes: size
   the gaps with the label-width rule in [references/builders.md](references/builders.md#sizing-labels).
3. Route each line segment by segment. Decide which side a line leaves and enters, and put its label on the
   segment with the most free space (`labelSeg`).
4. Render:
   `PLAYWRIGHT_CORE=<dir> node scripts/render.mjs <diagrams file> <out dir> [name...]`
   (run from this skill's folder; give the diagrams file and the out dir as **absolute paths**, because relative
   paths resolve against this folder; `PLAYWRIGHT_CORE` is a directory whose `node_modules` has `playwright-core`;
   Chrome must be installed). Pass names to re-render only some diagrams.
   No `PLAYWRIGHT_CORE` known? Look shallowly, in bash:
   `ls -d ~/*/node_modules/playwright-core ~/*/*/node_modules/playwright-core 2>/dev/null` and use the parent of
   `node_modules`. Do not search all of `~` recursively; it can exceed the command timeout.
5. **Read every PNG back with the Read tool and look at it** against the checks below. Fix and re-render until
   all pass. Do not upload a PNG you have not looked at.
6. Put it in the document: upload the PNGs as page attachments (the confluence skill's attachment upload), then
   embed `<ac:image ac:width="900"><ri:attachment ri:filename="<name>.png"/></ac:image>`.

## Checks on every PNG

- No label sits over an arrowhead, a line end, or another label.
- No label's white backing hides a frame border, a group border or another line.
- Nothing is clipped at the image edge; `W`/`H` leave margin on every side.
- Every arrow points the way the text says the call or flow goes.
- Where the builder draws a legend, it describes exactly the colours and shapes used. `stateMachine` and
  `sequence` draw none: say in the caption or the text what a thick border (final state), a dashed box (undecided)
  or a green box (external system) means.
- Long labels are wrapped with `\n` only where builders.md's Line breaks section allows it; elsewhere shortened.

## Pitfalls already hit

| Symptom | Cause | Fix |
|---|---|---|
| Columns of a text diagram drift apart | CJK width in the code font | Draw it with a builder |
| An `alt`/`else` label overlaps the next message | The frame label and the message share one row | Add `{ pad: 18 }` after `alt`/`else`, `{ pad: 14 }` after `end` |
| A label's white box covers a frame border | Label centred on a segment that runs along the border | Move it with `labelSeg`, `dx`/`dy`, or shift the segment |
| A label sits on the wrong part of a bent line | Default `labelSeg` is the first segment | Set `labelSeg` to the segment with free space |
| A Latin-only label box looks too wide | Label width is estimated as 13 px per character (CJK width) | Accept it, or wrap the text |
| A line ends inside a box | Endpoint not on the box edge | Use `side(box, 'l'|'r'|'t'|'b', off)` for endpoints |

## Fonts

Text uses `"PingFang TC","Hiragino Sans GB",sans-serif`: macOS fonts. On another OS the fallback font changes the
glyph widths, so re-check every PNG.

## Tests

`node --test scripts/tests/` — the examples must equal the golden SVGs in `scripts/tests/golden/`. A change to a
builder that changes a golden is a visual change to published figures: do not update goldens to make it pass.
