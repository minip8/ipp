**What this is testing**
Working on a stream: what must be kept, when is a result final, and when can it be thrown away. The code is short, so expect it to be clean and leave time for the follow-ups.

**Approaches**
- Group the whole file by greenhouse and day, then print: right results, but at the wrong time and with all days in memory.
- Expected: one open day for each greenhouse, in a hash map: the date and the two highs so far. A line with another date for this greenhouse makes the old day final. Memory grows with the number of greenhouses only.
- The order at the end: in Python a dict keeps the order of insertion, so remove the old entry before adding the new one (assigning to an existing key keeps its old place). In C++ a linked list with a map of iterators, or a running number for each day and a sort at the end.

**Common wrong turns**
- Closing the days of all greenhouses when one date changes.
- Starting the highs at 0: wrong for a day with only negative readings, and a day without readings then looks like one with a 0.
- Losing the last field when it is empty. Splitting with `getline` on commas gives three fields for `a,b,c,`.
- Comparing numbers as strings.
- Forgetting the days that are open when the file ends, or keeping them for the next file.

**Hint ladder**
1. After reading a line, for which days can the result still change?
2. Which line tells you that a day at one greenhouse is over?
3. How much do you have to remember about a day that is not over?

**Follow-ups**
- One greenhouse stops sending for weeks. Its last day stays open. When would you give up waiting, and what if it comes back?
- Lines can arrive up to an hour late. What do you keep now, and when is a day final?
- So many greenhouses that one entry for each does not fit in memory. Sort the file on disk first, or split it into files by a hash of the name.
- Several readers, each with a part of the file: which results of one part are not final?
- The program is stopped halfway and started again. What do you save, and how do you avoid printing a result twice?
