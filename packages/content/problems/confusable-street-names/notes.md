In the reported round the candidate works with an AI assistant on existing code: first a bug, then a plain version, then an input on which comparing all pairs takes too long. Here only the last step is judged.

**Approaches**
- Every pair: O(n^2) substring searches, 10^8 of them for 10^4 names. Too slow.
- Expected: put all names in a hash set. Cut every piece out of each name, except the whole name, and look it up. A name of 30 letters has 465 pieces. The work depends on the lengths of the names and no longer on how many others there are.
- A small gain: only cut pieces whose length occurs in the list.
- Trie of all names: from each position of a name, walk down until a name ends there or there is no way on. The same worst case, but most walks stop after a few letters. It costs more memory than the set.
- Aho-Corasick: one walk over each name, O(total letters) for everything. Not expected.

**Common wrong turns**
- Finding the name itself and calling every name confusable. Only the piece that is the whole name must be left out, not every piece that starts at the first letter or ends at the last.
- Checking only the start, or only the end, of each name.
- Sorting by length and still comparing all pairs: that saves half the work.
- In a trie, stopping at the first name that ends on the walk even when it is the whole name, or walking on to the longest one although any shorter one settles it.
- Returning the names that are contained instead of those that contain one.

**Hint ladder**
1. How many pairs are there for 10^4 names? How long is a single name?
2. Instead of asking every other name whether it is inside this one, what could you list about this name alone?
3. How do you check quickly whether a piece is a street name?

**Follow-ups**
- Return for each name all the names inside it: the same search without stopping early. Collect them in a set, because one name can occur twice ("anna" contains "a" and "n" twice).
- Very long names, say 10^5 letters in total in only a few names: there are at most about 450 different lengths, since 1 + 2 + ... + 450 is already more than 10^5. Use a rolling hash for each length, or Aho-Corasick.
- The set or the trie? The set is shorter to write and hashes every piece in full. The trie shares common beginnings and can give up early, but has a node per letter and poor memory locality in the worst case.
- New names arrive one at a time: a new one may contain old ones, which the set answers, and may be inside old ones. What extra index answers the second question, and how large does it get?
- Working with an assistant: which small cases would you run before you trust its faster version? Compare it with the plain version on random short names over two letters.
