**Approaches**
- Take every stretch between two neighbouring times in the input and count the trips that cover it: O(n^2).
- Expected: a sweep. Add 1 at every `out` and take away 1 at every `back`, in order of time. Apply **all** changes at one time before looking at the count. If it has just become `x`, a period opens here; if it was `x` and no longer is, the open period closes here. If it was `x` before and is `x` again, nothing happens, and the two parts are joined without extra code. O(n log n).
- Equally good: emit every stretch with count `x`, and extend the last answer if it ends where the new one begins.

**How it is built up in an interview**
1. The largest number of boats out at once, which is the same sweep with a maximum. Ask whether a boat that comes back at 5 meets one that leaves at 5.
2. The periods with exactly `x` boats. Let the candidate find the case where one boat replaces another.

**Common wrong turns**
- Opening and closing periods after each single change. One boat in and one out at the same time then splits a period, or creates an empty one such as `[5, 5]`.
- Handling a `back` before an `out` at the same time, and thinking that this is enough. It gives the right maximum in part 1, but here the count still dips from 2 to 1 and back to 2.
- Finding the periods with *at least* `x` boats. Here a period also ends when one boat **more** goes out, and a new one may open when a boat comes back.
- The heap of return times from the "how many rooms" problem. It gives the peak by looking only at the times when a boat goes out, but periods also open and close when boats come back.
- Stepping through the minutes: times go up to 10^9.

**Hint ladder**
1. At which times can the number of boats change?
2. Two boats come back and two go out at the same moment. What should your code see?
3. What do you need to remember between one such time and the next?

**Follow-ups**
- Allow `x = 0`. What is the answer before the first trip and after the last? (Empty time has no end, so the question needs an opening and a closing time.)
- Many values of `x` for the same trips. (One sweep that puts every joined stretch in a list for its count. There are fewer than `2n` stretches, so all lists together are O(n).)
- The total time with exactly `x` boats, for every `x`. (The same sweep; add the lengths per count.)
- Trips arrive live, in order of time. (The sweep already works that way, but a period may only be reported once time has moved past its end, because another change at the same time can still arrive.)
