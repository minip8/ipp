**Approaches**
- Expected: parse, sort by time with a stable sort, and walk through the entries with a map from (camp, item) to stock. Work out what is missing and compare it with the depot's stock before changing anything. O(n log n).
- There is no cleverer idea to find. Look at how the rules are laid out in code and whether the candidate tests each one.

**How it is built up in an interview**
1. Only add up the changes and print the stocks that are not 0, sorted.
2. Apply the entries in time order and refuse a withdrawal that would go below 0.
3. The depot covers the shortfall.

**Common wrong turns**
- Emptying the camp's stock first and then finding that the depot cannot help: a refused withdrawal must leave no trace.
- Sorting the raw strings or whole tuples. Time is a number (`"9"` is before `"10"`), and a tie goes by position, not by camp or amount.
- Letting the depot cover itself. Its own stock is then counted twice, and it can go below 0.
- Taking another item from the depot, or one depot total for all items.
- Refused withdrawals or emptied stocks left in the output as 0.
- 32-bit sums: a stock can reach 10^13.
- In C++, `stable_sort` or an index in the key; plain `sort` does not keep ties in order.

**Hint ladder**
1. Write down the stocks that one withdrawal can change.
2. When exactly do you know that a withdrawal will go through?
3. What should happen if the camp asking is the depot?

**Follow-ups**
- Report how much each camp owes the depot for each item, and pay the debt from later deliveries first.
- List the refused entries with a reason.
- Entries arrive live and some arrive late. What has to be worked out again?
- Two withdrawals run at the same time and both need the depot: what do you lock, and in which order?
