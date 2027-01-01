**Approaches**
- Take the first three crates that fit, or follow a rule such as "heaviest first": fast, but not always the best.
- Try every choice and go back: right, but the same crates can leave in many different orders. The large tests have hundreds of millions of sequences.
- Expected: remember the states that were seen. After `k` boats exactly the first `min(n, room + 3k)` crates have come onto the quay, so **how many crates of each weight are on the quay** says everything about what can still happen once `k` is known. Either a depth-first search with a memo on (boats sent, counts), or level by level: the set of all quays possible after `k` boats gives the set after `k + 1`. The answer is the last level that is not empty.
- Size: only 13 triples of weights add up to 15. With four crates of every weight all on the quay there are about 15,000 states in total; a smaller quay has fewer.

**How it is built up in an interview**
The reported round gives a small code base and an AI assistant. This problem is the solver in the middle of it.
1. Find and fix a failing test in the game.
2. Write a strategy that picks the next three cards. Start with a simple rule, then the search.
3. Play a thousand or more games with fixed seeds, report the share that is won, and raise it. Ask how the candidate checks the code that the assistant wrote.

**Common wrong turns**
- Triples of positions in place of triples of weights: two crates of 5 tonnes are the same choice, and the search does the work many times.
- A triple such as `3, 6, 6` or `5, 5, 5` needs two or three crates of one weight. Checking only that each weight is there is not enough.
- A memo on the order of the crates on the quay. Sort them or count them.
- Stopping the search at the first dead end and returning its length.
- Not refilling when fewer than three crates are left in the queue. Those that are left still come onto the quay.

**Hint ladder**
1. Which choices are really different? How many triples of weights can there be?
2. Two boats leave in the other order. What is different afterwards?
3. What is the least you must write down to go on from the middle of a game?

**Follow-ups**
- Return the boats as well. (Store for every state the triple that led to it, and walk back from the last level.)
- The queue is hidden. (Now it is a guess. Prefer triples with weights that are hard to use: 1, 2, 8 and 9 are each in only three of the 13 triples, 5 is in five. Or deal the unseen crates at random many times, solve each deal, and take the choice that wins most often.)
- A time limit per move. (Search depth first with the hard weights first, stop as soon as `n / 3` boats are reached, and fall back to the rule when time is up.)
- Is a change to the strategy better, or was it luck? (Play both on the same seeds and look at the games in which they differ.)
- Can all 36 cards always be cleared? (The total is 180, which is 12 times 15, so the sum does not rule it out. But with a small quay the order can: a quay full of 9s and 8s has no triple at all.)
