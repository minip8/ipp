**Approaches**
- Expected: one record per account with its balance, its activity and a list of changes `(time, amount)`; a list of offers; a queue of offers by expiry time. The hold is the same for all offers, so they expire in the order in which they were made and a plain queue is enough.
- Every public method first **settles** the offers that expired up to `time`, and only then does its own work. The refund is written down with the time of the expiry, not the time of the call.
- `merge` joins the two change lists in order of time and re-points the open offers. `balanceAt` adds up the changes up to `at`.
- With at most 3000 calls, going through all offers or all changes in one call is fine. Correct rules matter more here than speed.

**How it is built up in the assessment**
The candidate sees one part at a time, against the clock. Many run out of time in part 3 or 4, so look for a part 1 that is easy to extend: one function that changes a balance and writes the history, and not the same lines in five places.

**Common wrong turns**
- Settling only in `accept`. `deposit`, `offer`, `mostActive`, `merge` and `balanceAt` also come after expiries; an offer can need the money that just came back.
- Dating a refund by the call that noticed it. `balanceAt` then gives wrong answers for the time in between.
- `<` instead of `<=` at the expiry time: at `t + hold` the offer is gone.
- Counting activity when the offer is made. An expired one must add nothing.
- Using up an offer number for an offer that failed.
- Merging balance and activity, but leaving open offers on the old id: the refund then goes to an account that no longer exists.
- Keeping the history as balances `(time, balance)` and only joining the lists on a merge. Balances of two accounts cannot be interleaved; changes can.
- Letting `open` reuse an id that was merged away.

**Hint ladder**
1. Nothing calls you when an offer expires. When is the first moment at which anyone could notice?
2. Which methods could notice it? Where do you put code that all of them need?
3. What do you have to write down on each change, so that an old balance can be found later?
4. Two accounts become one. What form of history makes joining them easy?

**Follow-ups**
- Millions of calls: store running totals next to the times and use binary search in `balanceAt` (a merge must then work the totals out again, or keep the histories apart and search each of them); keep a parent link from `gone` to `keep` (union-find) instead of re-pointing offers; keep the accounts in an ordered set by activity for `mostActive`.
- Each offer has its own hold. The queue becomes a heap ordered by expiry time.
- Payments that give 2% back a day later, with a query for the state of that bonus. It is the same mechanism: a future event in the queue, applied by the same settling step. What if the account was merged in the meantime?
- `balanceAt` should show what the book said at the time, before the merge, and not the sum. What must be stored in addition?
- Calls come from several threads. Settling changes accounts other than the one named in the call, so one lock per account is harder than it looks; start with one lock for the book.
