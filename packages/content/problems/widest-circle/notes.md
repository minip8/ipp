**Approaches**
- A map from each user to the set of their contacts, and a scan or a sort of all users on every question. Right, and a good first version; each question costs O(users) or O(users log users).
- `widest` in O(1): circles only grow, so remember the best user and compare it with each user whose circle has just grown. Nobody else can take the lead.
- Expected for `top(k)`: also keep the users in an ordered set by (circle from large to small, number). When a circle grows, take the old entry out and put the new one in, O(log users); `top(k)` reads the first k entries. In C++ that is `set<pair<int, int>>`. Python has no such set; a sorted list with `bisect` moves memory on each update, but is fast enough for these sizes.
- Without the rule for ties, updates can be O(1): a circle grows by one at a time, so keep one bucket of users per size in a linked list of sizes, as in an LFU cache.

**How it is built up in an interview**
1. `send` and `widest`, one receiver per message.
2. Make `widest` O(1).
3. `top(k)`, with a different k in each call. This rules out a heap of fixed size k.

**Common wrong turns**
- Counting messages instead of different people: the sets are needed.
- Adding the contact only to the sender. Receiving a message counts too.
- Making the receivers of one message contacts of each other.
- A new leader only on a strictly larger circle: with an equal circle and a smaller number the user also takes the lead.
- Changing a user's circle before removing the old entry from the ordered set, so that the old entry is no longer found.
- A heap with outdated entries: it works for `widest`, but `top(k)` has to pop entries and put them back, and must skip the outdated ones.

**Hint ladder**
1. What must you store about a user to know whether a message brings a new contact?
2. Whose place in the ranking can change when one message is sent?
3. Which structure lets you move one user and read the first few, without sorting again?

**Follow-ups**
- Rank users by the number of words they have written instead. (A count per user, no sets. It grows by more than one at a time, so the ordered set still works but the buckets lose their O(1) step.)
- Messages can be deleted. (Keep a count of messages per pair; the contact ends when it reaches zero. Circles can now shrink, so remembering only the best user is no longer enough.)
- Only the last 30 days count. (Keep the time of the latest message per pair, and a queue of messages by time. When one leaves the queue, drop the contact if it is still the latest for its pair.)
- Hundreds of millions of users. (Split the users over machines, send each message to the machines of both sides, and merge the first k of each. An approximate distinct count such as HyperLogLog saves memory if small errors are fine.)
