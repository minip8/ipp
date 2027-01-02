**What this is testing**
The usual path of this question: a spin lock, then why spinning is bad, then a lock that sleeps, and then the price of the system call. The heart is one bit of information: does `unlock` have to wake somebody?

**Approaches**
- Expected: three states. `0` free, `1` held, `2` held and somebody may be waiting. `lock` tries 0 → 1. If that fails, it repeats `exchange(2)`: if the old value was 0, it has the lock, and otherwise it sleeps while the word is 2. `unlock` does `exchange(0)` and wakes one thread if the old value was 2. `tryLock` tries 0 → 1 and nothing else.
- A woken thread takes the lock with 2 and not with 1, because it cannot know whether others still sleep. So the last one of a queue makes one wasted `wakeOne`. That is the one call which the statement allows.
- A second counter for the number of waiting threads also works, if it is raised **before** the last look at the lock word, with sequentially consistent operations.

**Memory order**
Taking the lock needs acquire, giving it back needs release, so that everything done inside is visible to the next holder. The tests cannot show a mistake here.

**Common wrong turns**
- Two states only: `unlock` cannot know whether somebody sleeps and must always wake.
- A woken thread sets the word to 1. Its `unlock` then wakes nobody, and the other sleepers are forgotten.
- `tryLock` as `exchange(1)`. When it fails, it has overwritten a 2, and the sleepers are forgotten.
- `if` instead of a loop around `wait`, which may return for no reason.
- `wait(word, 1)` without having set the word to 2 first.
- Storing 0 and then looking at the same word to see whether anybody waits: the 2 that said so is already gone.
- Yielding in a loop. Ask what happens with more threads than cores, or when the holder is suspended.

**Hint ladder**
1. Start with one atomic flag. What do the threads do that do not get it?
2. Who knows whether a wake-up is necessary? How can a waiting thread tell the holder before it goes to sleep?
3. What is the danger between looking at the word and falling asleep? What does `expected` do about it?
4. Three threads sleep and one is woken and takes the lock. What does it have to leave for its own `unlock`?

**Follow-ups**
- Is this lock fair? A thread that just arrives can overtake the one that was woken. Why is that usually good for speed?
- Spin for a short time before sleeping: when does it pay, and how long? Look with a plain load before the exchange (test, then test-and-set), and why?
- After `exchange(0)`, another thread may take the lock, release it and destroy it, and then `wakeOne` uses the address of a dead object. Why is that allowed for the real system call?
- The same lock for several processes. What if the holder dies?
- Priority inversion.
