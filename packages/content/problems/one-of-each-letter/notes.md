**What this tests**
A subset search that is exponential in the worst case, so the work is in the data representation and in cutting the search down. In the AI-assisted form of this round the candidate also has to check generated code: a small brute force to compare with finds the bugs quickly.

**Approaches**
- All subsets: 2^40 is out of reach, but it is the right thing to test against with up to 15 words.
- Greedy by length, longest or shortest first: wrong both ways. One long word can block two shorter ones that cover more, and short words can block a long one.
- Expected: drop the words that repeat a letter, turn the rest into 26-bit masks and keep only the first word of each mask. Then decide word by word, take it or leave it, with two cuts:
  - **Bound**: stop if the letters used so far plus all letters of the remaining words are not more than the best found.
  - **Memory**: stop if the same position was already reached with the same set of used letters.

**Why the tie rule holds**
Taking a word is tried before leaving it out, so the choices come up in the order of their index lists. Replacing the best only by something strictly larger keeps the first of them. Both cuts are safe: they only drop choices that cannot beat what was found earlier. For two words with the same letters, the one with the smaller index always gives the earlier list.

**Common wrong turns**
- Comparing words only with each other and forgetting a letter that occurs twice inside one word.
- Maximising the number of words, or the total length including words with repeats.
- Updating the best on "equal or larger", which returns the last of the tied choices.
- Sorting the words by length to find good choices early, and then returning positions in the sorted list or breaking the tie rule.
- Dropping the later of two anagrams is fine; dropping a word because its letters are a subset of another word's is not.

**Hint ladder**
1. Which words can you throw away before you start?
2. How do you test in one step whether a word fits with everything chosen so far?
3. When is it clear that the rest of the list cannot help any more?
4. Two different choices of words use the same letters. Do you have to continue from both?

**Follow-ups**
- Hundreds of words: branch on a letter instead of a word. Take the uncovered letter that occurs in the fewest remaining words; either one of these words is taken, or the letter stays unused. Allow 0 unused letters first, then 1, 2 and so on, and stop at the first success. The tie rule then needs a second pass that fixes the words one by one.
- A million words: after removing repeats and anagrams, how many different masks can be left at most? Fewer than 2^26, and far fewer for real words.
- Only the number of tiles is wanted: the tie rule goes away, and the words can be tried in any order, for example longest first, so that the bound cuts earlier.
- There are two tiles of each letter. A mask is no longer enough: use two bits per letter, and a word may now contain a letter twice.
- How would you test this? A brute force on small random lists with few letters, so that conflicts and ties are common.
