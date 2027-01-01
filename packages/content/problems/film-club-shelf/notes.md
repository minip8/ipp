**Approaches**
- Scan all films for each question: O(films) every time, which the question rules out.
- Expected: sort the films by year once, with a stable sort. Binary search for the first film with `year >= first` and for the first with `year > last`; everything between them is the answer. O(log n + titles returned).
- For the genre, keep one such sorted list per genre, filled from the sorted list so that the order carries over. Filtering the year range afterwards is right, but reads many films when the range is wide and the genre is rare.
- A list of films per year works too: there are only 10^4 years, but a wide range then walks over empty years.

**How it is built up in an interview**
1. Clean rows and only the year range. The constructor may be as slow as the candidate likes.
2. A second filter together with the year.
3. Commas and quotes inside titles, then rows that are broken.

**Common wrong turns**
- Splitting each line at every comma. Read it character by character, with a flag for "inside quotes".
- Sorting by `(year, title)`, which breaks the order within a year.
- Losing an empty last field: `Title,1990,` has three fields, and is a good row with an empty genre.
- Accepting years such as `994`, ` 1994` or `-199` because the number parser does.
- Searching for `last` instead of for the first year after it, which drops films of year `last`.

**Hint ladder**
1. What could the constructor do so that the answer to any question lies in one piece?
2. How do you find the two ends of that piece?
3. Can the same idea serve one genre, without looking at the others?

**Follow-ups**
- Films are added after loading. Inserting into a sorted array shifts up to n entries; a balanced tree keyed by `(year, arrival number)` inserts in O(log n) and still walks a range in order. For rare additions, collect them in a small unsorted list that every question also checks, and merge it in when it grows.
- More filters, such as director and length. An index for every combination grows quickly. Keep one per attribute, start from the one that leaves the fewest films and check the rest on those.
- Only the number of films is wanted: the difference of the two positions, O(log n).
- Should bad rows be skipped in silence? Ask what the caller needs: a count, the line numbers, or a failed load.
