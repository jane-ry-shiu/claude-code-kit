#!/usr/bin/env python3
"""Stop hook: refuse a long final reply that is not written in Chinese.

The global rule says every conversational reply is in 繁體中文. Written rules alone
did not hold: on 2026-12-10 nine replies went out in English, each one right after
a long English tool or agent result. This hook is the mechanical check.

How it decides:

* Only the main agent's last text message is checked (Stop does not fire for
  subagents, and in focus mode the last text message is what the user reads).
* Code blocks, inline code, URLs and paths are removed first, so identifiers kept
  in English do not count against the reply.
* What remains is scored as CJK characters / (CJK characters + Latin letters).
  A reply with at least MIN_LETTERS letters and a share under MIN_CJK_SHARE is
  blocked, and Claude is told to rewrite it in 繁體中文.
* When the stop is already the result of this hook (stop_hook_active), it lets the
  reply through, so a reply can never loop forever.
* Any error exits 0: a guard must never be able to break a turn.
"""

import json
import re
import sys

MIN_LETTERS = 150
MIN_CJK_SHARE = 0.2

CJK = re.compile(r"[㐀-䶿一-鿿豈-﫿]")
LATIN = re.compile(r"[A-Za-z]")
STRIP = [
    re.compile(r"```.*?```", re.S),
    re.compile(r"`[^`\n]*`"),
    re.compile(r"https?://\S+"),
    re.compile(r"(?:~|/)[\w.\-/@]+"),
]


def last_assistant_text(transcript_path):
    text = None
    with open(transcript_path) as fh:
        for line in fh:
            try:
                entry = json.loads(line)
            except ValueError:
                continue
            if entry.get("type") != "assistant" or entry.get("isSidechain"):
                continue
            content = (entry.get("message") or {}).get("content")
            if not isinstance(content, list):
                continue
            joined = "".join(b.get("text", "") for b in content if b.get("type") == "text")
            if joined.strip():
                text = joined
    return text


def cjk_share(text):
    for pattern in STRIP:
        text = pattern.sub(" ", text)
    cjk = len(CJK.findall(text))
    latin = len(LATIN.findall(text))
    return cjk, latin


def decide(text):
    if not text:
        return None
    cjk, latin = cjk_share(text)
    if cjk + latin < MIN_LETTERS:
        return None
    share = cjk / float(cjk + latin)
    if share >= MIN_CJK_SHARE:
        return None
    return (
        "回覆語言違規：這則回覆的中文比例只有 %.0f%%（門檻 %.0f%%）。"
        "依 language-response 規則，對使用者的回覆必須用繁體中文。"
        "請把剛才那則回覆完整改寫成繁體中文再送出；技術名詞、檔名、指令維持原文。"
        % (share * 100, MIN_CJK_SHARE * 100)
    )


def main():
    try:
        payload = json.load(sys.stdin)
        if payload.get("stop_hook_active"):
            return
        text = payload.get("last_assistant_message")
        if not isinstance(text, str) or not text.strip():
            path = payload.get("transcript_path")
            text = last_assistant_text(path) if path else None
        reason = decide(text)
        if reason:
            print(json.dumps({"decision": "block", "reason": reason}, ensure_ascii=False))
    except Exception:
        return


if __name__ == "__main__":
    main()
