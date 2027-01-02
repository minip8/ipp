**What this is testing**
The smallest useful lock-free structure: two counters, each with one writer. Most of the time should go into the explanation of the memory order, because the code is short and the tests cannot check it.

**Approaches**
- Expected: raw memory for `capacity` objects, a counter `pushed` that only the producer writes, and a counter `popped` that only the consumer writes. Both only grow; `counter % capacity` is the slot. Full: `pushed - popped == capacity`. Empty: they are equal. `tryPush` constructs the item in its slot with placement new and then publishes `pushed`. `tryPop` moves the item out, destroys it in the slot, and then publishes `popped`.
- `vector<optional<T>>` as storage is also right, and saves the placement new. `reset()` the slot after the move.

**Memory order**
- The producer stores `pushed` with release, and the consumer loads it with acquire: when the consumer sees the new count, it also sees the finished item.
- The consumer stores `popped` with release, and the producer loads it with acquire: when the producer sees the slot as free, the destruction of the old item is finished. Candidates often forget this direction.
- Each side can load its own counter relaxed.
- On x86, relaxed stores here would usually seem to work, because the processor keeps the order of stores. The compiler may still reorder, and an ARM processor does.

**Speed** (cannot be tested here)
- Put the two counters on different cache lines. Otherwise each store by one thread takes the line away from the other (false sharing).
- Keep a copy of the other side's counter, and load the real one only when the queue seems full or empty. Then most calls touch no line of the other thread.
- A capacity that is a power of two turns `%` into `&`.

**Common wrong turns**
- Indices that wrap at `capacity`: full and empty look the same. One free slot solves it, but then one item less fits.
- One shared `size` counter: correct with an atomic add, but both threads write it all the time.
- Publishing the counter before the item is constructed or moved out.
- Moving from the argument before looking whether there is room: the caller loses the item.
- `new T[capacity]` needs a default constructor, and leaves moved-from objects alive.

**Hint ladder**
1. Which variables does the producer write, which the consumer? Can each have only one writer?
2. How do you tell a full ring from an empty one if all slots may be used?
3. The consumer sees that there is one more item. Why may it be sure that the item is finished?
4. And why may the producer be sure that the slot is free?

**Follow-ups**
- How would you show that false sharing costs something? Measure both layouts with the two threads on different cores.
- Several producers: what breaks first?
- How does the consumer learn that no more items come, and that it has seen the last one?
- A constructor of `T` throws in `tryPush`. What state is the queue in?
- What should a thread do that finds the queue full or empty: spin, yield or sleep?
