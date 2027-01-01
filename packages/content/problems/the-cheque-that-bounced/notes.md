**Approaches**
- Scan all unsold copies for every buyer: O(events^2) when there are many copies of one title.
- Expected: for both parts, one min-heap per title, ordered by price and then by copy number. `trade` pushes on a `0` row and pops on a `1` row if the top is within the limit. `repair` walks over the buyers once with new heaps for the returned copies. Every buyer pushes and pops at most one copy, so both parts are O(events log events).

**A second solution, good for testing**
Run the day again without the bounced buyers and compare what each buyer pays: the differences are exactly the rows of `repair`. Before every buyer, the copies left in the second run have the same prices as the copies left in the first run plus the pile. A buyer takes the cheapest of them, and that is their old copy unless the pile has a cheaper one. (Which of two equally cheap copies somebody holds can differ, the amounts cannot.) If a candidate finds this, ask for the argument.

**How it is built up in an interview**
1. `trade` with one title, then with many.
2. One bounced cheque and one later buyer.
3. The chain: the swapped copy helps the next buyer.
4. Buyers who got nothing.

**Common wrong turns**
- Not putting the swapped copy back on the pile, which ends the chain after one step.
- Starting with all bounced copies on the pile. A copy must not reach somebody who bought before it was returned.
- Swapping at equal prices, which gives rows with amount 0.
- Letting a bounced buyer swap as well.
- Popping the top before comparing with the limit, and losing a copy that is too dear for this buyer.
- Offering copies that were never sold in `repair`. Nobody can gain from them: each was there when the buyer asked and was no better than what they got, or came later.

**Hint ladder**
1. What do you need from the unsold copies of a title, and how often?
2. Work through one bounced cheque by hand. After the first swap, what is different for the next buyer?
3. What has to be on the pile at the moment you look at buyer `k`?

**Follow-ups**
- How many rows can a single bounced cheque cause? (One for every later buyer of that title: with copies for 1, 2, 3, ... each buyer moves down one.)
- The families who brought the books must be paid too. (Compare which copies are sold before and after the repair. With one bounced cheque, at most one copy changes from sold to unsold: the one that is left on the pile.)
- Another cheque bounces the next morning. (Keep the state after the first repair, or run again from the log with the longer list.)
- A family takes an unsold copy back during the day. (Mark it and drop marked copies when they reach the top of the heap.)
