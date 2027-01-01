In the interview this starts without clashes: group the items, then list all combinations in order. Let the candidate finish that first and add the clashes as the next step.

**Approaches**
- Expected: group the names by kind, sort the kinds and the names within each kind, and build the puppet kind by kind with backtracking. Before adding a part, check it against the parts chosen so far. The puppets come out in the right order without a sort at the end.
- All combinations first (nested loops over a growing list, or `itertools.product`), then drop those with a clash. Right, and fast enough here: 20 parts give at most 1458 puppets (six kinds of 3 parts and one of 2). The work does not get smaller when there are many clashes.
- Keep the clashes as a set of names for each part, or as a bit mask for each part. With masks, one `&` with the mask of the chosen parts is the whole check.

**Common wrong turns**
- Keeping the order of the input for kinds or names. Only sorted kinds and sorted names give the order asked for.
- Storing a clash in one direction only: `[a, b]` must also be found when `b` is chosen first.
- Adding the same list object to the result every time and changing it afterwards. Each puppet needs its own copy.
- Forgetting to take the last part off again before trying the next one.
- One nested loop for each kind, for a fixed number of kinds.

**Hint ladder**
1. Which kinds are there, and which parts belong to each? What is a handy form for that?
2. Suppose the parts for the first two kinds are chosen. What is left to do?
3. In which order must you try kinds and parts so that the result needs no sorting?
4. At what moment can you know that a clash rules a puppet out?

**Follow-ups**
- The number of puppets without clashes: the product of the numbers of parts for each kind.
- Hand out one puppet at a time. Without clashes, keep one index for each kind and count up like a mileage counter, the last kind fastest. With clashes, a generator around the same backtracking.
- The puppet at position `p` without clashes, without listing the others: read `p` in a number system whose digits have the numbers of parts as their bases.
- Is there any puppet at all? With clashes there is no known method that is fast for every large input: already with three parts for each kind this contains the colouring of a graph with three colours.
- A kind is optional: add an empty part to it that clashes with nothing.
- "A needs B" rules: if B's kind comes later in the order, the check has to wait until that kind is filled.
