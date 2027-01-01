The reported interview is about design, not about finding an algorithm. Passing the tests is half of it; read the code for where each rule lives.

**Approaches**
- An `if rule == ...` in `get` and `put`: passes, but every new rule edits the storage code, which is what the task asks to avoid.
- A policy object with `onInsert(key)`, `onUse(key)`, `onRemove(key)` and `victim()`. The cache owns the map and never looks inside the policy. LRU and FIFO are a linked list each, LFU is lists per use count; all O(1).
- The reference: the cache keeps three facts per entry (added, last used, uses) and a rule is only a **ranking function** over them. An ordered set or a heap with stale records gives the lowest rank in O(log n). A new rule of this kind is one line.

**Why the history matters**
A policy that is created at `setRule` has seen nothing. Either all policies run side by side all the time, or the facts are kept with the entries and the new policy is built from them. Let the candidate notice this; if they do not, ask what `"lfu"` should do right after a switch. Building is O(n log n), which is fine for a rare call.

**Common wrong turns**
- `put` on a present key evicting something, or not counting as a use.
- FIFO order changed by replacing a value.
- LFU ties broken by key or by insertion instead of by last use.
- Use counts surviving an eviction.
- Filling the new policy in map order, which is arbitrary.
- Evicting after inserting: under LFU the new entry, with one use, can evict itself.

**Hint ladder**
1. Which lines of the starting code know that the rule is LRU?
2. What does the cache have to tell a rule, and what does it have to ask?
3. What does a rule that arrives late need to know about the entries already there?

**Follow-ups**
- Make it safe for several threads. The cache should hold one lock around map and policy together: even a `get` changes the policy, and two separate locks let a victim be chosen that is already gone.
- Add "most recently used" and "random". Does the interface survive? Random has no ranking; it wants an array of keys with swap-remove, which fits the policy object but not the ranking function.
- Who creates policies: an enum, a factory, or the caller passing an object in? When is a template parameter better than a virtual call, and what does it rule out? (Changing the rule at run time.)
- Entries with sizes, or with a lifetime.
- How would you test a policy without the cache?
