**Approaches**
- Try every van for every delivery: `vans^drops` ways.
- Always send the van that is closest to the depot, and look for it among all vans: right, but O(vans * drops), up to 10^10 steps.
- Expected: the same choice with a min-heap of the places where the vans stand. For each delivery take the smallest place `p`, add `p + d`, and put `d` into the heap. O((vans + drops) log vans), or O(vans + drops log vans) if the heap is built in one go.

**Why the closest van is right**
The way out to `d` costs the same for every van, so only the ways back differ. Suppose a plan sends a van from `b` although another stands at `a < b`. Send the one from `a` instead. This saves `b - a` now, and afterwards the vans stand at the same places, except that one is at `b` and not at `a`. Follow the old plan from there, and use the van at `b` when the plan uses the one at `a`. That happens at most once and costs `b - a` more, and from then on the two are the same. So the change never costs more.

**Common wrong turns**
- Sorting the vans once and using them in that order. A van that has just made a short delivery can be the closest one again, as in the example.
- Sending the van that stands nearest to the address: it has to go back to the depot first, so being near does not help.
- Sorting the deliveries. Their order is fixed.
- Leaving the old place of the van in the heap, or paying the way back after a delivery as well.
- 32-bit sums. They reach 2 * 10^14.

**Hint ladder**
1. Which part of the cost of a delivery depends on the van you choose?
2. What has changed about the vans after a delivery?
3. Could it pay off to send a van from further away now, to keep the closer one for later?
4. What do you need to find quickly each time, and what do you have to add?

**Follow-ups**
- Return which van makes each delivery. (Keep pairs of place and van number in the heap, and say which van goes if two stand at the same place.)
- You may choose the order of the deliveries. (Nearest address first, with the same choice of van. Short deliveries leave vans close to the depot for the next one.)
- Both kinds of cost matter: a fixed price for each van that is used at all. (The closest van need not be right any more. With `k` vans chosen, they are the `k` closest at the start, but trying every `k` costs a full run each.)
- Deliveries may run at the same time, and the last one should be done as early as possible. (A different problem: what counts is the van that is busy longest, not the total. Already with two vans it is close to splitting a list of numbers into two halves with equal sums, for which no fast exact method is known when the numbers are large.)
