This is graph colouring as compilers do it (Chaitin's method with Briggs' improvement). The statement gives the rules so that there is one right answer. In an interview, start with the open question: "give neighbours different colours, with at most `k` colours", and see how far the candidate gets before you give the two passes.

**Approach**
- Keep for each variable the number of clashes left. Removing one lowers the count of each remaining neighbour by 1.
- Two priority queues: variables below `k`, by number; the others, by most clashes and then number. A variable moves from the second to the first when its count drops to `k - 1`, and never back.
- With a plain heap, push a new entry at each change and skip outdated ones when they come out.
- O((n + clashes) log n). Scanning all variables at each step is O(n^2 + clashes). That is fast enough for these limits, so ask for the queues as an improvement.

**Why remove the easy ones first?**
A variable with fewer than `k` clashes left can wait: when its turn comes in the second pass, only those neighbours can have a register, so at least one of the `k` is free. Only a variable removed when nothing was easy can end up in memory.

**Why not decide for memory at once?**
Such a variable may still be lucky, because its neighbours can share registers. In a ring of four with `k = 2` nothing is easy at the start, yet all four get a register (sample 2).

**Why a greedy method?**
For `k >= 3`, deciding whether `k` colours are enough is NP-complete, and no fast exact method is known. The greedy result can be worse than the best one: take two rings of four that share one variable, and `k = 2`. The shared variable has four clashes and is removed first. By the time it is assigned, its neighbours in one ring may hold register 0 and those in the other register 1. Two registers would have been enough. (For `k = 2` alone an exact answer is easy: colour each component alternately by BFS.)

**Common wrong turns**
- Assigning in the order of removal instead of the reverse.
- Counting clashes with variables that are already removed.
- Letting a variable in memory block a register (`-1` used as an index is a classic in Python).
- Using only the clashes at the time of removal in the second pass: in the reverse order these are the same neighbours, so it works, but the candidate should be able to say why.

**Hint ladder**
1. With `k` registers, which variables can you be sure to place, whatever happens to the others?
2. Set those aside. What has changed for the rest?
3. What changes in the counts after one removal, and how do you find the next variable without looking at all of them?

**Follow-ups**
- Variables are not equally important: one is used in an inner loop. (Give each a cost of being in memory and, when stuck, remove the one with the lowest cost per clash.)
- What happens after a variable is sent to memory? (Its uses become loads and stores, which need a register for a moment. Rewrite the code, build the clashes again and repeat.)
- `x = y` can be dropped if both are in the same register. (Merge them if they do not clash. A merged variable has more clashes, so merge only when it is safe, for example if fewer than `k` of its neighbours have `k` or more clashes.)
- The code has no branches, so each variable is needed during one interval. (Then the best answer is easy: go through the intervals by start and reuse registers that have become free.)
- Some variables must be in a given register, such as function arguments. (Fix them before the second pass and never remove them in the first.)
