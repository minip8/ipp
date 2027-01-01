This is the first part of the reported interview, with the web given as data. In the reported version the candidate gets a `fetch(url)` that returns links, and the second part is to make the crawl concurrent. Keep at least a third of the time for that discussion.

**Approaches**
- Expected: graph search (breadth or depth first) from `start` with a set of seen addresses. Cut the fragment, compare the host, check the set, then open. O(total length of the addresses), plus sorting the answer.

**Common wrong turns**
- Comparing hosts with "starts with" or "contains": `http://fern.org.evil.net/` and `http://moss.net/?to=fern.org` are other hosts.
- Ending the host only at `/`: `http://fern.org?page=2` and `http://fern.org#top` have no path.
- Cutting the fragment after the check against the set, so one page is opened several times.
- Not cleaning `start` itself.
- Marking a page as seen when it is opened instead of when it is queued: it can be queued many times, and with threads it is fetched twice.
- Deep recursion: a chain of 2000 pages is too deep for Python's default limit.

**Hint ladder**
1. What is the smallest thing you must remember so that two pages linking to each other do not loop for ever?
2. Write the two helpers first: an address without its fragment, and its host.
3. At which moment should an address be marked as seen?

**Part two: several threads**
- Simplest sound design: one coordinator owns the set of seen addresses and submits fetches to a pool. Workers only fetch and hand back links, so the set needs no lock.
- If workers share the set instead, "is it there? then add it" must be one step under a lock. The fetch itself happens outside the lock, or the crawl is serial again.
- **When is it finished?** When no fetch is queued or running. An empty queue is not enough: a running fetch may still return new links. Count outstanding work: add one before submitting, take one off only after the links of that page have been submitted.

**Follow-ups**
- *A fetch fails or never returns.* The outstanding count must go down in every case (`finally`), or the crawl never ends. Put the time-out on the network call, since a Python or C++ thread cannot safely be killed from outside. Retry a limited number of times, with growing pauses.
- *How many threads?* Fetching is mostly waiting, so more threads than cores is fine. The limit is what the site tolerates, then memory and sockets. Measure, and keep a cap per host.
- *Several machines.* Split the addresses by a hash of the whole address, since here the host is always the same. The owner of an address decides whether it is new. Finishing now needs a count of outstanding work across machines.
- *How would you test for races?* A fake `fetch` with chosen delays that counts calls per address. Hold one fetch back while the queue is empty and check that the crawl does not return early; let many pages link to one new page at the same time and check that it is fetched once.
- *Should `http://fern.org` and `http://fern.org/` be one page?* On the real web, yes. Discuss which normalisations are safe: an empty path, upper-case hosts, default ports.
