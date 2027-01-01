**Approaches**
- Go through every day and check every member: this is the definition, but days go up to 10^9.
- Expected: take one member at a time. Between two of their changes the end day is fixed, so a reminder is sent in that stretch exactly if `end - 7` falls inside it. Collect lines with the key `(day, 0 for changes or 1 for notices, position)` and sort. O((passes + changes) log).
- Also good: a heap of planned notices. When a pass is extended, push the new ones, except a reminder whose day is already over. When a notice comes off the heap, drop it if it no longer fits the member's current end day. This works for a live stream of changes too.

**How it is built up in an interview**
1. Passes only: three notices per member, sorted.
2. Tier changes: later lines show the new tier.
3. Extensions: planned notices move.

**Common wrong turns**
- Working out the final end day first and planning all notices from it. That loses the reminder that had already gone out before the extension.
- Extending a pass on the very day of its reminder: changes come first, so that reminder is not sent.
- Extending by only a day or two after the reminder: the new reminder day is already over, and there is no second one. If the new reminder day is today, it is sent today.
- Using the final tier on every line instead of the tier on that day.
- Sorting the finished text lines: `"10 ..."` comes before `"9 ..."`.
- Sorting one day's lines by name instead of by position in the input.

**Hint ladder**
1. Leave out the changes. Which lines does one pass produce?
2. For one member, during which days is a given end day the valid one?
3. Which key puts lines of the same day in the right order?

**Follow-ups**
- Make the notices configurable: a map from offset to word, such as 14 and 1 days before the end or 3 days after it. Which parts of the code change?
- With 200,000 members, produce only today's notices. Index members by end day, so that each rule needs one lookup, at `today + offset`.
- The job crashes halfway and runs again. Record each sent notice under a key such as (member, end day, notice) so that nobody gets it twice.
- Members may cancel, or come back after the pass has ended. What should the log show?
- Changes arrive late or out of order.
