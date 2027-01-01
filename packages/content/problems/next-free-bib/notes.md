**Approaches**
- Expected: do what the statement says. Keep a queue of runners with the number each wants now, and a hash set of the numbers that are taken. Each time a runner is turned away, their number has been taken by somebody else, and it is a different number each time. So a runner is turned away at most `n - 1` times, and there are at most `n(n + 1) / 2` turns, about 500,000. O(n^2) time, O(n) memory.
- The same with a list that is searched for taken numbers: O(n^3). With an array whose first element is removed by shifting: O(n) more per turn.

**Common wrong turns**
- Finishing one runner before the next, by counting up until a number is free. For `[7, 7, 7, 8]` this gives runner 1 the 8 that runner 3 gets in the real line. The same goes for union-find with "next free number": it is a faster way to get the same wrong answer.
- Letting a runner who is turned away ask for the next number at once.
- Returning the numbers in the order in which they were given out. The index has to travel with the runner.
- An array of flags indexed by number: numbers go up to 10^9 + 999.

**Hint ladder**
1. What do you have to remember about a runner who goes to the back of the line?
2. Which question do you ask at every turn, and what answers it in constant time?
3. How often can one runner be turned away?

**Follow-ups**
- There are 10^5 runners. (The line works in rounds: in round `r`, counted from 0, every runner who is still there asks for `wish + r`, in the original order. So number `x` goes to the one who asks for it in the earliest round. Of the runners with a wish of at most `x` and no smaller number, that is the one with the **highest** wish, and with equal wishes the one who stood in front. Go through the numbers upwards with a stack: push the runners who wish for `x`, the last one in line first, and pop one, who gets `x`. When the stack is empty, jump to the next wish. O(n log n) for the sorting.)
- Which numbers are given out does not depend on the order of the line, only who gets which. Why? (Of all the runners who ever come to want `x`, one gets it and the others go on to `x + 1`. So how many come to each number depends only on the wishes, and `x` is given out if at least one does.)
- There are only `m` bibs, and after the highest number comes number 1 again. (At most `m` runners get one; the rest would go round for ever, so stop when all bibs are gone. The jump over empty numbers in the fast solution needs care at the wrap.)
- A runner gives up after being turned away `k` times. (Easy in the simulation: store the count with the runner.)
