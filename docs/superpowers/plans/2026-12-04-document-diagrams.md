# Document diagrams skill — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `document-diagrams` skill whose builder kit reproduces the nine spec-series diagrams pixel-identically and lets any session draw new ones the same way.

**Architecture:** The builders from `~/spec-doc-series/render.mjs` move into `scripts/diagram-kit.mjs` (pure functions returning SVG strings, case-specific legend/caption text lifted into parameters whose defaults are today's text). Each diagram set is a `*.diagrams.mjs` file exporting `[{ name, svg }]`. `scripts/render.mjs` screenshots each SVG with headless Chrome at device scale 2. Equality is proven twice: SVG strings against golden files (fast, in `node:test`), PNG bytes against the old script's output (once, end to end).

**Tech Stack:** Node 20 ESM, `node:test`, playwright-core via `PLAYWRIGHT_CORE`, system Chrome (`channel: 'chrome'`).

**Spec:** `docs/superpowers/specs/2026-12-04-document-diagrams-design.md`

Paths are relative to `skills/document-diagrams/` in `~/claude-code-kit` unless absolute.
Test command: `cd ~/claude-code-kit/skills/document-diagrams && node --test scripts/tests/`
Old script (read-only source of truth): `/Users/jane/spec-doc-series/render.mjs`.
`PLAYWRIGHT_CORE=/Users/jane/vivotek/webtech-monorepo-org` on this machine.
Scratch: `/private/tmp/claude-501/-Users-jane-vivotek-ux-flow-poc/b8a80031-eb5a-4f7f-88e3-806a2635b14b/scratchpad/diagrams-golden/` (old PNGs + SVGs).

## Global Constraints

- The nine diagrams must re-render pixel-identical; any differing pixel fails the change.
- No automatic layout; no new diagram kinds; no visual changes.
- Font stays `"PingFang TC","Hiragino Sans GB",sans-serif`; screenshots at `deviceScaleFactor: 2`, `channel: 'chrome'`, headless.
- `PLAYWRIGHT_CORE` replaces the hard-coded require path; missing or wrong value stops with a message naming `PLAYWRIGHT_CORE`.
- `~/spec-doc-series/render.mjs` is not modified or deleted.
- No commits, no push: the owner commits only when asked.
- SKILL.md and references are English (owner's file-language rule); diagram text in examples stays as is (Traditional Chinese).

## Review Focus

1. A diagrams file whose default export is not an array of `{ name: string, svg: string }` → stop naming the file and the bad entry, before launching Chrome. (Task 3 test)
2. A name filter naming a diagram that does not exist → stop listing the available names. (Task 3 test)
3. Two entries with the same name → stop naming the duplicate (one would silently overwrite the other). (Task 3 test)
4. Label text with `&` or `<` (e.g. "R&D", "<50 字") → drawn literally, not broken SVG. (Task 2 test)
5. Output directory that does not exist yet → created, not a crash. (Task 3 test)

---

### Task 1: Golden capture from the old script

**Files:**
- Create: `scripts/tests/golden/<name>.svg` × 9 (`brd-as-is`, `brd-to-be`, `v-model`, `srs-context`, `sa-domain`, `sa-state`, `sa-sequence`, `sd-components`, `sd-runtime`)
- Scratch only: golden PNGs in the scratch dir above

**Interfaces:**
- Produces: golden SVG files whose content is exactly the markup string the old script passes to `page.setContent` (the `markup` value, not the wrapping `<html>`), no trailing newline.

- [ ] **Step 1:** Copy the old script to the scratch dir as `dump.mjs`; change only its final loop to also `writeFileSync(OUT + name.replace('.png', '.svg'), markup)`. Do not touch anything above the loop.
- [ ] **Step 2:** Run `node dump.mjs <scratch>/diagrams-golden/` (the old script's own require path still works on this machine). Expected: 9 `wrote …png` lines, 9 `.png` + 9 `.svg` files.
- [ ] **Step 3:** Copy the 9 `.svg` into `scripts/tests/golden/`. Verify: `ls scripts/tests/golden | wc -l` → `9`.

### Task 2: Builder kit + examples file, proven equal to golden

**Files:**
- Create: `scripts/diagram-kit.mjs`
- Create: `examples/spec-doc-series.diagrams.mjs`
- Test: `scripts/tests/kit.test.mjs`

**Interfaces:**
- Produces from `scripts/diagram-kit.mjs` (all return SVG strings unless noted):
  - `C`, `FONT`, `esc(s)`, `textLines(x, y, label, size?, color?, weight?)`, `svg(W, H, body)`, `side(box, 'l'|'r'|'t'|'b', off?) → [x, y]`
  - `swimlane({ lanes, cols, nodes, edges })`
  - `vmodel({ left?, right?, pairLabel?, footLeft?, footRight? } = {})` — defaults are today's arrays and texts (`'作為驗收依據'`, `'左側：文件，由上往下寫'`, `'右側：測試，由下往上做'`)
  - `context({ title, left, right, legend? })` — `legend` default `{ left: '人員（圓角）', right: '外部系統（方角）' }`
  - `domainModel({ W, H, entities, links, legend })` — `legend: true` keeps today's three texts; an object `{ note, own, external }` overrides them
  - `stateMachine({ W, H, nodes, group, edges })`
  - `sequence({ W, parts, steps })` — steps include `{ pad: n }`, `{ alt }`, `{ else }`, `{ end: true }`
  - `blockDiagram({ W, H, groups, nodes, edges, legend })` — `legend: true` keeps today's items; an object `{ own, external, db, arrows }` overrides texts
- Produces from the examples file: `export default [{ name: 'brd-as-is', svg }, …]` in the old output order.

- [ ] **Step 1: Write the failing tests** in `kit.test.mjs`:
  - `each example diagram equals its golden SVG` — for every entry, `assert.equal(entry.svg, readFileSync(golden/<name>.svg, 'utf8'))`; also assert the names equal the 9 golden names in order.
  - `label text with & and < is escaped` — `textLines(0, 0, 'R&D <50 字')` contains `R&amp;D &lt;50 字`.
  - `vmodel and legends accept custom text` — `vmodel({ pairLabel: 'X驗' })` contains `X驗` and not `作為驗收依據`; `blockDiagram({ …minimal, legend: { own: 'OWN' } })` contains `OWN`.
- [ ] **Step 2:** Run the test command. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement the kit by moving the builder bodies verbatim; the only edits are lifting hard-coded legend/caption strings into parameters with the defaults above, and `export`. Move each diagram definition into the examples file verbatim, importing from `../scripts/diagram-kit.mjs`.
- [ ] **Step 4:** Run the test command. Expected: all pass. A golden mismatch means a body was not moved verbatim — diff the strings, do not edit golden files.

### Task 3: Render CLI, proven byte-equal to the old PNGs

**Files:**
- Create: `scripts/render.mjs`
- Test: `scripts/tests/render.test.mjs`

**Interfaces:**
- Consumes: a diagrams file's default export (Task 2 shape).
- Produces, exported from `scripts/render.mjs` (CLI runs only when it is the entry module):
  - `validateDiagrams(list, file) → list` — throws naming `file` and the bad index/name for non-array, non-string `name`/`svg`, or a duplicate name.
  - `selectDiagrams(list, names) → list` — empty `names` returns all; an unknown name throws listing available names.
  - `loadChromium(env) → chromium` — throws a message containing `PLAYWRIGHT_CORE` when unset or when `playwright-core` cannot be required from it.
- CLI: `PLAYWRIGHT_CORE=<dir> node scripts/render.mjs <diagrams file> <out dir> [name...]` → creates out dir (recursive), writes `<name>.png` per diagram, prints `wrote <path>` each.

- [ ] **Step 1: Write the failing tests:** `rejects a non-array export`, `rejects an entry without svg` (message contains the file path and `#1`), `rejects a duplicate name` (contains the name), `unknown name lists the available ones`, `empty filter keeps all`, `missing PLAYWRIGHT_CORE is named` (`loadChromium({})` throws `/PLAYWRIGHT_CORE/`), `wrong PLAYWRIGHT_CORE is named` (`loadChromium({ PLAYWRIGHT_CORE: tmpdir() })` throws `/PLAYWRIGHT_CORE/`).
- [ ] **Step 2:** Run the test command. Expected: FAIL.
- [ ] **Step 3:** Implement. Page content is `<html><body style="margin:0;background:#fff">${svg}</body></html>`, screenshot via `page.locator('svg').screenshot`, same as the old script.
- [ ] **Step 4:** Run the test command. Expected: all pass.
- [ ] **Step 5: End-to-end equality.** Run `PLAYWRIGHT_CORE=/Users/jane/vivotek/webtech-monorepo-org node scripts/render.mjs examples/spec-doc-series.diagrams.mjs <scratch>/diagrams-new/` (a dir that does not exist yet), then `for f in <scratch>/diagrams-golden/*.png; do cmp "$f" "<scratch>/diagrams-new/$(basename $f)" && echo same $(basename $f); done`. Expected: 9 `same` lines. If bytes differ, compare decoded pixels in a scratch script (load both into a canvas in the same headless Chrome, count differing RGBA values); pass only at 0 differing pixels.

### Task 4: SKILL.md, builders reference, install link

**Files:**
- Create: `SKILL.md`, `references/builders.md`
- Test: `scripts/tests/docs.test.mjs`
- Link: `~/.claude/skills/document-diagrams → /Users/jane/claude-code-kit/skills/document-diagrams`

**Interfaces:**
- Consumes: the export names of Task 2 and the CLI of Task 3.

- [ ] **Step 1: Write the failing tests:** `every builder is documented` — each of `swimlane, vmodel, context, domainModel, stateMachine, sequence, blockDiagram` appears as a heading in `references/builders.md`; `SKILL.md has a description starting with "Use when"`; `the command in SKILL.md names render.mjs and PLAYWRIGHT_CORE`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Write `SKILL.md` with the content listed in the spec's "SKILL.md content" (when, builder per content, workflow, PNG checks, pitfalls, Confluence embed `<ac:image ac:width="900"><ri:attachment ri:filename="…"/></ac:image>`), plus: "never draw flows or aligned columns as text"; "copy the nearest example"; "read every PNG back with the Read tool before uploading". Frontmatter `name: document-diagrams`; description starts "Use when a flow, state change, entity relation, call order, component layout or system boundary goes into a Confluence page, Jira ticket or document…" and excludes Mermaid diagrams edited live. `references/builders.md`: per builder, its input fields, coordinate conventions (top-left `x,y`; `pts` as segment lists; `labelSeg`, `dx/dy`, `pad`), and which example to copy.
- [ ] **Step 4:** Run. Expected: all pass. Create the symlink; verify `ls -l ~/.claude/skills/document-diagrams`.

### Task 5: Fresh-reader check

- [ ] **Step 1:** Dispatch one `fixer` subagent (not general-purpose) with only: the skill path, `PLAYWRIGHT_CORE`, a scratch out dir, and the task "draw a state diagram for a made-up library-book loan (available → borrowed → returned / overdue → lost) following the skill". No hints from this conversation.
- [ ] **Step 2:** Pass when it: wrote its own diagrams file importing the kit (did not edit the kit or examples), rendered with `render.mjs`, read its PNG back, and the PNG passes the spec's checks when I read it. A failure names which doc sentence was missing; fix that sentence and re-run Task 4's tests (no second rep unless the fix changed the workflow).

### Task 6: Handover

- [ ] **Step 1:** Update `/Users/jane/.claude/projects/-Users-jane-vivotek-ux-flow-poc/memory/spec-doc-series-confluence.md` "Diagrams" paragraph to point at the `document-diagrams` skill; the old script stays as is.
- [ ] **Step 2:** Run the full test command once more. Expected: all pass. Report `git status --short` in `~/claude-code-kit` (uncommitted, as agreed).
