**What this is testing**
Reading unfamiliar code against a specification, without being led astray by code that is only ugly. One thing is wrong.

**The fault**
`HoldShelf.remove_expired` (`removeExpired` in C++) takes expired holds from the front of the shelf and stops at the first that has not expired. That would be right if the holds expired in the order in which they were put there. They do not: a supporter's hold lasts 5 days and an ordinary one 2. A supporter's copy in front keeps every later hold on the shelf too long, for any tool, and the next member waits for nothing.

Fix: look at all holds. Or keep them in a heap by last day.

**Odd, but harmless**
- `== True`, and `not (a >= b)` for `a < b`.
- The waiting list is kept back to front: `join` inserts at the front and `next` takes from the back, so it is still first come, first served. `position` counts from the back to match.
- `find` goes on after a match, and `leave` walks backwards. A member is there at most once.
- `(day - 1) % 7 == 6` is the same as `day % 7 == 0`: with Monday as day 1, Sundays are 7, 14, 21.
- The fee is added up one day at a time, with the cap inside the loop. All fees are equal, so that gives the same as a cap at the end.
- `max(0, loan_count - 1)`: a loan exists, so the count is at least 1.
- `request` puts the member on the waiting list even when a copy is free, and serves the list at once. A free copy means that nobody waits, so the member gets it.
- `_release` counts the copy as free and `_serve` takes it again.

**How to work through it**
1. Read the rules, then the public methods, then the small classes.
2. For each class, ask what it assumes about its data and who guarantees that.
3. Run the failing sample by hand, and compare `report` with the rules day by day.

**Common wrong turns**
- "Repairing" a decoy, for example turning round only one end of the waiting list.
- Rewriting the program. Ask for the smallest change and for the reason.
- Patching the symptom: serving the waiting list every day changes nothing, because the copy is still on the shelf.

**Hint ladder**
1. Which sample fails, and which number is wrong first?
2. Who should have lost their copy on that day? Where does that happen?
3. In which order do the holds lie on the shelf, and in which order do they expire?

**Follow-ups**
- Which tests would have caught it? (Both kinds of member on the shelf at once. Also a check against a slow, obvious model with random calls.)
- What would you tidy up first, and how would you make sure that nothing changes?
- The program is off for three days and then calls `nextDay` three times. Is that the same as jumping three days at once? (No: a copy that passes to the next member on the first of those days starts that member's time then.)
- Thousands of holds: a heap by last day, with cancelled ones dropped when they come up.
