# Document diagrams: hand-placed SVG rendered to PNG, saved as a skill

Short design (small change). Owner decisions from the 2026-12-04 conversation are marked **owner**; the rest are
my calls, marked **call**.

## Intent

The diagrams drawn for the spec-document series on Confluence (BRD/SRS/SA/SD: swimlane flows, V-model, context,
domain model, state machine, sequence, component view) are hand-placed SVG, screenshotted to PNG by headless Chrome.
The owner is satisfied with how all of them look (**owner**). Today that method exists only as one script in
`~/spec-doc-series/render.mjs` and a project-scoped memory, so a session in any other directory does not know it
exists, and the pitfalls already hit would be hit again. Save it as a skill so any session can draw diagrams that
look the same (**owner**: save it).

## Goals

- Any session, in any directory, can draw a new diagram of the seven kinds with the same look, without touching
  existing diagrams.
- The nine existing diagrams re-render **pixel-identical** from the new layout. This, not eyeballing, is what proves
  the look was kept.
- The judgment is written down: when a picture beats a table or a list, which builder fits which content, how to
  check the PNG, how to put it on Confluence.
- The pitfalls already hit are written down (see Design).
- Runs on any Mac with Chrome and a `playwright-core` install (**call**).

## Non-goals and anti-goals

- No automatic layout (approach C). Losing manual control of where lines turn would lose what the owner likes and
  what Mermaid cannot do.
- No new visual style, no new diagram kinds in this change.
- Not a replacement for the UX flow POC's Mermaid diagrams: those are edited live in discussion; these are final
  figures for documents.
- Never draw flows or aligned columns as text in a document (CJK glyph widths drift in Confluence's code font).

## Approaches

| Approach | Trade-off | Picked |
|---|---|---|
| A. Skill holds only the procedure; points at the existing script | Fastest; builders stay tangled with the nine diagrams, so a new diagram means editing next to old ones | no |
| B. Builders become a shared kit inside the skill; each diagram is its own description file; the nine become examples | More work up front; new diagrams never touch old ones; look preserved is verifiable | **owner: yes** |
| C. Automatic layout from nodes + edges | Loses manual line routing, the reason for the method | no |

## Design

Location (**call**): `claude-code-kit/skills/document-diagrams/` (the personal general kit; the method has nothing
company-specific). Symlinked from `~/.claude/skills/` like its siblings.

```
skills/document-diagrams/
  SKILL.md                     when to draw, builder per content, workflow, checks, pitfalls, Confluence embed
  references/builders.md       each builder's input shape, coordinate conventions, which example to copy
  scripts/diagram-kit.mjs      the builders: swimlane, vmodel, context, domainModel, stateMachine, sequence,
                               blockDiagram, plus shared helpers (text lines, svg wrapper, arrow marker, side())
  scripts/render.mjs           PLAYWRIGHT_CORE=<dir> node render.mjs <diagrams file> <out dir> [name...]
  examples/spec-doc-series.diagrams.mjs   the nine existing diagrams as descriptions
```

- A diagrams file imports the kit and exports a list of `{ name, svg }`. `render.mjs` loads it, screenshots each SVG
  at device scale 2, writes `<name>.png`. Optional names render a subset.
- `PLAYWRIGHT_CORE` replaces the hard-coded path, the same way narrated-web-video-maker and os-screen-capture do it;
  a missing value stops with a message naming the variable (**call**).
- Font stays `"PingFang TC","Hiragino Sans GB",sans-serif`; SKILL.md notes it is Mac-first (**call**).

SKILL.md content:

- When: a flow, order of calls, state change, entity relation, component layout or system boundary goes into a
  Confluence page, Jira ticket or document. Mappings (A → B) go in tables; plain lists may stay in code blocks.
- Builder per content: steps across roles → swimlane; documents paired with tests → vmodel; system and outside
  parties → context; entities and relations → domainModel; states and transitions → stateMachine; who calls whom in
  what order → sequence; components, groups, stores, external systems → blockDiagram.
- Workflow: copy the nearest example → place boxes on a grid → route each line segment by segment → render to a
  scratch dir → **read every PNG back and look** → fix → upload as page attachments → embed with
  `<ac:image ac:width="900"><ri:attachment ri:filename="…"/></ac:image>`.
- Checks on each PNG: no label over a line end or another label, no label's white backing hiding a frame or line,
  nothing clipped at the edge, legend matches the colours used, every arrow points the right way.
- Pitfalls already hit: text diagrams drift with CJK; sequence `alt`/`else` labels collide with the next message
  without a `{ pad: n }` step; a label backing rectangle covering a frame border; labels on the wrong segment of a
  bent line (`labelSeg`).

## Verification

1. Render the nine diagrams with the current script into dir A and with the new kit into dir B.
2. Compare every pair: byte-identical, or failing that, pixel-identical via a canvas diff. Any differing pixel fails
   the change.
3. One fresh subagent (read-write executor, not general-purpose), given only the skill, draws one new small diagram
   for a made-up case. Pass: it uses the kit, reads its PNG back, and the PNG passes the checks above. One rep, since
   the question is whether the docs suffice, not a rate (**call**).

## Left to the builder

- Exact helper names inside the kit, and whether `side()` lives in the kit or the examples file.
- Wording of SKILL.md and builders.md, within the content above.

## After

- `~/spec-doc-series/render.mjs` stays as it is (not deleted) (**call**); the project memory is updated to point at
  the skill.
- Nothing is committed or pushed until the owner says so (**call**).
