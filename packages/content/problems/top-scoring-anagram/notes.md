**Approaches**
- Compare `letters` with every word on each call: 10^4 calls times 10^4 words.
- Group the words by their sorted letters and score the group on each call: fast until one group holds most of the words.
- Expected: the answer depends only on the multiset of letters, so settle it once. In the constructor, map the sorted letters to the best word seen so far. A call sorts its letters and looks them up: O(L log L), or O(L + 26) with the 26 letter counts as the key.

**What to ask for**
A good candidate asks these before coding; the statement answers them, so ask why they matter.
- Does the word itself count? If it did not, one word per group would not be enough.
- What happens on a tie, and when there is no anagram?
- Can the dictionary or the points change?

**Common wrong turns**
- Scoring the sorted key instead of the word. The score depends on the order of the letters, which is why anagrams differ.
- Counting squares from 0, so the first letter earns nothing.
- On a tie, keeping the first word listed instead of the alphabetically smallest.
- Starting the best score at 0 and replacing only on a higher one: with letters worth 0 points, the word is never stored.
- Letter counts joined into a key without a separator: 1 and 11 look like 11 and 1.

**Hint ladder**
1. Which words can be the answer for both `"tea"` and `"ate"`?
2. What do all anagrams of a word have in common that could be a key?
3. How much of a group do you still need once the constructor is done?

**Follow-ups**
- The word itself does not count: keep the best two different words per group. Show that two are enough.
- Return the best `k`: sort each group once, or keep a heap of `k`.
- Words are added and removed while the game runs: a sorted set per group.
- The scoring function is passed in by the caller and is slow. How often do you call it, and when?
- The best word that uses only some of the letters: walk all sub-multisets, or test every group's counts. Which is better for 7 tiles and 10^5 words?
