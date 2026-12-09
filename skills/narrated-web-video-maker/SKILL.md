---
name: narrated-web-video-maker
description: Use when someone wants a video with voice-over and subtitles recorded from a real web app — 教學影片, 操作示範影片, 功能介紹影片, a demo or walkthrough, onboarding video for colleagues. Makes the video from an approved narration script; writing that script is narration-script-writer's job. Not for verification evidence or bug-reproduction recordings attached to Jira or a PR; those stay with os-screen-capture.
---

# Narrated Web Video Maker

## Overview

Turns a narration script into an mp4 where a pointer performs the steps on the real site while a voice reads each
sentence and the subtitle shows exactly what is being said. Every cue is voiced first; the recording then holds each
subtitle for its audio length, so speech and subtitles never drift. Recording is headless: the owner's screen and mouse
are never touched.

**Subtitle = speech.** A cue is one or two lines (about 28 characters per line). Never put step numbers or headings in
a subtitle; write the sentence the viewer should hear.

## Requirements

Node 20+, Google Chrome, ffmpeg/ffprobe, macOS `say` (default voice Meijia, zh_TW; an Azure neural voice is optional,
see [Azure voice](#azure-voice)), and `PLAYWRIGHT_CORE` set to a
directory whose `node_modules` has `playwright-core` — any project checkout with Playwright installed; find one with
`find ~ -maxdepth 5 -type d -path '*/node_modules/playwright-core' 2>/dev/null | head -1` and use the directory above
`node_modules`. The recorder is the `os-screen-capture` skill next to this one.

## Procedure

1. **Get an approved script.** `narration-script-writer` writes it (scenes, numbered sentences, the screen action of
   each) and ends with the requester's approval. Do not record an unapproved script. One sentence takes about 6 s, so
   a 1-minute video is about 10 sentences.
2. **Write the scene file** (shape and an example: [references/scene-file.md](references/scene-file.md)). One sentence =
   what is said + the action done while it is said. Only read-only actions: no Submit, Save, Delete, Register, Sign
   out, theme or settings changes.
3. **Record the draft** from this skill's directory:
   `PLAYWRIGHT_CORE=<dir> node scripts/make-video.mjs <scene file> <out dir>` (out dir in scratch, never a tracked
   path). A run without `--final` is the free draft: it voices with Meijia (or with a local `command` voice the scene
   file names) and never spends paid characters, even when the scene file names an Azure voice. Voiced sentences are kept in `<out dir>/voice/cache`, keyed by voice and text: rerunning into the same out
   dir voices only sentences that changed. Every sentence is then leveled to the same loudness (-20 LUFS), so a take an engine returns quieter or louder than the rest does not stand out. A take with a stray sound after its last word (HD voices add one now and then; it is heard as a pop between sentences) is voiced again, twice at most, cached takes included; if every take has one, the log names the sentence to listen to. Delete that folder to voice everything again (for example after editing a
   custom voice command's script). The run lasts as long as the video plus a few minutes, so start it as a background command and wait for it
   to finish; a foreground command's timeout would kill it halfway. It voices, records, mixes, and writes
   `<name>-draft.mp4`, `cues.json`, `report.json`, `frames/scene-<i>.png`. Its log has one line per cue as it goes,
   `voice 12/93` while voicing and `record 40/120 scene 6` while recording, so the log's last line says where the run is.
4. **Check before showing it** — every item, every time, for the draft and the final alike:
   - View every `frames/scene-*.png` (taken 1.5 s after each scene's first subtitle): the right page, pointer on target,
     subtitle readable and inside the frame. To check another moment, take a frame at a cue's `start` from `cues.json`:
     `ffmpeg -ss <start + 1> -i <mp4> -frames:v 1 -update 1 check.png`.
   - `report.json`: `mode` is `draft` or `final` as meant and `voice` is the voice the video was meant to have; `secretHits` all empty; `duration` and `audioDuration` within 0.3 s; `guardHosts` names every
     host whose writes were blocked (add an API host the site calls with `site.guardHosts`); `guardLog` lists writes the
     page tried and the guard blocked. Leave a blocked request blocked when the frames look right (view tracking,
     analytics). Add its path to `site.allowPost` only when it is a read the page needs and the frames show missing
     data or an error.
   - Fix the scene file and rerun on any failure. Never edit the mp4 by hand.
5. **Show the owner the draft and wait for their approval:** the draft's full path, its length, and anything the guard
   blocked. Open it with `open -a "QuickTime Player" <mp4>` (never the default player, which is Apple Music for audio).
   Fix the scene file and record the draft again for every remark. Never run `--final` before the owner approves the
   draft: the final is where paid characters are spent.
6. **Record the final:** the same command with `--final`, into the same out dir. It uses the scene file's `voice`,
   else your [personal final voice](#azure-voice), else Meijia, and writes `<name>.mp4`. It records the whole video
   again, because each subtitle is held as long as its sentence is spoken and a new voice changes every length. Repeat
   step 4's checks.
7. **Hand over** the final the same way as the draft.

## Screen effects

Three effects help the viewer find the subject on a busy screen; each is one call in a sentence's `do`
(calls and examples: [scene-file.md](references/scene-file.md#screen-effects)).

| Effect | For | Stays until |
|---|---|---|
| Highlighter `h.highlight` | exact lines or rows a sentence names | a clear call, another highlighter or spotlight, or the next scene (the highlighter wipes away to its left edge over 400 ms, the spotlight fades out over 300 ms); any scroll or navigation (at once) |
| Spotlight `h.spotlight` | a large region the sentence describes as a whole | the same |
| Laser `h.laser.*` | presentation slides only | `h.laser.off()` — not cleared by scene ends or scrolls |

- Highlighter and spotlight only on busy screens (long code, config, documents, dense tables); the default is none.
- One effect per sentence: a second one in the same sentence is on screen too briefly. Split the sentence.
- Layering, bottom to top: page, highlighter or spotlight, yellow dot or laser, subtitles. Keep the target above the
  subtitle.
- Laser for presentation segments, yellow dot for demo pages. The laser rests just right of the line being talked about
  and stays there until the talk reaches another line; underline a few words, circle one number or picture part. While the laser is on there is no dot, and a click shows a
  small red ripple. Change slides with keys (`page.keyboard.press('ArrowRight')`). Needs the background recorder, which this
  skill uses.
- Where the yellow dot rests while it points, the same side all through the video
  (code: [scene-file.md](references/scene-file.md)):

  | The sentence names | The dot's centre rests |
  |---|---|
  | a line of text, a heading, a table cell | 25 px right of the last character, at mid-height |
  | a framed part of a picture | 25 px right of the frame, at mid-height |
  | either of these, with other text or an icon close on its right | to the lower right, as near as it fits without covering anything; a narrow table cell: 16 px right and 4 px down |
  | a number badge on a screenshot | on the number |

## Signing in

`site.cookieSource` copies the site's cookies from the shared Chrome (`http://127.0.0.1:9222`, see browser-lanes)
into a throwaway profile that is deleted when the run ends, also on failure. A video that also opens another signed-in site (GitHub next to the portal) lists it in `site.alsoSignIn`. The agent never types a password. When
the run fails with `no session for <host>: sign in …`, ask the owner to sign in to that site in the shared Chrome,
then rerun. Sites without sign-in leave `cookieSource` out.

## Azure voice

An Azure voice is for the final only; the draft is always free. Each person uses their own Speech resource (Azure
portal → Speech service). Store its key and region once:

```bash
~/claude-code-kit/bin/kit-secret set AZURE_SPEECH_KEY      # KEY 1 from Keys and Endpoint
~/claude-code-kit/bin/kit-secret set AZURE_SPEECH_REGION   # e.g. eastasia
```

Without claude-code-kit, export both names in the shell instead. Never put the key in a scene file or a message.

**Your personal final voice.** Write the voice you use for every final once, in
`~/.config/narrated-web-video-maker/final-voice.json` (or the file `NARRATED_VIDEO_FINAL_VOICE` names). It holds one
voice object, written and checked like a scene file's `voice`; a broken file stops a final run and says what is wrong,
and never blocks a draft. A scene file's own `voice` overrides it. For example:

```json
{ "engine": "azure", "name": "zh-CN-Xiaochen:DragonHDFlashLatestNeural", "rate": "+15%", "temperature": 0.1 }
```

A voice may carry its own `pronounce` for its quirks (the default Meijia voice's `，AI` fix is built in that way); the
scene file's `pronounce` keeps the fixes for the video's own words. The scene file's map is applied first and the
voice's map to what is left, so a scene fix always wins. Editing a voice's `pronounce` re-voices only the sentences
whose spoken text changes.

**Settings and what to watch for.**
- `name` is a voice short name, e.g. `zh-TW-HsiaoChenNeural`; `rate: '+10%'` speeds it up, `pitch: '+5%'` raises it.
  A multilingual voice reads mixed Chinese and English more naturally; give it `lang: 'zh-TW'` so the Chinese is
  spoken as Taiwanese Mandarin, e.g. `{ engine: 'azure', name: 'en-US-JennyMultilingualNeural', lang: 'zh-TW' }`.
- HD voices (`…:DragonHD…`) vary from take to take on purpose; `temperature: 0.1` (0–1, Azure's default 1) keeps them
  steadier and, on Xiaochen HD Flash, gave fewer stray sounds at sentence ends. `rate` works on HD Flash, though
  Azure does not document prosody for HD voices.
- Azure ignores what a voice does not support without an error, so listen after changing a setting.
- A `Latest` model can change without notice: listen to a sentence again before a final after a few weeks.
- A take with a stray sound after its last word is voiced again (step 3), so a final can use up to 3 requests a
  sentence.

**Usage.** Azure bills characters: each Chinese character counts as 2, and the SSML markup around each sentence counts
too. A 2-minute video is about 1 500 characters, up to 3 times that with retakes; measured: a 93-sentence, 9:45 video
used about 7 450. Free F0 gives 500 000 characters a month and 20 requests a minute; its price list names Neural
voices only, and whether HD voices draw from the free allowance is not documented. The run does not check the
allowance: a final voices every sentence before recording, so an Azure refusal stops it before recording, and the
sentences already voiced stay cached for the next run.

**Checking what is used.** Azure shows characters used, never what is left: subtract from 500 000 yourself. The
Speech key cannot read it; it takes the Azure CLI signed in to the account that owns the resource
(`brew install azure-cli`; the owner runs `az login` themselves, since it opens a browser). List the Speech resources,
then add up the month's Synthesized Characters for the one in use (more than one listed: ask which):

```bash
az cognitiveservices account list --query "[?kind=='SpeechServices'].[name, sku.name, id]" -o tsv
az monitor metrics list --resource '<id>' --metric SynthesizedCharacters --aggregation Total --interval P1D \
  --start-time "$(date -u +%Y-%m-01T00:00:00Z)" --end-time "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  --query "value[0].timeseries[0].data[?total>\`0\`].{day:timeStamp,total:total}" -o table
```

Give both times: with `--start-time` alone the CLI reads one hour and returns nothing. Days with no use are left out.
The Azure portal shows the same figure: the Speech resource → Monitoring → Metrics → Synthesized Characters, Sum,
this month. The metric trails a run by a few minutes. Not checked: whether it counts a Chinese character as 2 the way
billing does, and on which day the free allowance resets.

Any Azure failure (no key, wrong key or region, quota used up, network) stops the run and says why. It never switches
voice by itself: a series keeps one voice. For a Meijia video, run again without `--final`.

## What is masked

Only secrets: bearer/JWT tokens, API keys and access tokens (`AKIA…`, `ghp_…`, `sk-…`), values after
token/secret/password/api-key labels, Luhn-valid card numbers, plus `site.secretPatterns`. Names, emails and company
names are shown as the page shows them. Masking reads page text and input values, not images: do not script pages
whose purpose is to display a secret (token or key management) unless the owner confirms the page is safe.

## Writing narration

| Do | Because |
|---|---|
| One idea per sentence, 繁體中文, UI labels exactly as on screen (「Kind」, 「Filter」) | The viewer matches words to the screen |
| Write English the way it is read, split into words with capitals: `shipping backend API` not `shipping-backend-api`, `Open API` not `openapi`, `Read Me` not `README` | Subtitle = speech; the voice reads hyphens, run-together words and all-caps names oddly (owner listened: `Open API` and `Read Me` sound right) |
| A word the voice still reads wrong (a number read as a quantity, an acronym read as one word) goes in the scene file's `pronounce`, e.g. `9851: '九八五一'`; the subtitle keeps `9851`. With an Azure voice a character read with the wrong reading (一 read as 腰, a 破音字) takes its pinyin in braces: `'九八五{一|yi 1}'` | Subtitle = speech for the eye; only the voice needs the spelled-out form |
| Keep the action inside the sentence that describes it | The action starts with that sentence's first cue |
| Let long pages scroll smoothly (`page.evaluate` + `scrollTo({ behavior: 'smooth' })`) | A jump hides where the content is |
| Keep what a sentence points at above the subtitle: scroll it up; when the page is already at its bottom, set the sentence's `captionAt: 'top'` | The subtitle covers the bottom of the frame; the viewer cannot read what is under it |
| Introduce a file or folder by finding it: open the folder it lives in, scroll the file list to it, point, then click in | A file opened straight from its URL gives the viewer no idea where it is |

## Common mistakes

| Symptom | Fix |
|---|---|
| `no Azure Speech AZURE_SPEECH_KEY` / `Azure rejected the key or region` | Store or fix the key and region ([Azure voice](#azure-voice)), or run without `--final` for a Meijia video |
| `Azure quota or rate limit reached` | Free tier: 20 requests a minute and a monthly allowance. Rerun into the same out dir (voiced sentences are cached); failing again means the month is used up ([check what is used](#azure-voice)): wait, or run without `--final` for a Meijia video |
| `voice engine gave no result within 30 s, twice, for "…"` | The voice command hung on that sentence twice. Rerun into the same out dir: voiced sentences are cached, so only that one is voiced again |
| `do must be an arrow function` | Actions are serialized; write `do: async (page, h) => { … }`, use only `page` and `h` |
| `scene X sentence Y: … Timeout 30000ms exceeded` on a gesture that only points | Give pointing targets `{ timeout: 5000 }` and `.catch(() => null)`; keep the default wait only for clicks the next sentence depends on |
| A 「按鍵：…」 label appears under the subtitle | `h.key` labels keys; press keys with `page.keyboard.press` |
| `locator resolved to hidden <a …>` | The page has a hidden copy first (GitHub file lists do); select the visible one: `page.locator('a[title="README.md"] >> visible=true')` |
| Pointer lands in the wrong place | `h.glide(x, y)` and `{ x, y }` targets are CSS px of the viewport (default 1600×900), not video pixels; prefer selectors |
| A subtitle runs long or splits oddly | Shorten the sentence or add a comma where the break should go |
| Voice and pointer out of step | The action is in the wrong sentence; move it |
| Meijia says `AI` as one syllable (哎) right after a comma (`，AI`; a half-width comma sounds identical), though `請 AI` sounds right | Built into the default voice (`，AI` and `,AI` with no space are voiced as `。AI`, a new sentence; `A I` came out as 痾哎), so scene files that use the default no longer need it; the subtitle keeps the comma. A scene `command` voice that runs Meijia (another rate, say) needs `pronounce: { '，AI': '。AI' }` on that voice. Other voices read `，AI` as written |
| `guardLog` lists a POST the page needs to show data | It is a read endpoint: add its path pattern to `site.allowPost`, then rerun |
| A folder in GitHub's left file tree changes the address but never opens | The tree loads folders with `POST /<owner>/<repo>/_file_tree`, a read: add `'^/<owner>/<repo>/_file_tree$'` to `site.allowPost` |
| The page shows an error toast in the video | A needed read was blocked (see above) or the session expired (sign in again) |
