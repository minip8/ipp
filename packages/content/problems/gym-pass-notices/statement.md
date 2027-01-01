A gym texts its members about their passes. Return the log of everything that is sent or changed, in order.

`passes[i] = [name, tier, start, length]`: the pass of member `name` starts on day `start` and **ends** on day `start + length`. Every name appears once.

`changes` lists what happens later, in order of day. A change is one of:

- `[day, name, "tier", newTier]`: the member moves to another tier. Log the line `switched`.
- `[day, name, "extend", days]`: the end of the pass moves `days` later. Log the line `extended`.

On each day, first all changes of that day are made, in the order given. Then, for each member in the order of `passes`, a notice goes out if one is due **on that day**:

| notice | when it is due |
|---|---|
| `started` | the day the pass starts |
| `reminder` | 7 days before the day the pass ends, unless that is before it starts |
| `ended` | the day the pass ends |

If two notices are due for one member on the same day, `started` comes before `reminder`. What is due depends on the end day as it stands on that day, after that day's changes. A notice that has been sent stays in the log, so a member whose pass is extended after a reminder can get a second one. A reminder whose day has already passed is not sent late.

Each line has the form `"<day> <name> <tier> <word>"`, with the member's tier at that moment. A `switched` line shows the new tier.

**Example**

```
passes  = [["ana", "basic", "0", "30"], ["bo", "gold", "20", "5"]]
changes = [["10", "ana", "tier", "gold"], ["25", "ana", "extend", "10"]]

0 ana basic started
10 ana gold switched
20 bo gold started
23 ana gold reminder      7 days before day 30
25 ana gold extended      the pass now ends on day 40
25 bo gold ended
33 ana gold reminder      7 days before day 40
40 ana gold ended
```

**Constraints**

- `1 <= passes.length <= 10^4`, `0 <= changes.length <= 10^4`
- `0 <= start <= 10^9`; `length` and `days` are from `1` to `10^5`
- Each change falls after the day the pass starts and before the day it ends at that moment
- Names and tiers are lower-case words of 1 to 10 letters. A member may have several changes on one day
