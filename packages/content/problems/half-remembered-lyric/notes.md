**Approaches**
- From every start, try every possible next word and recurse: exponential in the length of the line when words repeat.
- Keep the set of indices reachable after each word of the line, for one start at a time: right, but every start repeats the work of its neighbours.
- Expected: go backwards. Let `ok[j][i]` mean that the words `line[j..]` can be matched with `line[j]` at index `i`. That holds if `words[i] == line[j]` and some `ok[j + 1][p]` holds with `i < p <= i + gap`. Only the **nearest** such `p` after `i` matters: if that one is too far away, so are the others. Remembering it makes each check O(1), so O(n · m) in total for `n` words and a line of `m`.
- One pass is enough. Walk `i` from the end and keep, for each `j`, the nearest index seen so far from which `line[j..]` can be matched. That takes O(m) extra memory.

**Common wrong turns**
- Going forwards and taking the nearest next word. In the example the "boat" at 1 is nearest to the "row" at 0, but "home" is 4 places after it. Taking the farthest one within `gap` fails too: words `a b c b`, line `a b c`, gap 3.
- Scanning up to `gap` places for each pair `(i, j)`: O(n · m · gap).
- In the one-pass version, updating the entries from the last word of the line to the first. With a repeated word, index `i` is then used for two words of the line. Update from the first word to the last, so that entry `j + 1` still speaks about indices after `i`.
- Measuring `gap` from the first word instead of from the previous one, or counting the words in between (that number is one less than the difference).

**Hint ladder**
1. Suppose the line has two words. What do you need to know at each occurrence of the first?
2. With three words, which occurrences of the second word are worth reaching? When can you know that?
3. Of all the useful places after `i`, which one do you have to check?

**Follow-ups**
- Return the end of the shortest match from each start. (Store the earliest possible end next to each nearest index. The nearest usable index also has the earliest end: if a match from a later index ended sooner, the two matches would cross, and the first could continue along the second from there.)
- Count the ways to match instead. (The nearest index is no longer enough: keep a sum over a sliding window of `gap` indices for each `j`. The counts get large.)
- The book stays the same, and there are many questions "how close do these two words get?" (Store the sorted indices of each word once. Walk the two lists together, or search the longer one for each index of the shorter one, and remember the answers.)
- The book does not fit in memory. (The one-pass version reads it once, from the back. Reading forwards, keep for each `j` the most recent index that matches the first `j` words; that finds the places where a line can **end**.)
