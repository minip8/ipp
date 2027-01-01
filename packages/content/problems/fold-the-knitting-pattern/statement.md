A long knitting pattern is written with braces. Build a view of it in which blocks can be folded away.

A line that ends with `{` opens a **block**, and is the block's **header**. A line that consists of `}`, with any number of spaces in front, closes the block opened last that is still open. Blocks can stand inside blocks. A block goes from its header to its closing line, both included.

- `PatternView(lines)` starts with every block unfolded.
- `blocks()` returns `[open, close]` for every block: the numbers of its header and its closing line in `lines`, counted from `1`. The list is sorted by `open`. Folding does not change it.
- `fold(n)` folds the block whose header is the `n`-th line that is **visible at the moment**, counted from `1`. Only the header stays visible; all other lines of the block disappear, the closing line too. It returns `true`, or `false` if there is nothing to fold: fewer than `n` lines are visible, the line is not a header, or its block is folded already.
- `unfold(n)` unfolds the block whose header is the `n`-th visible line, and returns `true`. It returns `false` if fewer than `n` lines are visible, the line is not a header, or its block is not folded.
- `render()` returns the visible lines from top to bottom. Each is written as its number among the visible lines, a space, a mark, a space, and the line exactly as it was given. The mark is `+` for the header of a folded block, `-` for the header of an unfolded block, and `|` for any other line.

A block keeps its own state while it is hidden: if an inner block is folded and the block around it is folded and unfolded again, the inner block is still folded.

**Example**

```
lines = ["cast on 40", "body {", "  knit", "  repeat 5 {", "    purl", "  }", "}", "cast off"]

blocks()  -> [[2, 7], [4, 6]]
fold(4) -> true
render()  -> ["1 | cast on 40", "2 - body {", "3 |   knit", "4 +   repeat 5 {", "5 | }", "6 | cast off"]
fold(2) -> true
render()  -> ["1 | cast on 40", "2 + body {", "3 | cast off"]
fold(3) -> false      line 3 is now "cast off"
unfold(2) -> true
render()  -> ["1 | cast on 40", "2 - body {", "3 |   knit", "4 +   repeat 5 {", "5 | }", "6 | cast off"]
```

**Constraints**

- `1 <= lines.length <= 2000`; a line has 0 to 60 characters: lowercase letters, digits, spaces and braces
- A brace appears only as the last character of a header or as the only character other than spaces in a closing line. Every block is closed, and every closing line closes a block.
- `1 <= n <= 10^9`
- At most `1000` calls, of which at most `50` are `render` and at most `50` are `blocks`
