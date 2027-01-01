**Approaches**
- Expected: one index into the word, one into the label. On a letter, compare and move both. On a digit, reject `0`, read the whole number, and move the word index by it. At the end both indexes must be at the end. O(word + label) time, O(1) space.
- Also fine: expand the label into a pattern with wildcards and compare. It must check the size first, since a label of a few characters can stand for a billion letters.

**Common wrong turns**
- Returning `true` when the label ends but letters of the word are left.
- Moving past the end of the word and then reading from it.
- Treating each digit as its own number: `12` is twelve letters, not one and two.
- Rejecting every `0`: `10` is fine, only a leading zero is not.
- Overflow on a long number. Stop as soon as the number is larger than what is left of the word.

**Hint ladder**
1. Walk through `m5rd` by hand. What do you have to remember between two characters?
2. What should happen to your place in the word when you meet a number?
3. What must be true of both places at the end?

**Follow-ups**
- Write the shortest label for a word that fits no other word in a given list. (Try sets of kept letters; a bit mask of the positions where each other word of the same length differs makes the check fast.)
- Count the labels that fit a word of `n` letters: `2^n`, since each letter is either kept or skipped and neighbouring skips join into one number.
- The label may also hold `*` for any number of letters, including none. (Now there is a choice: dynamic programming over both positions, or go back to the last `*`.)
