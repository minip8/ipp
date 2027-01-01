**Approaches**
- Compare every pair of payments: O(n^2) and easy to get right. A good first version, and enough if the interviewer says there are at most 1000 rows. Here one card can have all 5000 payments, which is slow in Python.
- Expected: group by card and sort each group by minute. For each payment keep the window of payments from `minute - gap` to `minute + gap`, with a count per city. The payment is suspicious if the window holds more than one city. Both ends only move forward, so O(n log n) in total.
- Also good: on the sorted group, remember for each payment the nearest earlier payment in another city and the nearest later one. Only these two can matter.

**Common wrong turns**
- Comparing only neighbours after sorting. With Lyon at 0, Lyon at 10 and Paris at 50, the first payment is suspicious too, although its neighbour is in the same city.
- Marking only the later payment of a pair.
- Stopping after the amount check: a payment over the limit still makes a payment in another city suspicious.
- Comparing minutes as strings, or `<` where the rule says "at most".
- Collecting the lines instead of indices, so that two equal lines are mixed up.

**Hint ladder**
1. Which payments can affect a given payment at all?
2. If one card's payments are in order of time, where are the ones that matter for payment `i`?
3. What do you have to know about those, and how does it change when you go on to payment `i + 1`?

**Follow-ups**
- The rules change: three cities in a day, or a limit per card. How would you structure the code so that a rule is easy to add? (A list of rule functions, each of which gets one card's sorted payments.)
- Payments arrive one at a time in order of time. What do you keep, and when can you drop it? (Per card, only payments of the last `gap` minutes. An earlier payment may become suspicious later, so the result has to allow updates.)
- Say why each payment was flagged.
- Some lines are broken: missing fields, a minute that is not a number. Reject the file or skip the line?
