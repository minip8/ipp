**Approaches**
- Build all strings, then parse and add up each one. There are `2 * 3^(n-1)` expressions, 13,122 for `n = 9`, so this passes. But it needs a parser, and that is where people lose their time.
- Expected: a depth-first search that carries the value along. Keep the position, the text, the `total` so far and the signed `last` number in it. For the next digit `d`:
  - `+`: total + d, and last becomes d
  - `-`: total - d, and last becomes -d
  - nothing: last becomes `last * 10 + d`, or `last * 10 - d` if it is negative. Take the old last out of the total and put the new one in.
- Just as good: at each step choose the whole next number, `d`, `d d+1` and so on, and its sign. Then nothing has to be taken back out of the total.

Time and memory for the answer aside, both visit at most about 20,000 states. Trying `-` in front first, and then `+`, `-`, nothing at each gap, gives the sorted order without sorting.

**Common wrong turns**
- Joining a digit to a negative number with `last * 10 + d`: -1 and 2 become -8 instead of -12.
- Joining to the total instead of the last number: 1 + 2 and then 3 becomes 33 instead of 1 + 23 = 24.
- Forgetting the `-` in front, or treating it as a sign for the first digit only.
- Cutting a branch because the total is already past the target. Later digits can bring it back.
- Checking the target before all digits are used.
- With one shared text buffer: not removing what was added before trying the next choice.

**Hint ladder**
1. How many expressions are there for nine digits? Is trying them all acceptable?
2. What can happen at one gap, and what changes in the value each time?
3. `+` and `-` are easy. What do you need to remember to be able to join a digit to the number before it?
4. Let the candidate follow 1, 1-2, 1-23 by hand: totals 1, -1, -22.

**Follow-ups**
- Only say whether an expression exists, or return any one. (Return true from the search and stop at the first hit.)
- Halve the work. (Turning every sign around gives the negative value, so search only the expressions without a `-` in front, and look for both `target` and `-target`.)
- Allow `*` too. (Choose whole numbers at each step and keep `last` as the last product: the total becomes `total - last + last * number`.)
- Any string of digits, with zeros. (Numbers such as 05 need a rule; usually they are not allowed.)
- Only count the expressions, for 40 digits. (Trying them all is hopeless. For each position, keep a map from total to the number of ways to reach it, and extend it by every possible next number. It helps only when many expressions share a total, and long numbers need big integers.)
