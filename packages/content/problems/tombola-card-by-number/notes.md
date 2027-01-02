**What this is testing**
Counting before building. "Draw a random valid card" sounds like a simulation task, but the hard part is to make all cards equally likely. A numbering of the cards solves it: draw `k` uniformly and return card `k`.

**How it goes in an interview**
1. Ask for any random valid card. Most candidates choose 5 of 9 columns for each row and start again if a column is empty. On a 3 by 9 card with 5 numbers in a row, about 37 in 100 tries succeed.
2. Ask whether all cards are equally likely. With this method all **layouts** are, but not all cards: a layout where six columns have two numbers can be filled in `45^6 * 10^3` ways, one where three columns have three in only `120^3 * 10^6` ways, about a fifth.
3. Ask for a method that is exact. That is this problem.

**Approaches**
- List all valid cards in order: fine for tiny cards only. The real card has about `3.7 * 10^18`.
- Expected: `count(left, a, b, c)` is the number of ways to fill the last `left` columns if the rows still need `a`, `b` and `c` numbers. A column has 7 layouts (not empty); one with `m` numbers can be filled in C(band, m) ways. At most 9 * 6^3 states.
  Then build the card from left to right. Go through the possible columns in order (at most 285 for a band of 10), subtract the number of cards that begin with each, and stop where `k` falls inside.
- The same cell by cell, with the last number of the column in the state.

**Common wrong turns**
- Going through the layouts first and the numbers second. The order compares numbers: column `1, 2, 0` lies between `1, 0, 0` and `2, 0, 0`, which share another layout.
- Forgetting that rows with too many needs left cannot be finished (`a > left`), or that no row may get more than `perRow`.
- Counting from 0 in one place and from 1 in another: use `k <= ways`.
- 32-bit counts.

**Hint ladder**
1. How many valid cards begin with a given first column? What do you need to know about that column?
2. Two different beginnings leave the same needs in each row. What can they share?
3. You know how many cards begin with each possible first column. In which column does card `k` begin, and which number does it have among those?

**Follow-ups**
- How do you draw `k` uniformly up to a number that is not a power of two?
- Without a numbering: draw a layout with the right weight and then fill it, or draw layouts evenly and accept each with a probability in proportion to its number of fillings.
- The inverse: given a card, find its number.
- A strip of six cards that uses every number from 1 to 90 exactly once (with 9 and 11 numbers in the outer columns).
- How would you test a generator for uniformity?
