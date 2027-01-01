**Approaches**
- Try every order: fine for about eight shells, and useful to check a guess.
- Expected: with `D` kinds in total, first lay the cheapest shell of every kind, from the lowest points to the highest, so the `i`-th of them (from 1) scores `i` times its points. Then lay everything else at `D` times. One pass with a hash map for the cheapest shell per kind, then a sort: O(n + D log D).

**Why it is optimal**
Every order has `D` shells that are the first of their kind; the `i`-th of them scores exactly `i` times its points. Every other shell scores at most `D` times its points. So compared with `D * (sum of all points)`, an order loses at least `(D - i) * points` on the `i`-th first shell. That loss is smallest if each kind opens with its cheapest shell, and if the largest factor `D - i` meets the lowest points. The order above loses exactly this and nothing else.

**Common wrong turns**
- Laying all shells from cheap to expensive. With kinds `[1, 1, 2]` and points `[1, 2, 3]` that gives 1 + 2 + 6 = 9, but 1 + 6 + 4 = 11 is possible: a second shell of a known kind should wait.
- Opening with the most valuable kinds, because "big numbers first". They should get the big factors, which come last.
- Sorting the kinds by their sum or their number of shells. Only the cheapest shell of a kind matters.
- 32-bit overflow. The score can reach about 5 * 10^13.

**Hint ladder**
1. Which shells do not raise the number of kinds? When is the best moment to lay them?
2. What is left to decide is one shell per kind. Which one?
3. In which order do these go? Try two kinds first and swap them.

**Follow-ups**
- Return the order itself. (The sorted first shells, then the rest in any order.)
- Points may be negative. Where does the argument break? (A negative shell of a known kind wants a small factor, so it should follow the first shell of its kind directly instead of waiting for the end. Then the best order of the kinds depends on those shells too.)
- You may leave shells in the bag. (Nothing changes: all points are positive, and no shell lowers the score of another one.)
- The **lowest** total score. (All shells of a kind directly after its first one; then the question is the order of the kinds. Swapping two neighbours shows that the kind with the larger sum goes first.)
