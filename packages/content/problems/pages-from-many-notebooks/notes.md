In the interview the candidate often chooses the cursor. Here it is fixed as the last sighting of the page, so that every answer is unique. Ask what else it could have been.

**Approaches**
- Merge everything for each page and skip to the cursor: right, but every page costs O(N log k) for `N` sightings in `k` notebooks.
- Merge once in the constructor, then find `after` in the merged list by binary search. Simple and fast for notebooks that never change, and it passes here. It needs a second copy of everything and all the work before the first page, and a new sighting means an insertion into the long list.
- Expected: for each notebook find the first line after the cursor by binary search, put these lines in a heap, and pop `size` times, each time pushing the next line of the same notebook. O(k log N + size log k) for a page, with nothing stored but the notebooks.

**Where each notebook resumes, for the cursor `[minute, watcher, line]`**
- The watcher of the cursor: at `line + 1`.
- A lower watcher: after all its lines with this minute, as they came before the cursor.
- A higher watcher: at its first line with this minute, as it comes after the cursor.

**Common wrong turns**
- Only the minute as the cursor: sightings of the same minute are then repeated or lost when a page ends between them.
- The same binary search for all the other watchers, lower and higher. It fails only when a page ends inside a minute that several watchers share.
- Keeping the reading position inside the object: two visitors then disturb each other.
- An offset as the cursor ("skip 300"). It works while nothing changes, but one earlier sighting added between two calls shifts every later page by one.

**Hint ladder**
1. You have the first lines of all notebooks. Which sighting comes first, and what do you need to know after you took it?
2. A visitor comes back with the last sighting they saw. Where does their next page start in the notebook of that watcher?
3. And in the other notebooks? What if they hold the same minute?
4. How do you find these places without walking through the notebooks?

**Follow-ups**
- The cursor as a list with the next unread line of every notebook: no binary search is needed, but it grows with the number of notebooks, and every index a caller sends has to be checked. The last sighting always stays small.
- New sightings are added between two calls. If they are added at the end of a notebook and come after the cursor, they turn up on a later page. If they come before it, a visitor who has passed that place misses them, but nothing is repeated and nothing else is lost. To hide later additions altogether, store when each sighting was added, put the time of the first call in the cursor and leave out what was added since.
- A sighting is deleted, perhaps the one in the cursor: compare by `(minute, watcher, line)` instead of looking it up, and give each sighting a fixed number in place of its position, as positions shift.
- Pages backwards: the same with the last line before the cursor and a heap that gives the latest.
- The notebooks are on different servers: ask each for at most `size` sightings after the cursor and merge the answers.
