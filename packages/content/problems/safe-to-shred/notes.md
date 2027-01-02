**What this is testing**
The idea behind RCU and epoch-based reclamation: split "remove" into unlinking, which is at once, and freeing, which waits for a grace period. The list itself is given, so the time goes into the question who may still hold a pointer.

**Approaches**
- Expected: a global counter, the epoch. `enter` copies it into the reader's own slot, `leave` marks the slot as "out". `retire` stores the page together with the current epoch and then increases it, so later walks have a larger number. `collect` finds the smallest number among the readers on a walk, and shreds from the front of the queue while the page's number is smaller than that.
- Why the front is enough: pages are retired with growing numbers. If one has to stay, all later ones have to stay.
- A counter of walks for each reader, copied for each retired page: right, but `retire` then costs one step for each reader.
- A readers-writer lock also protects the pages. It makes the writer wait for the slowest reader, and every reader writes to the same lock word.

**The dangerous moment**
A reader reads the epoch, and is suspended before it writes its slot. The writer does not see it and shreds. That is fine, as long as the reader begins to follow pointers only after its slot is visible: the page was unlinked before the writer looked, so the reader cannot find it any more. This needs the full order "store my slot, then load the list" on one side and "unlink, then load the slots" on the other. Release and acquire do not give it: both sides need sequentially consistent operations or a fence. The tests cannot show a mistake here.

**Common wrong turns**
- Shredding only when nobody is on a walk. With many readers that moment may never come.
- A flag for each reader instead of a number: a reader who left and entered again still blocks the page.
- Increasing the epoch before storing the page's number, or comparing with `<=` where `<` is needed: one walk too few or too many is counted.
- `collect` goes through all waiting pages each time. One slow reader then makes every call slow.
- Waiting inside `collect` until the readers have left.

**Hint ladder**
1. Which readers can hold a pointer to the page at the moment when it is taken out? Can others get one later?
2. What do you have to remember about a page when it is retired, so that you recognise these readers later?
3. A reader leaves and enters again. How do you see that this is another walk?
4. Ten thousand pages wait for one slow reader. How much does `collect` have to look at?

**Follow-ups**
- The writer removes a page while a reader stands on it. Why must the page's own `next` pointer stay as it is?
- One reader never finishes. How much memory can pile up? Compare hazard pointers, where each reader announces the single page it stands on.
- Several writers.
- Why should the slots be on different cache lines?
- How does the Linux kernel know that a processor is not inside a walk, without any store by the reader?
