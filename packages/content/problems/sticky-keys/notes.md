**Approaches**
- Generate every word the visitor may have meant and look it up: exponential in the number of repeated letters.
- Expected: cut both strings into runs of equal letters. A word is possible when both have the same letters in the same order of runs, and no run of the word is longer than the matching run on the screen. Cut `typed` into runs once, then each word costs its own length.
- Two pointers per word do the same without storing runs, but may read all of `typed` for every word.

**Common wrong turns**
- Testing whether the word is a subsequence of `typed`: `"bok"` is one of `"book"`, but so is `"bk"`, which drops a letter.
- Comparing the sets or the counts of letters: `"abba"` has two separate runs of `a`.
- Removing all repeats from both sides and comparing only that: `"booook"` would match `"book"` on the screen.
- Stopping at the end of the word without checking that all of `typed` is explained.
- Cutting `typed` into runs again for every word: 10^4 words times 10^4 letters.
- Returning a repeated dictionary word twice. Ask the candidate what they would expect before pointing to the rule.

**Hint ladder**
1. The screen shows `"aaa"`. How many presses could that have been?
2. Can letters from two different runs come from one press?
3. What is the least you need to know about `typed` to judge a word?

**Follow-ups**
- Also report, for each word, which letters were repeated and how many extra copies there were: the difference between the two run lengths.
- Many typed texts against one large dictionary: index the words by their sequence of run letters (`"book"` under `"bok"`), then compare run lengths only inside one entry. What if very many words share an entry?
- The keyboard can also miss a press now and then: allow one missing letter.
- Rank the possible words, for example by the fewest extra letters or by how common the word is.
