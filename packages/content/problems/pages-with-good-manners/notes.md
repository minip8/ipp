**What this is testing**
A client as people write it at work: exact rules for waiting, one clear place for retries, and no silent loss or doubling of data. There is no trick. Look for a clean split into "get one page", "all pages" and "make the rows".

**Approaches**
- Expected: a helper gets one page. Before each request it waits for the limit, after a failure it waits for the retry rule. The limit needs only the times of the latest `perSecond` requests, in a queue: if it is full, the next request is at the oldest time plus 1000. The main loop collects the deliveries by id, then sorts them once and writes the rows.
- A token bucket is the usual limiter in practice, but it is another rule: with a full bucket it lets through up to twice as many in one second.

**Common wrong turns**
- Counting requests per calendar second (0-999, 1000-1999): `perSecond` at the end of one and again at the start of the next.
- Spacing all requests by `1000 / perSecond`. That keeps the limit, but is later than allowed.
- Counting only the successful requests.
- Waiting for the limit and then the full retry time again, instead of whichever ends later.
- Waiting after the last failure, or trying a `403` again.
- Resetting nothing or too much: the count of failures is per page, the limit is for all requests.
- Sorting the finished rows as texts: `100,...` comes before `9,...`.
- Removing equal **rows** instead of repeated deliveries: one delivery may list the same plant and count twice.

**Hint ladder**
1. Write it for a server that always works. Which parts do you get?
2. You want to send a request now. Which earlier requests matter?
3. A request has failed. Where do you remember how often, and when is that forgotten?
4. Two rules say "not before". Which one wins?

**Follow-ups**
- Add chance to the waiting times. Why is that needed when a thousand clients fail at the same moment? How do you test it?
- The table does not fit into memory. If the server sorts by time, rows can be written as they come. If not, write sorted parts to disk and merge them. How much do you have to remember to find repeated deliveries?
- A filter `since`, to read only what is new. What about deliveries with exactly that time, or those that are entered late?
- The server changes to "next page" tokens. What does that do to pages that move, and to reading pages in parallel?
- The program stops on page 150. How can it go on from there?
- Plant names with commas and quotes: what must a row look like then?
