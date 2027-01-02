**What this is testing**
Turning a rule in words into state and waiting conditions, and noticing that the obvious version lets readers keep a writer out for ever.

**Approaches**
- Expected: under one mutex keep `readers` (inside), `writing` (true or false) and `writersWaiting`. A reader waits while `writing || writersWaiting > 0`. A writer adds itself to `writersWaiting`, waits while `writing || readers > 0`, and takes itself off again. The last reader to leave wakes a writer. A writer that leaves wakes everybody.
- Two condition variables, one for each kind, save useless wake-ups. One with "wake all" is also right.
- A turnstile: one extra lock that both pass through first. A writer keeps it while it waits for the readers to leave, which stops new readers. Short and elegant. Fairness is then that of the extra lock.

**Common wrong turns**
- No count of waiting writers: with a steady stream of readers the count never reaches 0 and the writer starves. `writerComesBetween` and `writerAmongReaders` show it.
- Forgetting to take a writer off the count of waiting ones when it goes in: readers then wait for a writer that is gone. (Counting it only after a first check that failed is fine, as long as the mutex is held from the check to the count.)
- `unlockRead` that always wakes one thread from a shared condition variable: it may be a reader that has to go back to sleep, and the writer sleeps on.
- `unlockWrite` that wakes only a writer, or only one reader.
- Holding the inner mutex for as long as the reader is inside: readers are then one at a time.

**Hint ladder**
1. Which three facts decide whether somebody may go in?
2. Write down the exact condition for a reader and for a writer before any code.
3. Readers A and B take turns so that one is always inside. What happens to a writer, and which fact would have to stop B?
4. Who has to be woken when the last reader leaves, and who when a writer leaves?

**Follow-ups**
- Can readers starve now? How would you let waiting readers in after each writer?
- A reader wants to become a writer without leaving. What if two try at once?
- Every reader writes to the shared count. What does that cost with 32 cores, even if nobody ever writes the data?
- For small data that is read constantly, use a sequence number: the writer makes it odd, writes and makes it even; a reader reads the number, the data and the number again, and starts over if it changed or was odd. Why does a reader never block the writer here, and what may the reader not do with the data?
- Readers walk a linked list while a writer removes nodes. When may a removed node be freed if the readers take no lock?
