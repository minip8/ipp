**Approaches**
- Keep every alert; on each call check all the undecided ones against all others. Right, quadratic, and never frees anything.
- Expected: hold each alert until it is decided. `latest - delay` is a **watermark**: nothing earlier can still arrive.
  - A min-heap of the held alerts by `(time, arrival)`. While the top has `time + window < watermark`, take it out and show it unless it is marked as repeated.
  - For each text, the held alerts in order of time. A new alert only needs to look at its two neighbours in that order: if one is within `window`, mark both. An alert further away than a neighbour, but also within `window`, is within `window` of that neighbour and was marked before.
  - An alert can be forgotten as soon as it is decided. Any later arrival is at least at the watermark and so more than `window` away.
- O(log n) per alert, and memory only for the last `window + delay` seconds.

**How it is built up in an interview**
1. In order, show the first copy and hide those within ten seconds after it: a map from text to the last time shown.
2. Drop **all** copies. The answer for an alert is now known only later, so it must be held: a queue is enough while times never decrease.
3. Late alerts. The queue becomes a heap, and the clock becomes the watermark.

**Common wrong turns**
- Forgetting an alert once it is marked as repeated. It still makes a third copy repeated.
- Keeping one time per text: a late alert can land between two held ones, or before them.
- Using the time of the current alert as the clock. For a late alert that is in the past.
- `<=` in the wrong place: an alert exactly `window` away is a repeat, so equality is not enough to show.
- Emptying a text's list but leaving the text in the map: with all texts different, memory grows for ever.

**Hint ladder**
1. When do you know for sure that an alert will not be repeated?
2. What is the earliest time that the next alert can have?
3. For a new alert, which held alerts with the same text do you have to look at?

**Follow-ups**
- All texts are different and there are a million per second. What is in memory? Would a hash of the text do, and what can go wrong?
- No alert arrives for a while, so nothing is shown. Add a timer or a `tick(time)`.
- An alert arrives later than `delay` allows. Drop it, show it, or count it?
- Several machines: how do you split the stream so that copies meet?
