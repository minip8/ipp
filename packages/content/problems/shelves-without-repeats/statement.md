The start page of a podcast app is a list of shelves. `shelves[i]` lists the podcast ids suggested for shelf `i`, best first. Only the first places of a shelf, its **front**, are on the screen before the listener scrolls sideways, and the fronts should not show the same podcast twice.

Handle the shelves from top to bottom. For each shelf, go through its suggestions from left to right and either keep or skip each one:

- A podcast that this shelf has already kept is skipped.
- `front[i]` is the number of places in the front of shelf `i`. While the shelf has kept fewer than `front[i]` podcasts, a podcast that is in the front of an earlier shelf is skipped too. Skipped podcasts take no place.
- Once the front is full, only the first rule applies.

If `front[i]` is `-1`, the shelf is **pinned**, such as "Continue listening". For a pinned shelf only the first rule applies, and its podcasts do not count as being in any front.

Return the podcasts kept on each shelf, in order. A shelf can end up with fewer than `front[i]` podcasts, or with none.

**Example**

```
shelves = [[4, 7, 4, 9], [7, 2, 7, 5, 7, 9], [4, 8, 4], [9, 8, 5, 2, 6]]
front   = [2, 2, -1, 2]
answer  = [[4, 7, 9], [2, 5, 7, 9], [4, 8], [9, 8, 5, 2, 6]]
```

- Shelf 0 has 4 and 7 in its front. The second 4 is a repeat; 9 comes after the front.
- Shelf 1 skips 7 twice while its front is not full. With 2 and 5 the front is full, so the third 7 is kept.
- Shelf 2 is pinned and may show 4 again.
- Shelf 3 has 9 and 8 in its front: 9 was not in the front of shelf 0, and the pinned shelf does not count.

**Constraints**

- `1 <= shelves.length <= 10^4`, `front.length == shelves.length`
- A shelf can be empty. All shelves together have at most `10^5` ids, each from `1` to `10^9`
- `-1 <= front[i] <= 10^5`
