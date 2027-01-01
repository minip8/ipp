The judge only sees the results, so check in the code that it really is a skip list, and ask the candidate to draw one before writing it. `atLeast` is there because without it a table of counts answers everything.

**Approaches**
- Warm-up: a plain sorted linked list. Every call walks the list, O(n).
- Expected: nodes with an array of `next` links, one per lane, and a head node that is in every lane. One helper does the walk and everything else uses it: from the top lane down, go right while the next value is smaller than `value`, and note the node where you go down in `before[lane]`.
  - `search` and `atLeast`: look at `before[0].next[0]`.
  - `add`: pick a height at random, then link the new node in behind `before[lane]` for each of its lanes.
  - `erase`: unlink the node from each of its lanes, again with `before`.
- Copies, two ways. **A count in the node**: `add` and `erase` change the count, and only the first and last copy touch the links. **One node per copy**: nothing special in `add`, and `erase` removes the first node with the value, which is exactly the one behind `before[0]`. The count is simpler to get right and uses less memory. Separate nodes are needed if each copy carries its own data.
- Expected time O(log n) for every call, memory O(n). The worst case is O(n), but how likely it is depends only on the random heights, not on the values.

**Common wrong turns**
- Going right while the next value is smaller **or equal**. The walk then ends behind the node, and `erase` has no predecessor to work with.
- Taking the walk's start in each lane from the head again: that is O(n) in the lower lanes. It must go on from where the lane above stopped.
- `erase` with one node per copy: unlinking in a lane where `before[lane].next[lane]` is another node. Compare nodes, not values.
- Making the head only as tall as the tallest node so far, and not extending `before` when a taller node arrives.
- In C++, leaking the removed node or not writing a destructor. Ask who owns the nodes, and what copying the list would do.
- Fixed heights that depend on the value or on the number of calls. An unlucky order of calls can then make the list slow.

**Hint ladder**
1. You have a sorted linked list. What makes a search slow, and what would a second list with every second node bring?
2. Keeping exactly every second node is hard when nodes come and go. What could decide instead whether a node is in the upper list?
3. To link a node in, which nodes have to change? Can the search remember them?
4. What is the least you need to change if a value is added that is already there?

**Follow-ups**
- How tall should it get? (About log2 of the largest number of nodes for probability one half. There are at most 20001 different values here, so 15 or 16 lanes do.)
- One quarter instead of one half? (1.33 links per node on average instead of 2, and about the same expected search time.)
- Return the `k`-th smallest value, or how many are smaller than `x`. (Store with every link how many copies it jumps over, and add these up on the way.)
- Why would somebody choose this over a balanced tree? (No rotations. A change touches a few links near one place, which makes versions for many threads easier to write. Going through a range in order is a walk along the bottom lane.)
- Why might a sorted array or a B-tree still be faster? (Every step follows a pointer to memory that is probably not in the cache.)
- Somebody can see or guess the random numbers. (They can erase all tall nodes and leave a plain linked list. Use a seed that they cannot know.)
