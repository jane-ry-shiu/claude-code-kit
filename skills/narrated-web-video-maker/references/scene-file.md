# Scene file

An ES module whose default export describes one video. `make-video.mjs` checks it and lists every problem at once.

| Field | Required | Meaning |
|---|---|---|
| `name` | yes | lower-case-with-dashes; the draft is `<name>-draft.mp4`, the final `<name>.mp4` |
| `site.baseUrl` | yes | origin of the site, e.g. `https://portal.example.com` |
| `site.cookieSource` | no | CDP URL of the signed-in shared Chrome (`http://127.0.0.1:9222`); leave out for public sites |
| `site.cookieHost` | no | host whose sign-in cookies are copied (cookies set on it or on a parent domain, e.g. `.example.com`); default: host name of `baseUrl` |
| `site.alsoSignIn` | no | other sites the video opens that need sign-in, as origins (`['https://github.com']`); their cookies are copied from the shared Chrome too and their writes are blocked like the main site's |
| `site.guardHosts` | no | extra hosts (`host` or `host:port`) whose writes are blocked, e.g. an API on another host; the host of `baseUrl` is always guarded |
| `site.allowPost` | no | regex sources of POST paths that only read (search, batch lookups); every other non-GET is blocked |
| `site.secretPatterns` | no | extra regex sources to mask |
| `start` | no | path opened before recording starts (default `/`) |
| `viewport`, `scale` | no | default `1600x900`, `1.2` (a 1920×1080 video) |
| `voice` | no | `{ engine: 'azure', name: 'zh-TW-HsiaoChenNeural', rate?: '+10%', pitch?: '+5%', lang?: 'zh-TW', temperature?: 0.1, pronounce?: {...} }` (needs a key, see SKILL.md; `temperature` 0–1 is for HD voices), or `{ command: [...], pronounce?: {...} }` with `{text}` and `{out}` placeholders; `pronounce` here fixes that voice's own quirks. Used by `--final`, ahead of your personal final voice; a run without `--final` records the draft with Meijia, or with a `command` voice given here. Default `say -v Meijia -r 200 -o {out}.aiff {text}` |
| `pronounce` | no | words the voice reads wrong, mapped to what it should say instead: `{ AI: '誒哎', 9851: '九八五一' }`. Only the voice changes; subtitles keep the word. An English word or number matches only as a whole word (`AI` leaves `MAIL` alone). With an Azure voice, a character the voice reads in the wrong tone or as the wrong reading can carry its reading in braces: pinyin with tone numbers, one syllable per character, `ü` written `v` — `{ 9851: '九八五{一|yi 1}', 行為: '{行|xing 2}為' }`. Other voices say the characters alone |
| `scenes[].title` | yes | for your own reading; not shown |
| `scenes[].sentences[].say` | yes | what is spoken and shown as subtitle(s) |
| `scenes[].sentences[].do` | no | `async (page, h) => { … }` run while the sentence's first cue is spoken |
| `scenes[].sentences[].captionAt` | no | `'top'` shows this sentence's subtitles at the top edge; use it only when what the sentence points at sits at the bottom of a page that cannot scroll further (default `'bottom'`) |

`do` is sent to the recorder as source text, so it cannot use variables from the scene file, and it never calls
`h.mark` (the subtitle is the sentence's `say`; the file is rejected if it does). Inside it use:

- `h.click(target, { fx, fy })` — target is a CSS selector, a Playwright locator (`page.getByRole('link', { name: 'APIs' })`)
  or a point `{ x, y }`; the pointer glides there and clicks.
- `h.glide(x, y)` — move the pointer without clicking (point at something while it is described). To point at an
  element: `const b = await locator.boundingBox({ timeout: 5000 }).catch(() => null); if (b) await h.glide(...)` — a
  missing pointing target then skips the gesture instead of failing the whole video after 30 s. Where the dot rests:
  SKILL.md, Screen effects. A heading, cell or list item is usually far wider than its text, so measure the text:

  ```js
  do: async (page, h) => {
    const t = await page.locator('main h1').evaluate((el) => {
      const g = document.createRange(); g.selectNodeContents(el);
      const q = g.getBoundingClientRect(); return { x: q.right, y: q.top + q.height / 2 };
    }, null, { timeout: 5000 }).catch(() => null);
    if (t) await h.glide(t.x + 25, t.y);
  }
  ```
- `page.keyboard.press('Escape')` — press a key. (`h.key` also draws a 「按鍵：…」 label on the video, which is not
  narration; use it only when the key itself is the lesson.)
- `page.keyboard.type('shipping', { delay: 150 })` — type visibly.
- `page.evaluate(() => window.scrollTo({ top: 800, behavior: 'smooth' }))` — scroll.
- `page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => null)` after a click that navigates. The short
  timeout matters: some signed-in sites (GitHub) never go quiet, and the next subtitle waits for the action to end.

## Screen effects

On `h`, besides the calls above. Highlighter and spotlight are drawn in the page and stay until cleared; the laser is
drawn on the video frames. `targets` is a selector or locator, or a list of them (one mark per element). Every element
a selector matches gets a mark and the call waits for all the swipes, so use exact selectors.

- `h.highlight(targets, { text })` — green marker swipe; waits for the swipe. `text` is a string to mark only that
  substring, or `true` to hug the element's own text (leading and trailing spaces left out); without it the whole
  element. `{ p }` picks another page.
  `await h.highlight('#LC19', { text: true })` (GitHub code lines are `#LC<n>`)
- `h.spotlight(targets, { text, pad })` — dims everything outside one white-outlined box around the union of all
  targets you pass, so list every line you want inside, not only the first and last. `pad` is a number (default 8) or
  per side `{ top, right, bottom, left }`; sides you leave out keep 8.
  `await h.spotlight(Array.from({ length: 11 }, (_, i) => '#LC' + (13 + i)), { text: true, pad: { left: 95 } })` —
  lines 13 to 23; `left: 95` takes in GitHub's line numbers.
- `h.clearEffects()` — wipes the highlighter away (it shrinks back to its left edge over 400 ms) or fades the spotlight out (300 ms) and returns after the exit (the script's
  「（收掉螢光筆）」). They go the same way on a new highlight or spotlight and at the start of the next scene (not the
  first); a scroll or navigation removes them at once. The laser is unaffected. A target that never becomes visible, or has no text to mark, throws and fails the run.
- `h.laser.on(target)` — dot glides there, then the laser takes over. `h.laser.move(target, { speed })` (average px/s,
  default 800, easing in and out; no trail). Given an element, both rest 25 px right of the end of its text; given a
  point `{ x, y }`, exactly there, so for a slide drawn as a picture pass the line's end plus 25 px, at mid-height.
- `h.laser.underline(target, { passes })` (default 4) and `h.laser.circle(target, { loops })` (default 3) are quick and
  leave a short trail. They take an element or a box `{ x, y, width, height }`: pass the box of the few words or the
  number, not of the whole line. An underline started from the rest at the end of the same line runs below the text
  and returns to that rest.
- `h.laser.off()` — the laser fades and the dot reappears where the laser stopped; only this turns it off, so presentation scenes keep
  it across scene ends. While on, `h.glide` moves it and `h.click` clicks under it with a small red ripple.

```js
do: async (page, h) => { await h.laser.on(page.getByText('Backstage').first()); }
do: async (page, h) => { await h.laser.move({ x: 996, y: 476 }); await h.laser.underline({ x: 144, y: 459, width: 214, height: 34 }); }
do: async (page, h) => { await h.laser.circle({ x: 900, y: 300, width: 200, height: 40 }, { loops: 2 }); }
do: async (page, h) => { await page.keyboard.press('ArrowRight'); }
do: async (page, h) => { await h.laser.off(); }
```

## Example

```js
export default {
  name: 'backstage-catalog-intro',
  site: {
    baseUrl: 'https://portal.example.com',
    cookieSource: 'http://127.0.0.1:9222',
    allowPost: ['^/api/catalog/entities/(by-refs|by-query)', '^/api/catalog/entity-facets', '^/api/search'],
  },
  scenes: [
    {
      title: 'Catalog',
      sentences: [
        { say: 'Backstage 的首頁就是 Catalog，公司的服務、API 和基礎設施，都登記在這裡。',
          do: async (page, h) => { await h.glide(82, 174); } },
        { say: '左邊的 Kind 可以切換要看的種類，這裡改成 API。',
          do: async (page, h) => {
            await h.click(page.locator('[aria-haspopup="listbox"]').first());
            await h.click(page.getByRole('option', { name: 'API', exact: true }));
          } },
      ],
    },
  ],
};
```
