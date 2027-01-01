Every birdwatcher of a club keeps a notebook. `notebooks[w]` holds the minutes at which watcher `w` saw a bird, from early to late. A watcher can note the same minute several times.

The club's website shows the sightings of **all** watchers as one list, a page at a time. A sighting is written as `[minute, watcher, line]`, where `line` is its position in the notebook of that watcher, counted from `0`. The list is ordered by minute. Sightings in the same minute are ordered by watcher, the lower number first, and those of one watcher by line.

- `SightingPages(notebooks)` gets the notebooks.
- `page(after, size)` returns the next `size` sightings of the list that come **after** the sighting `after`, in order. If `after` is empty, the page starts at the beginning of the list. If fewer than `size` sightings are left, it returns those, which may be none.

To read on, a visitor passes the last sighting of the page they have just seen. Many visitors read at the same time, each at their own place and with their own page size, and they may go back to an earlier page. So the object must not remember who has seen what: a page depends only on `after` and `size`.

Most visitors look at only a page or two. A page should not need a walk through all the sightings before it.

**Example**

```
SightingPages([[3, 8, 8, 20], [5, 8], [], [1, 20]])
page([], 3)           -> [[1, 3, 0], [3, 0, 0], [5, 1, 0]]
page([5, 1, 0], 2)    -> [[8, 0, 1], [8, 0, 2]]
page([8, 0, 2], 3)    -> [[8, 1, 1], [20, 0, 3], [20, 3, 1]]
page([20, 3, 1], 3)   -> []
page([8, 0, 1], 1)    -> [[8, 0, 2]]
```

**Constraints**

- `1 <= notebooks.length <= 200`, at most `10^5` sightings in all. A notebook can be empty.
- `0 <= minute <= 10^9`, and each notebook is sorted
- `after` is empty or a sighting that is in the notebooks, `1 <= size <= 100`
- At most `1000` calls
