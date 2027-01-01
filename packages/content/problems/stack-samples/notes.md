**Approaches**
- Expected: compare each sample with the one before it and find the length of their common beginning. Everything above it in the old stack ends, from the top down, and everything above it in the new stack begins, from the bottom up. The first sample is compared with an empty stack. The time is linear in the size of the input.
- The same with one running stack: pop until its length is the common length, then push the rest. This reads well and needs no special case for the first sample.

**Common wrong turns**
- Comparing the two stacks as sets of names. It misses recursion, where a name is on the stack several times, and a function that is at the same depth under another caller.
- Comparing position by position without stopping at the first difference: in the example, `parse` would count as the same call.
- Writing ended calls from the outside in. A call cannot end before the calls inside it.
- Closing the calls of the last sample. Nothing says that they ended.
- Mixing up the two lists when one is a beginning of the other: then only one kind of event is written.

**What the samples cannot tell**

A good question to ask the candidate. If `load` is in two samples in a row, it may have returned and been called again in between, and a call that fits between two stops is never seen. The result is the simplest story that fits the samples, not the truth.

**Hint ladder**
1. Two stacks in a row: which calls can still be the same?
2. If a call has ended, what do you know about the calls inside it?
3. In which order must the ends and the beginnings be written so that they nest properly?

**Follow-ups**
- Each sample has a time. Give every event the time of the sample where the change was seen. How far off can the length of a call be? Both ends are off by less than one interval, so a length is off by less than one interval in either direction.
- Ignore short-lived calls: report a call only if it is in at least `k` samples in a row. Its begin event is then known late but belongs at the earlier place. If a call has enough samples, so has every call outside it, so the result still nests.
- Samples arrive one at a time without end: keep only the last stack and write events as they come.
- Compute the time spent in each function, with and without the functions it calls. Take care to count a recursive function once per sample.
