Somebody remembers a line of a song, but not every word of it. `line` holds the words they remember, in the right order. `words` holds all the words of a songbook.

The line **can start** at index `i` if there are indices `p[0] < p[1] < ...`, one for each word of `line`, such that

- `p[0] = i`,
- `words[p[j]]` equals `line[j]` for every `j`, and
- each index is at most `gap` larger than the one before it: `p[j] - p[j - 1] <= gap`.

Any words may stand between the chosen ones, including words of `line`. The same word may occur more than once in `line`, and then each occurrence needs its own index.

Return every index at which the line can start, in increasing order. If there is none, return an empty list.

**Example**

```
words = ["row", "boat", "the", "boat", "go", "home", "row", "home", "boat"]
line  = ["row", "boat", "home"]
gap   = 3
answer = [0]
```

The line can start at 0 with the indices 0, 3 and 5. It cannot start at 6: the only "boat" after it is the last word of the book.

**Constraints**

- `1 <= words.length <= 10^5`, `1 <= line.length <= 10`
- Every word has 1 to 20 lowercase letters.
- `1 <= gap <= 10^5`
