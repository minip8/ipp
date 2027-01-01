**Approaches**
- Only balances matter: what each friend lent minus what they borrowed. Friends with balance 0 need no repayment and drop out.
- Search: take the first open balance, settle it in full with each friend of the opposite sign in turn, and recurse. Right, and fine for about 8 open balances, but it grows like a factorial.
- Expected: think of groups. A group of `k` friends whose balances add up to 0 can be settled with `k - 1` repayments. So the answer is the number of open balances minus the **largest number of disjoint groups that each add up to 0**. Find that number with a DP over sets: `groups[S]` is the maximum of `groups[S without i]` over the members `i`, plus 1 if `S` itself adds up to 0. O(n * 2^n), about 230,000 steps for 14 friends.

**Why this is the minimum**
- *Enough:* in a group of `k`, let one friend with an open balance settle it in full with any other member. One friend is done, the rest still add up to 0, and the last repayment settles two at once: `k - 1` in total.
- *Needed:* draw a line for each repayment of any solution. Each connected part adds up to 0, and a part with `k` friends has at least `k - 1` lines. So the number of repayments is at least the number of friends minus the number of parts, and the parts are disjoint groups that add up to 0.

**Why the DP is right.** Let `S` add up to 0. Take any split into the most groups and remove one member `i`: only the group of `i` is lost, so `groups[S without i]` is at least one less than the best for `S`, and the `+ 1` restores it. It is also never too high: what remains of `S` after removing the groups found in `S without i` adds up to 0 as well, and contains `i`. If `S` does not add up to 0, some member is in no group and can be left out.

**Common wrong turns**
- Greedy, largest debt to largest credit. With balances `8, 6, -6, -5, -3` it pays 6 of the 8 first and ends with 4 repayments; 3 are enough.
- Settling equal and opposite pairs first is safe, but going greedy after that is not.
- Counting friends whose balance is 0.
- 32-bit sums: a balance can reach 10^13.

**Hint ladder**
1. Does it matter who lent to whom, or only what each friend is owed in the end?
2. How many repayments do `k` friends need at most, if they settle among themselves?
3. When can you save one more? What do you want as many of as possible?
4. There are at most 14 friends. What can you afford to compute for every set of them?

**Follow-ups**
- Return the repayments as well: remember which member was removed at each set, recover the groups, and settle each one with `k - 1` repayments.
- Move shares of several companies between accounts. A transfer moves one kind of share, so the kinds are independent: solve each alone and add up.
- The records are a 100 MB XML file. Parse it as a stream and keep only one balance per account and share, so that memory does not grow with the file. Add fractional quantities as decimals or scaled integers: with floats a balance that should be 0 may not be.
- 200 friends. The problem is NP-hard in general (deciding whether a set splits into groups that add up to 0 contains subset sum), so settle equal and opposite pairs, then use a greedy rule: at most one repayment fewer than there are open balances, and not always the minimum.
