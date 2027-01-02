**What this is testing**
Finding a boundary fault in a binary search, then finishing somebody else's program in its style. Let the candidate find the faults before writing `rank`; otherwise it is hard to tell old mistakes from new ones.

**The faults**
| where | what is wrong | effect |
|---|---|---|
| `first_at_or_after` | `high` starts at the last position, not behind it | if the window reaches past the last record, that record is missing |
| `first_at_or_after` | `<=` instead of `<` | records exactly at the start are missing, and records exactly at the end are in the window |
| `window` | a record is only compared with the one before it | a repeated record is counted twice if another one lies between |

`window` uses the same search for both ends. Once the search is right, the window is half-open without any `+ 1`.

**Why the search is right**
Everything before `low` is before the time, and everything from `high` on is not. The gap shrinks in each step, and at the end both are the answer. So `high` must be able to be the number of records.

**Expected solution**
Two binary searches, a set of whole records, then one pass with a sum and a set of species for each detector, and a sort by `(-score, -species, detector)`. For a window with `k` records that is O(log n + k log k).

**Common wrong turns**
- Repairing the symptom with `+ 1` in `window`. One end is then right and the other is not.
- Taking duplicates out by time and detector only. One detector can hear two calls in the same second.
- Removing duplicates after the sums have been made.
- Reversing a whole sort to get "higher first", which also turns the last rule round.

**Hint ladder**
1. Try a store with one record. What does the search return for a time after it?
2. What is the search meant to guarantee about the records before `low`?
3. Three records have the same time, and the first and the third are equal. What does `window` do?
4. How do you sort by three rules of which one goes the other way?

**Follow-ups**
- Consecutive windows that overlap a lot: move both ends forward and keep counts for each record and species, so that each record enters and leaves once.
- Millions of detectors, with records arriving all the time and a little late. (Keep only the open windows for each detector. Close a window when the latest time seen is past its end by the allowed delay; what comes later is dropped or reported.)
- How long must a record be remembered to recognise a repeated one? (As long as its window is open.)
- Only the top 10 of a million detectors. (A heap of size 10 rather than a full sort.)
- Which tests would you have wanted to find here? (A record exactly at each end, a window past the last record, an empty store, equal records with another one between.)
