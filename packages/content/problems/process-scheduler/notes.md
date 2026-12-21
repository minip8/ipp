**Approaches**
- Expected: Kahn's topological sort with a min-heap instead of a queue. Keep a heap of **available** processes (every dependency finished) keyed by `(release, id)`. Repeatedly pop the top: if its release time is in the past it is exactly the ready process the rules pick; if it is in the future, nothing is ready (every available process has a later release), so the CPU idles to that time and the same process is the one that becomes ready first. Set `time = max(time, release) + duration`, then decrement the in-degree of its dependents and push those that reach zero. If fewer than n processes ran, there is a cycle: return `[]`. O((n + m) log n).
- Why one heap is enough is the interesting argument; a first version often keeps two structures (waiting on time, waiting on dependencies) and moves processes between them, which is also fine.

**Common wrong turns**
- Plain topological order ignoring release times, or a release-time order ignoring dependencies.
- Choosing by id first and release second.
- Advancing the clock to the next release time while a process with an earlier release is already ready.
- Not detecting the cycle (the loop just ends early) and returning a partial order.
- Overflow: time can reach 10^9 + 10^9, past 2^31 in C++ and Java.

**Hint ladder**
1. Ignoring release times, in what order could the processes run at all?
2. Among processes whose dependencies are done, which one should start next, and what if none has reached its release time?
3. Keep the processes whose dependencies are done in a structure ordered by (release, id). What happens to the clock when you take the first one?

**Follow-ups**
- k CPUs (a second heap of CPU free times).
- Report each process's start and finish time, or the makespan.
- Priorities that change while waiting (ageing), or preemption.
