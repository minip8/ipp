**Approaches**
- Pupil by pupil, trying every free instrument: up to 40 * 39 * ... * 31 ways, about 3 * 10^15. Remembering the set of used instruments does not help enough: there are more than 800 million sets of 10 out of 40.
- Expected: turn it round and go **instrument by instrument**, with a bitmask of the pupils who already have one. For each mask keep the number of ways and the best total. An instrument is either left over or given to one pupil who likes it and is not in the mask. With `m` instruments and `n` pupils this is O(m * 2^n * n), about 400,000 steps.
- The best total alone is an assignment problem (Hungarian algorithm or min-cost flow), in polynomial time. That does not count the ways: counting matchings is #P-hard in general, so the exponential part is expected.

**How it is built up in an interview**
1. Count the ways.
2. Add the points, in the same pass.
3. Say what to return when it is impossible.

**Common wrong turns**
- Putting the larger side in the mask. Ask which side is small.
- Updating the table in place from small masks to large ones: one instrument is then given to several pupils. Go from large masks to small ones, or use a new table.
- Forgetting that an instrument may be left over.
- Using `ways == 0` as the test for "impossible". The count is reduced modulo a prime, so it could be 0 although ways exist. Keep `best = -1` as the mark.
- Taking `best` as 0 for masks that cannot be reached: a pupil with no instrument then looks fine.
- Counting only the ways that reach the best total. That is a different question (see below).

**Hint ladder**
1. There are two sides, pupils and instruments. Which one is small enough to remember a subset of?
2. Process one instrument. What are all the things that can happen to it?
3. What must you know about the earlier instruments to decide about this one? Not which were used, but who has one.

**Follow-ups**
- How many ways reach the best total? (Keep the count of best ways per mask: replace it on a better total, add on an equal one.)
- Return one best way. (Store the choice for each instrument and mask, and walk back.)
- There are several copies of an instrument. (Process each copy's turn together so that equal copies are not counted as different: for `c` copies, give them to a subset of at most `c` pupils.)
- 40 pupils and 10 instruments? (There is no way at all, since each pupil needs their own.) And 40 of each? (The best total is still easy with an assignment algorithm; the count is not.)
