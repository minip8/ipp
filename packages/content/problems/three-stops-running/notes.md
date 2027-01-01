**Approaches**
- For every trio, go through all visitors and look for it: far too slow with many trios.
- Filter the whole list once per visitor: O(visitors * scans), also too slow when most visitors have few scans.
- Expected: group the scans by visitor, sort each group by time, slide a window of three over it and put the trios in a **set per visitor**. Then add 1 per trio in each set to one overall count, and sort the result. O(n log n) time, O(n) space.
- Same idea without groups: sort everything by (visitor, time) and look at three neighbouring rows with the same visitor.

**Common wrong turns**
- Counting a trio every time it occurs instead of once per visitor.
- Sorting by time only and sliding the window over scans of different visitors.
- Taking every choice of three scans in order. That is a different, well-known question; here the three must be directly after one another. Worth checking that the candidate asks.
- Building a key by joining the numbers without a separator: stops 1, 12 and 11, 2 look the same.
- Forgetting the tie order, or sorting ascending by count.

**Hint ladder**
1. What would you do if there were only one visitor?
2. How do you get each visitor's scans together and in order?
3. A visitor goes round the same loop all day. Where do you make sure this counts once?

**Follow-ups**
- The scans do not fit on one machine. Partition by visitor, so that all scans of one visitor are on one machine, and produce that visitor's distinct trios there. Then partition by trio and add up. Counts can already be added up on each machine before they are sent, because after the first step no visitor is on two machines.
- One visitor (a test pass, say) has a huge share of the scans. Sort that group on disk; the window itself needs only three scans, but the set of distinct trios can still be large.
- Only the top `k` trios are wanted: a heap of size `k` instead of a full sort. Each trio's count must be complete first, since the top `k` of the separate machines before the second step can miss a trio that is fairly common everywhere.
- Scans keep coming in, some of them late. A late scan falls between two others and can remove up to two trios as well as add up to three, so keep a count per visitor and trio, not a set.
