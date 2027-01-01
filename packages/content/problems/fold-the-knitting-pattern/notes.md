**Approaches**
- Expected: one pass with a stack gives the closing line of every header. Keep one `folded` flag per header. To walk over the visible lines, start at the first line; from a folded header jump to the line after its closing line, otherwise go to the next line. `render`, `fold` and `unfold` all use this walk. O(lines) per call.
- Keeping a separate list of visible lines and cutting pieces out of it also works, but unfolding has to put back the right lines, with the inner blocks that are still folded.
- A tree of blocks with a recursive render is fine too. Nesting can be 1000 deep, which is close to Python's default recursion limit.

**How it is built up in an interview**
1. Match the braces and report each block's first and last line.
2. Render with line numbers and marks.
3. Fold and unfold by visible line number.
4. Nested blocks keep their state. With one flag per header this needs no new code, which is the point of the design.

**Common wrong turns**
- Storing a `visible` flag per line. Unfolding the outer block then shows lines of inner blocks that are folded.
- Using `n` as an index into the original lines.
- Going on from the closing line instead of the line after it, so that a folded block still shows its `}`.
- Recording blocks when they close and returning them in that order: inner blocks close first, the answer is sorted by header.
- An out-of-range `n`, or a second `fold` of the same block, must return `false` and change nothing.
- Losing the spaces at the start of a line.

**Hint ladder**
1. When you meet a `}`, which open block does it belong to?
2. What is the least you have to remember about folding so that the whole view can be worked out from it?
3. Standing on a visible line, which line is the next visible one?

**Follow-ups**
- Blocks given by indentation: a line is a header if the next non-empty line is indented deeper, and the block ends before the first later non-empty line that is not. The same stack, holding indentations. The view does not change.
- Several braces on a line, as in `} else {`, or braces in comments and strings: what belongs to a block then? The first step becomes a small tokenizer.
- Broken input: report the line of a `}` without a block, or of a header that is never closed.
- A million lines and very many calls: a segment tree over the lines that stores how many folded blocks hide each line. Folding adds 1 to a range, and every node keeps its smallest value and how many lines have it, so the `n`-th line with value 0 is found in O(log n).
- "Fold all" and "unfold all"; show in the header how many lines are hidden; edit lines while blocks are folded.
