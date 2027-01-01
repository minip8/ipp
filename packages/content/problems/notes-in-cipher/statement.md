A gardener who grows giant pumpkins keeps the recipe secret. The notes form a tree: every note has a text and any number of smaller notes below it. On paper a note is written as `[`, its text, all the notes directly below it in order, and `]`:

```
[feeding[in june][in july[less water]]]
```

Before writing, the gardener replaces every letter of the texts with the help of `key`, which holds each letter from `a` to `z` exactly once: `key[0]` is written instead of `a`, `key[1]` instead of `b`, and so on up to `key[25]` instead of `z`. Capital letters are replaced in the same way and stay capitals. Spaces and brackets are written as they are.

Given `key` and the written `page`, return the notes with their **original** texts. The notes are numbered from 0 in the order in which their `[` stands on the page. Entry `i` of the answer is the number of the note that note `i` stands **directly** below, then `:`, then the text of note `i`. The outermost note stands below no other, so its number is `-1`.

**Example**

```
key    = "bcdefghijklmnopqrstuvwxyza"
page   = "[Gffejoh[jo kvof][jo kvmz[mftt xbufs]]]"
answer = ["-1:Feeding", "0:in june", "0:in july", "2:less water"]
```

Here `a` is written as `b`, `b` as `c`, and `z` as `a`.

**Constraints**

- `2 <= page.length <= 10^5`
- `page` is correctly written and has exactly one outermost note. Its texts hold only letters and spaces.
- A text may be empty. It may also start or end with spaces, and these belong to it.
- At most `10^4` notes are open at the same time.
