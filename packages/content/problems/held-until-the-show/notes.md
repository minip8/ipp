**Approaches**
- Expected: add up the sales of each channel in a map, put the rules in a second map, then add `min(total * rate / 10000, cap)` for each channel with sales. O(sales + rules).
- Searching the list of rules for every channel also works, but takes O(channels * rules).

**How it is built up in an interview**
1. One total, one rate, one cap. Ask for test cases: below the cap, exactly at it, above it, and zero.
2. Several channels, each with its own rule.
3. Channels without a rule.

**Common wrong turns**
- Applying the rate and the cap to each sale instead of to the channel's total. The cap then limits single sales only, and rounding can lose part of a cent on every sale.
- Adding all channels without a rule together under one cap.
- Using the fallback when a channel's rate or cap is 0, because `0` counts as "missing" (`rate or fallback_rate`).
- Floating-point money: in doubles, `100 * 0.29` is just below 29 and is rounded down to 28. Multiply whole numbers first and divide last.
- 32-bit overflow: a channel's total can reach 10^13, and times the rate 10^17.

**Hint ladder**
1. What do you need to know about a channel before its cap can be applied?
2. Two channels have no rule of their own. Do they share a cap?
3. In which order do you multiply, divide and round?

**Follow-ups**
- Return the payout as well? The total of all sales minus what is held back. Compute it by subtracting, not with a second rounding, so that the two parts always add up.
- Refunds come in as negative amounts? A channel's total can fall below zero; then nothing should be held back. Also check how the language rounds when it divides a negative number.
- Some money is already being held from earlier payouts? Hold back at most `cap` minus that amount, and never less than zero.
- Rates that rise in steps with the total? Keep a sorted list of steps for each channel and add up the part of the total that falls in each.
- The rules change over time? Store with each payout the rule that was used, so that old results can be explained.
