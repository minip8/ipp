**Approaches**
- One queue per person, filled at each move: simple, and reading is cheap. A move costs as much as the herd has followers, and the queues of people who never look keep growing: 50,000 followers and 50,000 moves are 2.5 billion entries.
- One log per herd, and for each person the place they have read up to in every herd they follow. A move is O(1). `news` looks at each followed herd, takes what is after the place, and sorts by a global move number. The cost is now with people who follow many herds and look often, mostly for nothing.
- Best: the log per herd, plus a list per person of herds that **have news**. Each herd keeps the followers who are up to date; the next move puts the herd on the lists of all of them and empties its own list. A person goes back to the herd's list on reading. Every such step is paid for by a `follow` or by a move that was returned, so a test costs O(calls + moves returned), plus sorting.

A plain queue per person is a fair first version. What matters is that the candidate can say who pays for it. The tests are too short to rule out the first two approaches; ask for the cost.

**Common wrong turns**
- Giving a new follower the herd's whole history on top of the position, so that the moves are counted twice.
- Returning the news herd by herd and not in the order of the moves.
- Keeping one read mark per person or per herd: it must be one per person **and** herd. Following a second herd must not lose unread news of the first.
- Following again: the place must jump to the end, and the person must not be entered as a follower twice.
- Creating a herd only at its first move, so that following it earlier fails.

**Hint ladder**
1. When a herd with very many followers moves, what has to be written down, and how often?
2. If a move is stored only once, what must be remembered about each follower?
3. How do you put the moves of several herds back into one order?
4. How could a person know which herds have news without asking all of them?

**Follow-ups**
- `unfollow(person, herd)`. With sets instead of lists, both for a herd's up-to-date followers and for a person's herds with news, it is O(1).
- The logs grow without end. Which entries can be dropped? (Those every follower has read; one slow reader can hold up all of them, so real feeds cap the log and send a slow reader a new position instead.)
- People only want the newest position, not every step. (Then the herds with news are enough, and no log is needed.)
- Moves and readers come from several threads. What needs a lock so that the position and the moves after it fit together?
