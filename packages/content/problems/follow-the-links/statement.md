Work out where a `cd` command ends up. `current` is the absolute path of the current directory, already in its simplest form and free of links. `target` is the argument of `cd`: a path starting with `/` begins at the root, any other begins at `current`.

A path is a list of names separated by one or more `/`, and is followed from left to right:

- `.` stays in the same directory.
- `..` goes to the parent. The parent of the root is the root.
- Any other name goes into that directory. Every directory exists.

`links[i] = [place, destination]` says that `place` is a link: whenever following a path arrives at exactly `place`, it continues from `destination` instead. Destinations are absolute and may themselves lead through links. `..` after a link goes to the parent of where the link **led**, not back to where the link is.

Return the final directory in its simplest form: it starts with `/`, has single slashes and none at the end. If following a link leads back to that same link before it has been resolved, there is no answer: return an empty string.

**Example**

```
current = "/home/ada"
target  = "../bob/docs//work/.."
links   = [["/home/bob/docs", "/data/shared"]]
answer  = "/data/shared"
```

`../bob/docs` arrives at the link and continues from `/data/shared`; `work` and `..` cancel out.

**Constraints**

- Paths have at most `1000` characters: letters, digits, `.`, `_`, `-` and `/`. `target` is not empty.
- `0 <= links.length <= 100`. Every `place` is in its simplest form, different from the others, not the root, and passes through no other link.
