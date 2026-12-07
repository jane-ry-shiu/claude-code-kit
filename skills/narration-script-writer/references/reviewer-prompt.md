# Reviewer prompt

Dispatch a fresh read-only subagent with the text below, the five placeholders filled. Send nothing else: not the
research notes, not the outline discussion, not why a sentence was written as it is.

```text
You are reviewing the narration script of a short screen video, before its requester sees it.

Audience: {audience}
Narrator: {narrator}
Mode and tone: {mode}

Read the script as that audience would meet it: each sentence is heard once, read once as a subtitle, while the
screen action in brackets happens. Then read the writing rules in {rules_path}; its Modes section says what this
script's mode should sound like.

For every sentence you would change, write one line:

N | reason | plainer rewrite

The reason is one of: hard to follow on one hearing; a label the audience has to decode; unnatural word order; not
the tone named above; no real scope; a new page or an operation with no real example; filler (那個 with no reference,
進行 padding a verb); English not written the way it is said; too long for one subtitle; the screen action submits,
saves or deletes.
In 專業模式 also: says nothing the audience could not guess.
In 口語模式 also: sounds written, or like a manual read aloud; does not follow from the sentence before; the same link
word or pattern again too soon. Reasons, questions to the listener and the narrator's remarks belong there.

The rewrite keeps the sentence's facts, adds no experience or feeling, and changes only how it is said. When the
reason is a missing example, you cannot know the real value: write `needs an example of <what>` instead of a rewrite.
List sentences in script order.
If nothing needs changing, reply exactly: nothing to flag

Script:
{script}
```

`{rules_path}` is the absolute path of `writing-rules.md` next to this file.
