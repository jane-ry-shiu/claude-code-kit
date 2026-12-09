# Writing rules

A sentence is one thing said in everyday spoken Traditional Chinese, true of the page on screen, and short enough for
one subtitle (two lines of at most 28 characters; the checker measures it the way the recorder splits it).

The examples come from a script about Backstage, a public developer portal; the "before" column is a real draft its
requester marked.

## Modes

Every script has one mode, plus the tone the requester asked for, on one unnumbered line under its title:
`mode: 口語模式，輕鬆`. The rest of this file holds in both modes, except the one rule marked 專業模式.

| | 專業模式 | 口語模式 |
|---|---|---|
| For | teaching or presenting a product: 教學, 操作示範, 功能介紹 | telling colleagues what the narrator did and what came of it: 心得分享 |
| Sounds like | a clear guide: every sentence carries new information | the narrator talking to colleagues: each point comes with what a person adds while explaining it |

### 口語模式

Say each point the way the narrator would tell a colleague, then add what they would naturally add there. Over the
script that makes about a fifth more text than 專業模式 for the same points.

| What a person adds | 專業模式 | 口語模式 |
|---|---|---|
| The reason, or what goes wrong otherwise | 再換成修改後的版本，用完全一樣的步驟再做一次。 | 再換成改完的版本，一模一樣的步驟，再走一次。／步驟一定要一樣，這樣結果不同的時候，才知道是這次改動造成的。 |
| The question the listener has by now, then its answer | 不過這個修正本身，造成了新的問題。 | 看到這邊，感覺應該都修好了，對吧？／結果沒有，這個修正本身，又造成了一個新問題。 |
| A remark of the narrator's own | 第二組，是把選單的 19 個頁面全部走一遍。 | 第二組，是它把選單的 19 個頁面，全部走了一遍。／說真的，要我自己一頁一頁點完，我大概不會想做。 |

- Each sentence follows from the one before it (那, 結果, 不過, 所以), with a different link each time.
- The narrator's experiences and feelings come from the requester: what they said, or wrote in their documents. A
  remark you made up goes on the list they get with the script, to keep or strike.

### Tone

The tone is whatever the requester asked for, in their own words, in either mode. It changes the wording and the
remarks; the points, their order and the facts stay. One point in three tones of 口語模式:

| Tone | 兩次的步驟要一樣 |
|---|---|
| 輕鬆 | 步驟一定要一樣，這樣結果不同的時候，才知道是這次改動造成的。 |
| 幽默 | 步驟一定要一樣，不然結果不同的時候，都不知道該怪程式，還是怪自己手滑。 |
| 像嚴肅的老師 | 這一點請特別注意，兩次的步驟必須一樣，不一樣的話，結果就不能拿來比較。 |

## How each sentence is written

| Rule | Before | After |
|---|---|---|
| Name a thing by what it is and what the viewer does with it. A label the viewer has to decode (portal, endpoint, node, domain) is replaced or explained once. | 這支影片帶你認識 Backstage，公司內部的開發者入口。 | 這支影片介紹 Backstage。它是公司內部的一個網站，專門用來查各個服務的資料。 |
| Start with the thing on screen or being talked about, then say what it is. | 首頁就是 Catalog。 | Catalog 是 Backstage 的首頁。 |
| Give the real scope instead of a bare 所有 or 相關. 專業模式: every sentence also tells the viewer something they could not guess. | 點左邊的 APIs，可以瀏覽所有 API。 | 點左邊的 APIs，可以瀏覽所有已經登記在 Backstage 上的 API。 |
| A page the viewer has not used before gets what it is for, who reads or uses it, and what is in it, each with a real example from the screen. | Docs 收錄各個服務的技術文件，文件跟程式碼放在一起，所以會跟著程式碼一起更新。 | Docs 是放技術文件的地方，每份文件都屬於一個服務。／文件是寫給要修改或串接這個服務的人看，例如前端要串接後端的 API 之前，可以先來這裡看。／清單列出已經寫好文件的服務，例如 Shipping Backend 和 Billing Portal。／這份文件說明這個服務在做什麼，還有怎麼在自己的電腦上跑起來。 |
| An operation that takes a choice or an input names one real value the viewer sees happen. | 左邊的 Kind 用來切換要看哪一類，預設的 Component，指的是服務、網站和共用套件。 | 左邊的 Kind 用來切換要看哪一類，例如選 API，清單就只剩下 API。／預設的 Component，指的是服務、網站和共用套件。 |
| Put the real verb in front; 進行 in front of a verb adds words and no meaning. (進行 meaning "in progress" is fine: 進行中.) | 點 Save 進行儲存。 | 點 Save 儲存。 |
| No filler. 嗯, 痾, 呃 never belong (the checker flags them); 那個 is filler only when it carries no reference. | 那個，我們來看一下這頁。 | 這一頁是服務的詳細資料。 |
| Say what a technical detail means to the viewer. | 每個 endpoint 都可以展開，看請求和回應的格式。 | 每一支 API 都能展開，看要送什麼資料、會拿回什麼。 |
| English the way it is said: split into words, with capitals. The checker flags `a-b`, `a.b`, `a/b` and all-caps words of five or more letters; a word that is right as written (HTTPS, a name in capitals on screen) goes on the script's `keep:` line. | 打開 openapi 資料夾的 README。 | 打開 Open API 資料夾的 Read Me。 |
| UI labels exactly as on screen (spelling and case). | 點 filter。 | 點 Filter。 |
| One idea per sentence; a sentence that would need two subtitles becomes two sentences. | 接下來還有兩支影片，分別給後端和前端，說明怎麼更新自己服務的資料，以及 Backstage 能怎麼幫你開發。 | 接下來還有兩支影片，分別給後端和前端的同事。／影片會說明怎麼更新自己服務的資料，以及 Backstage 能怎麼幫你開發。 |

## Screen actions

- In brackets at the end of the sentence, said while that sentence is spoken: 「（點側邊欄 APIs）」, 「（平順往下捲到 Provided APIs）」.
- Only actions that read. A step that submits, saves or deletes stops before the click:
  `12. 改完之後按下送出就可以了，這裡只是示範，所以不會真的送出。（指標停在送出按鈕上，不點）`
- A sentence with nothing to do on screen has no brackets.
- A file or folder is introduced where it lives: the sentence says where it is, and the action opens the folder
  above it, scrolls the file list to it, points at it and clicks in — never a jump straight to the file.
  `5. 它放在 repo 最外層，檔案清單往下捲就看得到，點進去打開。（往下捲檔案清單，指標停在 catalog-info.yaml，點進去）`

### Screen effects

Marks go in the same brackets: 「（螢光筆標出 owner 和 system 兩行）」, 「（聚光燈框出 spec 整段）」,
「（收掉螢光筆）」, 「（打開雷射筆，停在標題句尾）」, 「（雷射筆移到第二條句尾）」,
「（雷射筆在「共用套件」底下來回劃線）」, 「（雷射筆圈出圖上的 Backstage）」,
「（按右方向鍵換下一張，雷射筆移到標題句尾）」, 「（關掉雷射筆）」.

- **Laser for presentations, yellow dot for demo pages.** A presentation segment turns the laser on at its first
  sentence and keeps it on throughout, slide changes included. The sentence that switches to a page to demonstrate turns
  it off: 「（關掉雷射筆，切到 GitHub）」. Nothing else turns it off.
- **The laser rests at the end of the line being talked about**, just right of its last character, so it shows where the
  talk is and covers no text. It moves when the talk reaches another line; every further sentence about the same line
  has no laser action, and the laser stays where it is:
  `10. 第二個是別人重現不出來。（雷射筆移到第二條句尾）`
  `11. 請同事幫忙看，他的帳號和資料跟我不一樣，看到的畫面也就不一樣。`
- **The yellow dot rests the same way on demo pages**: just right of the text or frame being talked about, or to its
  lower right, covering no text: 「（指標停在標題右邊）」, 「（指標移到紅框右側）」. Only a sentence about the numbers on a
  screenshot puts the dot on the number: 「（指標移到編號 2 上）」.
- **A laser underline covers a few key words inside one line; a circle covers one number or one part of a picture.** Use
  one where the sentence stresses exactly that. Titles and whole lines get the resting laser. Most slides need no
  underline or circle.
- **Highlighter and spotlight only when the screen is busy** (long code, config, documents, dense tables) so the viewer
  cannot find the subject at first glance. Simple screens need none.
- **Which:** highlighter for exact lines or rows the sentence names; spotlight for a large region the sentence
  describes as a whole.
- **Clearing:** they stay across sentences. The first sentence that moves to the next point or something unrelated
  marks 「（收掉螢光筆）」 or 「（收掉聚光燈）」, unless it scrolls, navigates, starts a new scene or puts up another
  highlighter or spotlight, which clear it anyway.
- **One effect per sentence.** A second one is on screen too briefly; split the sentence.
- **Above the subtitle.** The target must sit above the subtitle: scroll it up, or use `captionAt: 'top'`.

## Length

About 6 s per sentence: a 1-minute video is about 10 sentences. The video maker adds the pauses between sentences
and scenes; the script adds none.
