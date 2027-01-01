**Approaches**
- Expected: a dictionary from (stall, method, day) to the pot's total, then one pass over the advances that keeps, for each pot, what is left and who received what. Sort the pots at the end. O((sales + advances) log).
- Scanning all sales for every advance also works, but is quadratic.

There is no trick here. The text is long, and the interview is about reading it well, getting a first part running quickly and changing it without breaking it.

**How it is built up in an interview**
1. Only the payments: one total per pot, sorted.
2. An advance buys a whole pot (`100%`): the money moves from the stall to the lender.
3. An advance buys a fixed part, and the stall keeps the rest. Ask what the list should show when the rest is 0.
4. An advance may be a percentage.

Let the candidate finish and run each part before giving the next. Good signs: questions about rounding and about claims larger than the pot before writing code, and a small function per step (read, add up, apply, print).

**Common wrong turns**
- Taking a percentage of what is left instead of the whole pot. Two advances of 50% must empty an even pot.
- Losing the original total by subtracting from it in place.
- Rounding through floating point: `total * 0.29` can land just below the exact value. Use `total * percent / 100` in whole numbers.
- 32-bit overflow: a pot can reach 10^11 cents, and 100 times that before the division.
- Leaving out a stall that has sold everything, or printing a lender who received nothing.
- Creating an empty pot while looking up an advance that matches no payment.

**Hint ladder**
1. What identifies one pot? Which of your structures has that as its key?
2. Work through two advances on one pot by hand. Which two numbers about the pot do you need?
3. Could reading, calculating and printing be three separate steps?

**Follow-ups**
- Rounding down favours the stall. How would you share the last cents if percentages that add up to 100 must leave nothing? (Largest remainder, with a fixed rule for ties.)
- Refunds make a pot smaller after lenders were paid. Who bears the loss? (A business decision: ask. One way is to carry the debt over to the stall's next pot.)
- An advance covers several days, or all methods. (Apply it pot by pot in a stated order and keep what is still owed on the advance.)
- What would you check in real input? (Missing fields, unknown stalls, an id used twice, amounts below 0, names that contain a comma.)
- How would you check a whole payout list? (For each pot, the lines must add up to the payments.)
