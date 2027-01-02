**What this is testing**
An ordinary breadth-first search in an unfriendly world. Watch how the candidate separates the two parts: a function that gets one page with all its failures, and a search that knows nothing about statuses.

**Approaches**
- Expected: search level by level. Get every page of a level, collect the words and the new addresses. If there are words, return the smallest; otherwise go on with the next level. A helper tries each page up to 4 times and returns a whole body or nothing.
- Depth-first search finds a word, but not the nearest, and asks for pages it does not need. With recursion it also runs out of stack in the long hall.

**How it is built up in an interview**
1. Every request works, no cycles. Return any word.
2. Cycles.
3. Failed requests, then damaged bodies.
4. The nearest word, and no unnecessary requests.

**Common wrong turns**
- Marking an address as seen when it is requested, not when it is found: two pages of one level both add it, and it is requested twice.
- Returning the first word found, although a smaller one may be on the same level.
- Trusting a damaged body: `next:/b,/bad` was cut off and really said `/badge`.
- Trying `404` again, or trying a page for ever.
- `next:;` split at the commas gives one empty address.
- "4 requests" read as one request and 4 more.

**Hint ladder**
1. Forget the failures for a moment. Which search finds the nearest page first?
2. Can you hide all failures in one function? What does it return for a page that never works?
3. When do you know that no other word is at the same distance?
4. Two pages lead to the same third page. When do you have to remember it?

**Follow-ups**
- Ten requests at a time. All pages of one level can be requested in parallel. What do the workers share, and when is a level finished?
- "At once" is not kind to a busy website. Waiting times that double, with some chance in them; respect for `Retry-After`.
- A page that never answers at all: a time limit for each request, and one for the whole search.
- Return the way to the word as well.
- How would you test it? The search only needs `get`, so a table of replies is enough.
- A million pages: what has to be in memory? What if the program stops half-way?
