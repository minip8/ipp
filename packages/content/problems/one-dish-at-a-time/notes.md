**Approaches**
- A plain array and an index: right if every removal before or at the index moves it back, but finding and removing a dish is O(n).
- Number the dishes as they are added, with a counter that only grows. Keep an ordered map from number to dish, a hash map from dish to number, and the number shown last. `next` is the first key above that number, or the smallest key. O(log n). Removing the dish on screen needs no special case, because the number stays a valid place.
- A doubly linked list with a hash map from dish to node makes every call O(1). When the dish shown last is removed, the cursor moves back to the dish before it, or to a sentinel in front of the list.

**Common wrong turns**
- Moving the cursor forward when the current dish is removed: `next` then steps once more and skips a dish.
- Moving the cursor forward and wrapping at once when the current dish was the last one. A dish added before the next call should come next, not the first of the menu.
- Marking dishes as removed and skipping them in `next`: after many removals each round walks over all the dead entries.
- Storing the last dish instead of its place. If it is removed and added again, the screen jumps to the end of the menu.
- Giving a dish a new place when it is added while still on the menu.

**Hint ladder**
1. What do you have to remember about the dish shown last, if that dish may disappear?
2. Could each dish get something at `add` that never changes and tells you its order?
3. Which lookup does `next` need on those numbers, and which structure offers it?

**Follow-ups**
- Several threads call `next`, `add` and `remove`. (One lock around each call is enough to start with, as the calls are short. Note that `next` writes too, because it moves the cursor, so a read-write lock does not help it.)
- The program restarts. What do you store? (The dishes with their numbers, the counter and the number shown last. Write the changes to a log or a table. Losing the last cursor write only repeats a dish, so it may be saved less often.)
- Many screens share one menu. (One shared ordered map and one cursor number per screen. With the linked list, every cursor on a removed node would have to be moved.)
- Dishes have weights and heavier ones should be shown more often.
