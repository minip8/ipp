**What this is testing**
Whether the candidate sees that two reads are not one, and can argue that a fix holds for every interleaving instead of for the one they thought of.

**Approaches**
- Expected: read high, low, high again. If both highs are equal, the counter did not run over between them, so the low value belongs to this high. Otherwise try again; the last high read can serve as the first of the next round.
- Without a loop: if the highs differ, return `high2 * 2^32`. The counter passed exactly this value between the two reads of the high register. Right, with only three reads. Not expected, but worth praise.
- If the highs differ, read low once more and return it with the second high, without checking again. This looks wrong, as another long interrupt may come before that last read, but the value is still from the time of the call: the counter passed `high2 * 2^32` during the call, and if it has left that upper half since, it has passed all its low values too. A candidate should give this reason, not only say that it is unlikely.

**Common wrong turns**
- High then low, or low then high: wrong by nearly `2^32` in one direction or the other.
- Returning the second high with the old low: a time in the future.
- Guessing from the low half which high belongs to it: the second one if low is small, the first one if it is large. Right only while no interrupt lasts longer than half a turn. How long is that? At 1 GHz the lower half runs over every 4.3 seconds.
- In C++: shifting a 32-bit value by 32 (undefined), or adding a low half that was stored in an `int` and is negative.

**Hint ladder**
1. The counter is at `0x1FFFFFFFF`. Play it through: one read, one tick, the other read.
2. How could you notice afterwards that the counter ran over in between?
3. You noticed it. Which of the values you have can still be trusted?
4. Show that your answer holds if an interrupt of any length may come between any two reads.

**Follow-ups**
- Why must the registers be `volatile` in C? (Otherwise the compiler may read high once and use it twice, or change the order.) Is `volatile` enough on a processor that reorders reads? (For device memory mostly, otherwise a barrier is needed.)
- How can the hardware help? (Reading low also stores high in a second register, which is then read.) What goes wrong with that if an interrupt handler reads the clock too?
- How would you **set** the counter through two registers?
- Two processes share a 64-bit value with one writer. What has this to do with a sequence lock?
