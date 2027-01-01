**Approaches**
- For each payment, go through all flags: right, but 10^8 steps at the limits.
- Expected: keep the **earliest** flag time for every (kind, name). A payment is refused if either of its two flag times is at or before its own time. Sort by time with a stable sort. O(P log P + F).
- Also fine: sort both lists and walk through them together with a set of flagged names. The loss then needs a sum of accepted cents per card and stall, and care with payments that are hit twice. The map of earliest times is shorter.

**The loss**
If an accepted payment's card or stall has any flag at all, its earliest flag comes after the payment; otherwise the payment would have been refused. So "flagged later" is just "is in the map", and testing both with one `or` counts each payment once.

**How it is built up in an interview**
1. Parse the payments and print them in order of time, all accepted.
2. Add the flags and refuse payments.
3. Add up what was lost.

Look at how the code changes between the parts: parsing, deciding and printing should be separate by part 2.

**Common wrong turns**
- Comparing times as text: `"90"` comes after `"120"`.
- Sorting the lines or whole tuples, so that equal times are ordered by id.
- Keeping the last flag for a name instead of the earliest.
- One map for cards and stalls together.
- `<` instead of `<=` when flag and payment have the same time.
- Adding a payment to the loss twice, or adding refused ones.
- A 32-bit total: it can reach 10^13.

**Hint ladder**
1. What is the one thing you need to know about a card to judge a payment?
2. What if the same card is flagged three times?
3. For an accepted payment, what can you say about the time of any flag on its card?

**Follow-ups**
- Payments and flags arrive live, in order of time. What do you keep to give the loss at any moment? (Accepted payments that are not lost yet, listed by card and by stall. A new flag moves those of its name to the loss, each payment only once.)
- Flags on any field, such as country or amount. What changes? (The map is keyed by field name and value; the fields of a payment become a dictionary.)
- A flag can be withdrawn at a later time. Is the earliest time still enough? (No: each name needs its list of flagged periods.)
- Lines with missing fields, text in the amount, or a comma inside a quoted name.
