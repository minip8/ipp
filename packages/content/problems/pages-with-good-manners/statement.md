A plant nursery publishes its deliveries page by page. Read all pages and turn the deliveries into a flat table, without annoying the nursery's small server.

Implement `fetchRows(perSecond, source)`. The object `source` has three methods:

- `now()` returns the time in ms. The clock starts at 0 and is simulated: it moves only in `sleep` and `get`.
- `sleep(ms)` waits for that many ms (0 or more).
- `get(page)` requests a page and waits for the reply. Pages are numbered from 1.

A reply has a `status`, a number `retryAfter`, a list of `deliveries`, and a flag `last`, which is true for the last page. Each delivery has a `time`, an `id` and a list of `items`, pairs of a plant and a count. If the status is not `200`, there are no deliveries and the flag means nothing.

**Requests**

Get the pages in order, one after the other, up to the last one. Send every request **as early as these rules allow**:

1. **Limit:** in any 1000 ms, at most `perSecond` requests are sent. So a request is sent at least 1000 ms after the one that was sent `perSecond` requests before it. Failed requests count too.
2. **Retry:** if the status is `429` or from `500` to `599`, request the same page again. After the first failure of a page, wait 200 ms from the reply, after the second 400 ms, then 800 ms and 1600 ms. If `retryAfter` is larger than that, wait `retryAfter` ms instead.
3. **Give up:** if the 5th request for a page fails too, or if the status is anything else, stop at once. Return the single row `failed on page N`, with the number of the page, because half a table would be worse than none.

**Rows**

Each item becomes one row, `time,id,plant,count`. Every delivery has its own `id`. Sort the deliveries by time, and by id if the times are equal. The items of a delivery keep their order.

New deliveries can come in while you read, which moves others to the next page. So the same delivery may appear on **more than one page**, always with the same content. Its rows belong into the table only once.

**How the tests call it**

- `pages[p]` lists the deliveries of page `p + 1`, each as `time id plant:count plant:count ...`.
- `trouble` lists failures as `[page, status, retryAfter]`. The requests for a page get its failures in this order first, and the real page after that.
- Every `get` takes `took` ms.
- The result has two lists: your rows, and then every request as `page at time`, with the time at which it was sent, and the time at which you returned.

**Example**

```
perSecond = 2, took = 50
pages     = [["30 7 fern:2 moss:10", "10 9 rose:1"], ["30 7 fern:2 moss:10", "30 4 ivy:3"]]
trouble   = [[1, 503, 0]]
rows      = ["10,9,rose,1", "30,4,ivy,3", "30,7,fern,2", "30,7,moss,10"]
requests  = ["1 at 0", "1 at 250", "2 at 1000", "end at 1050"]
```

The first reply comes at 50, so page 1 is requested again at 250. Page 2 could be requested at 300, but two requests were already sent in the last 1000 ms.

**Constraints**

- `1 <= pages.length <= 200`, at most 50 deliveries on a page, and from 1 to 5 items in each
- `1 <= perSecond <= 20`, `1 <= took <= 2000`, `0 <= retryAfter <= 10^4`
- `0 <= time <= 10^9`, `1 <= id <= 10^9`, `1 <= count <= 10^6`
- Plant names have from 1 to 12 lowercase letters.
