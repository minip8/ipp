**Approaches**
- Compute everything in `map`: simple, but it calls `fn` at once and for positions nobody asks about.
- Store the parent and `fn`, and recompute on each `find`: lazy, but repeated queries and sibling arrays call the same functions again.
- Expected: each array holds its parent, its `fn` and a list of results so far. To get position `i`, walk up to the nearest array that already has it, then come back down, applying and storing one result per array. `map` is O(1); `find` costs O(length) plus one step per function call it makes.

**Why a plain list is enough for the cache**
`find` always goes from position 0 upwards, and getting position `i` of an array fills position `i` of every array above it. So each array's known results are always a prefix, and `i < len(cache)` tells whether `i` is known.

**How it is built up in an interview**
1. `map` and `find` without caching. Check that `find` stops at the match.
2. Count the calls when two arrays share a parent, then add the cache.
3. Chains too long for the call stack.

**Common wrong turns**
- Building the whole mapped list inside `find` and then searching it: calls are made to the right of the answer.
- Caching only in the array that was queried. Its siblings then repeat the shared parent's work.
- Copying the list of functions into each new array: `map` is then no longer O(1), and there is nowhere to keep the shared results.
- Recursion from child to parent. It fails in Python at about 1000 arrays, and in C++ it depends on the stack size.
- Using a special number such as `0` or `-1` for "not computed": any integer can be a real result.

**Hint ladder**
1. What is the least an array must remember for `map` to be finished?
2. To answer for one position, which earlier results do you need, and who could already have them?
3. How do you reach the nearest known result and come back without recursion?

**Follow-ups**
- Functions with side effects, or which depend on time? Delaying changes when they run, in what order and whether they run at all, and caching hides repeats. The class is only safe to use with pure functions.
- When is it better to join functions into one than to cache in each array? When the arrays in the middle are never queried or branched from: one cache at the end saves memory (chain length times positions otherwise).
- Many `find` calls on one array? Keep a map from value to first position for the computed prefix, and go on computing only if the value is not in it.
- Add `filter`. Positions no longer match the parent's, so each array also needs to remember how far it has read its parent.
- Several threads? Without a lock two threads may compute the same position. That is harmless for pure functions if the cache itself is written safely.
- Who owns the parents in C++? Shared pointers from child to parent. Freeing a long chain then recurses, so unlink it in a loop.
