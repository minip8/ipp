**Approaches**
- A list of ties that every call searches: simple, but each call costs O(ties).
- Expected: nested maps `source -> relation -> target -> properties`, and a map from each relation to its reverse. `connect` writes the tie and, if the relation has a reverse, also `target -> reverse -> source`. Both places point to **one** shared record, or both are always written by the same small function. `linked`, `connect` and `disconnect` are a few map lookups; `outgoing` sorts the ties it returns.
- Also good: keep each fact once under a fixed form (for `taught_by`, turn it round to `teaches`; for a relation that is its own reverse, put the smaller name first). `outgoing` then needs an index by source and one by target.

**How it is built up in an interview**
1. Entries with properties, ties with properties, at most one per source, relation and target. Existence checks in constant time.
2. Callers must not be able to change the archive through a list they passed in or got back. The texts built here hide this, so ask about it.
3. Reverse relations and relations that are their own reverse. Both sides stay equal after `connect`, a second `connect` and `disconnect`.

The report says that there were two more stages, but not what they were. The first two follow-ups are likely ones.

**Common wrong turns**
- Updating the properties on one side only when the tie is made again, above all when it is made again from the other side.
- Calling `connect` for the reverse from inside `connect`: it never ends unless the second call is told not to go on.
- Removing a tie from an entry to itself with a relation that is its own reverse: both sides are the same place, so the second removal fails if it expects to find something.
- Listing such a tie twice in `outgoing`. That happens when the ties of an entry are kept in a plain list.
- Storing the reverse only as `teaches -> taught_by` and forgetting `taught_by -> teaches`.
- Creating empty inner maps while only reading, for example with a `defaultdict`: harmless for the answers, but memory grows with every question.

**Hint ladder**
1. Which question has to be answered fastest? What would you use as the key?
2. After `anna teaches ben`, what must be stored so that `outgoing("ben", "taught_by")` needs no search?
3. How can you make it impossible for the two sides to have different properties?

**Follow-ups**
- Remove an entry together with all its ties. (For relations with a reverse, the targets can be found from the entry itself. For the others you also need an index from target to sources; otherwise every entry has to be searched.)
- Everything within k steps of an entry over some relations. (Breadth-first search with a set of visited entries.)
- Declare a reverse after ties already exist. (Add the missing sides once. If both sides were already there with different properties, somebody has to decide which ones win: refuse, or take a clear rule.)
- Many threads. (A tie touches two entries, so one lock per entry needs a fixed order, for example by name. A single lock for readers and writers is a fair start.)
