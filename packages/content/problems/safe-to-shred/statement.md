Several readers walk through a linked list of pages, again and again, and take no lock. One writer removes pages from the list. A removed page cannot be destroyed at once: a reader may be standing on it. But a reader who begins a new walk **after** the page was removed can no longer reach it.

Write `Shredder`, which decides when a removed page can be destroyed.

- `Shredder(readers, shred)`: the readers have the numbers `0` to `readers - 1`. `shred(page)` destroys a page.
- `enter(reader)`: the reader begins a walk.
- `leave(reader)`: the reader has finished this walk and stands on no page any more.
- `retire(page)`: the writer has just taken this page out of the list. Nothing is destroyed yet.
- `collect()` calls `shred` for every retired page that nobody can be standing on any more, each page once, in the order in which they were retired.

Somebody can still be standing on a page if a reader was on a walk when the page was retired, and is **still on that same walk**. Readers who entered later do not matter.

**Threads**

The writer calls `retire` and `collect`, and each reader calls its own `enter` and `leave`, all at the same time. No call ever waits for another thread: readers must be fast, and a reader may take very long for a walk. If a call of `enter` or `leave` happens at the same moment as a `retire` or `collect`, a page may be kept until a later `collect`. It must never be destroyed too early.

`enter`, `leave` and `retire` take constant time. `collect` may look at every reader once, but not at all the pages that have to stay.

**How the tests call it**

You write only `Shredder`. `enter`, `leave` and `retire` are called from a single thread, and `collect` returns the pages that were shredded during the call.

- `retireMany(first, count)` retires the pages `first`, `first + 1`, and so on.
- `collectOften(times)` calls `collect` `times` times and returns how many pages were shredded.
- `race(rounds)` takes a new `Shredder` and a real list. All readers walk in threads of their own. In each round the writer removes one page, retires it, puts in a new one and collects. When the readers have stopped, it collects once more. Returns how often a reader stood on a page that was already shredded, how many retired pages were never shredded, and how many were shredded again.

**Example**

```
Shredder with 2 readers
enter(0)
retire(7)
collect()   -> []       reader 0 may be standing on page 7
enter(1)
retire(8)
leave(0)
collect()   -> [7]      reader 1 came after 7 was removed, but may be on 8
enter(0)
leave(1)
collect()   -> [8]      reader 0 is on a new walk
```

**Constraints**

- `1 <= readers <= 15`
- at most `10^5` pages are retired in one test, all different, and `collect` is called at most `10^5` times
- a reader enters only when it is not on a walk, and leaves only when it is
