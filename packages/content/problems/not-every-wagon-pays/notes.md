**What this is testing**
Understanding an algorithm well enough to repair it: what each step promises, and why the result is the best. Ask for an explanation of `best_change` before any repair.

**The idea of the program**
Loads and wagons are the two sides of a graph, and the best set of pairs is a matching of highest value. The plan grows by one pair at a time. Each step looks for the best change: a new wagon goes to a load; if that load had a wagon, that one moves on to another load, and so on, until a load is reached that was not carried. This is a longest path, found by repeated improvement as in Bellman-Ford.

If each step takes the best change, the plan is the best one for its number of pairs, and the gains never grow from step to step. So the program can stop at the first gain that is not positive.

**The faults**
| where | what is wrong | effect |
|---|---|---|
| `bestProfit` | stops only when no change is left | the plan grows to as many pairs as possible, also at a loss |
| `profit` | `leaves >= latest` | a wagon that leaves exactly at the latest time is not used |
| `best_change` | the profit of the pair that is given up is not subtracted | changes look better than they are, so bad ones are chosen, and moves can go round in a circle and leave one wagon with two loads |
| `best_change` | goes through the carried loads once | a longer chain of moves is found only if the loads happen to be in the right order |

**What is right**
- Each pair is valued at price minus rent. A wagon that moves costs its rent before and after, so the rent cancels out.
- Pairs that lose money are not left out. They do no harm: as long as only changes with a gain are made, the plan never holds such a pair, because without it the smaller plan would have been better.
- `total` adds up the final plan and does not rely on the gains.
- Once repaired, going round in circles never pays: a circle that gains would mean that the plan was not the best for its size.

**Another solution**
The Hungarian method on a square table, filled up with zeros. A pair that does not fit, or that loses money, counts as 0, which means "not booked". O(n^3) for n = 60.

**Common wrong turns**
- Only leaving out pairs that lose money. That ends the losses of single pairs, but one more pair can still lower the total of the others.
- Greedy: always the best pair that is left, without moving wagons. The third sample shows that it fails.
- Repeating until nothing changes while the old profit is still not subtracted: that may never end.

**Hint ladder**
1. When does the program stop? When should it?
2. Work through the third sample: which move makes room, and what does the plan lose by it?
3. Load A is improved after the program has already looked at it. Who uses the new value?
4. Can the next step gain more than this one did?

**Follow-ups**
- Wagons and loads are added and withdrawn all the time, and the best profit is asked for in between. (Solve it again for each question, at 60 by 60; or repair the old plan with one or two such changes for each event.)
- A wagon that was planned turns out to be taken. (Remove it and look for changes again. Book the pairs first that would cost most to lose.)
- A wagon can carry several loads. What changes? (If sizes add up, it is no longer a matching but a packing problem, which is hard in general.)
- How would you test such a program? (Small random cases against one that tries everything; the samples alone would not show the single pass.)
