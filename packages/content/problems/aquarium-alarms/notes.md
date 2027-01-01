**Approaches**
- Keep every alarm in one list and scan it for each question: correct, and worth having first. With 10^4 calls that is at most about 2.5 * 10^7 steps, but the list grows for ever.
- Expected, one structure per question:
  - `recent`: a queue of (time, tank). Drop from the front while the time is at most `time - 900`.
  - `thisHour`: three counters and the hour they belong to. A call in another hour resets them.
  - `busier`: a count per clock minute. Copy the last 15 into an array and find the next greater value with a stack of minutes still waiting for a busier one.

**Common wrong turns**
- Treating the three windows as one. `recent` slides by the second, `thisHour` jumps on the hour, `busier` uses whole clock minutes. An alarm can still be recent although its clock minute has already dropped out of `busier`.
- Resetting the hour counters only when an alarm arrives: a question in a new hour then reports the old hour.
- Leaving quiet minutes out of `busier`. They have a count of 0 and need an answer as well.
- Popping the stack on an equal count: the later minute must have strictly more.
- Answering `busier` while alarms arrive. The last minute is still growing, so an answer stored earlier can be out of date.

**Hint ladder**
1. Take the three questions one at a time. What is the least you must remember for each?
2. Times never decrease. Which alarms can you forget for good?
3. For `busier`, walk the minutes from early to late. Which earlier minutes are still waiting for an answer?

**Follow-ups**
- With 15 minutes two nested loops are fine. When does the stack matter? If the window is `w` minutes, it is O(w) per question instead of O(w^2).
- Bound the memory for the minute counts: a ring of 15 counters, each with the minute it belongs to, is enough.
- Alarms can arrive a few seconds late. The queue is no longer in order; keep a sorted structure, and add late alarms to the hour and minute they belong to.
- Many threads record alarms: one lock is the simple answer. What do readers see while it is held?
