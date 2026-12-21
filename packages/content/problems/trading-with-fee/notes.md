**Approaches**
- Expected: two-state dynamic programming, one pass. `cash` = best profit so far while holding nothing, `hold` = best profit so far while holding a share. Each day: `cash = max(cash, hold + p - fee)`, `hold = max(hold, cash - p)` (using the old or new `cash` both work, since buying and selling on the same day gains nothing). Start with `cash = 0`, `hold = -prices[0]`. O(n) time, O(1) space.
- Greedy variant: track an effective buy price, and when a later price exceeds it by more than the fee, take the profit and lower the effective buy price to `p - fee` (so a continued rise is not charged a second fee).
- Without the fee this is "sum every upward step"; ask why that no longer works.

**Common wrong turns**
- Summing every rise larger than the fee: pays the fee repeatedly during one long rise (in the example, selling at 3 then rebuying loses money).
- Charging the fee on both the buy and the sell.
- 32-bit overflow: profits can reach about 5·10^13.
- Initialising `hold` to 0 (as if a share were free).

**Hint ladder**
1. At the end of each day you are in one of two situations. What are they?
2. What is the best profit you can have at the end of day i in each situation, given day i - 1's values?
3. Write the two transitions: from holding to not holding (sell, pay the fee) and the reverse (buy).

**Follow-ups**
- At most k trades (DP over trades, O(n·k)).
- A one-day cooldown after selling.
- Return the trades themselves, not just the profit.
