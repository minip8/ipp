**Approaches**
- Every way to split: 2^(n-1) plans.
- Expected: dynamic programming over the pots still to be fired. `best[i]` is the smallest cost of firing pots `i` to the end. Try every first load `i..j` of at most `capacity` pots: `fee + waiting(i, j) + best[j + 1]`. O(n * capacity) time, O(n) space.
- `waiting(i, j) = (j - i + 1) * ready[j] - (ready[i] + ... + ready[j])`. Prefix sums give the sum at once. Or update it while `j` grows: one more pot makes all `j - i` earlier pots of the load wait `ready[j] - ready[j - 1]` longer.
- To rebuild the plan, store the size chosen for each `i` and follow the sizes from pot 0. Working from the back makes the tie rule easy: keep the largest size that reaches `best[i]`, as each later choice is already settled by the same rule.

**Why filling loads greedily fails**
With `ready = [0, 1, 100]`, `fee = 10` and `capacity = 3`, a full load costs 10 + 100 + 99 = 209. Firing pots 0 and 1 together and pot 2 alone costs 11 + 10 = 21.
The local rule "start a new load when letting the current one wait for the next pot costs more than the fee" fails too. With `ready = [0, 5, 6]`, `fee = 9` and `capacity = 2` it gives `[2, 1]` for 9 + 5 + 9 = 23, but `[1, 2]` costs 9 + 9 + 1 = 19. Which pots belong together depends on what follows.

**Common wrong turns**
- Working from the front and storing the last load of each prefix. The cost is right, but ties are then broken by the last load and not the first.
- Adding up the waiting of each load from scratch: O(n * capacity^2).
- 32-bit overflow: one load can wait about 10^11 minutes.
- Off by one in the number of pots in a load.

**Hint ladder**
1. Suppose somebody tells you how large the first load is. What is left to solve?
2. How many different leftover problems are there?
3. How do you get the waiting of a load with one more pot from the load without it?
4. What do you need to remember to print the plan, not only its cost?

**Follow-ups**
- No pot may wait longer than `W` minutes: stop growing a load once `ready[j] - ready[i] > W`. A load of one pot is always allowed, so a plan still exists.
- No capacity limit and large `n`: written from the front, the cost of ending a load at pot `j` is a line in `ready[j]` for each possible start, with slopes that change in order. The convex hull trick then gives O(n).
- Pots arrive live and the future is unknown. A common rule is to fire once the waiting so far has cost as much as the fee. With no capacity limit it never costs more than twice the best plan.
- The studio pays more for waiting pots that are urgent: give each pot a weight and keep prefix sums of weights and of `weight * ready`.
