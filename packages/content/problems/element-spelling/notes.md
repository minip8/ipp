**Approaches**
- Recursion that tries a one-letter and a two-letter tile at each position: exponential, since the number of spellings itself is.
- Expected: count by prefix. `ways[i]` is the number of spellings of the first `i` letters: add `ways[i-1]` if the last letter is a symbol, and `ways[i-2]` if the last two letters are. `ways[0] = 1`. O(n) with a set of symbols; only the last two counts are needed.

**How it is built up in an interview**
1. Can the word be spelled at all? Or: return one spelling.
2. Count the spellings. The candidate should notice that listing them cannot work for long words.
3. Words of 10^5 letters: no recursion, constant memory, a modulus.

**Common wrong turns**
- Starting with `ways[0] = 0`: the empty prefix has one spelling, the empty row.
- Comparing letters without bringing both sides to the same case.
- Greedy, taking the two-letter symbol whenever it fits. It can run into a dead end, and it finds one spelling at most.
- A memoised recursion as deep as the word: it overflows the stack on long input.
- Slicing the rest of the word at each step, which makes it O(n^2).
- Stopping when one count is 0. The next can still be positive: "he" with only `He`.

**Hint ladder**
1. What can the last tile of a spelling be?
2. Once the last tile is chosen, what is left to count?
3. How many earlier counts do you need to keep?

**Follow-ups**
- Return one spelling, or the one with the fewest tiles.
- List all spellings in alphabetical order. How do you avoid exploring dead ends?
- Symbols of any length, and thousands of them: what replaces the set? (A trie, walked from each position.)
- Each symbol can be used at most once. Why does the DP no longer work?
- Given a dictionary, find the longest word that can be spelled.
