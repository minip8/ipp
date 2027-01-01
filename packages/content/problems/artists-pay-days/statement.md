An online shop sells prints for many artists. It collects the money and passes it on to each artist on that artist's own pay days. Days are numbered `0, 1, 2, ...`.

Each entry of `artists` is written `name first every hold`:

- The artist's pay days are `first`, `first + every`, `first + 2 * every` and so on.
- A sale made on day `d` is **cleared** on day `d + hold`. Until then a buyer may still send the print back.

Each entry of `sales` is written `id artist day cents`. A sale is paid on the artist's first pay day that comes **strictly after** the day on which it is cleared.

Return the pay list. For every artist and pay day with at least one sale to pay, write one line `day artist amount ids`:

- `amount` is the sum of these sales in euros, with exactly two digits after the point and nothing else, such as `1204.50` or `0.07`.
- `ids` are the ids of these sales, joined by commas, in the order in which they appear in `sales`.

Sort the lines by day, the smallest number first, and lines of the same day by artist name, alphabetically.

**Example**

```
artists = ["mira 5 7 0", "otto 2 10 3"]
sales   = ["a1 mira 4 1250",
           "a2 otto 8 90000",
           "a3 mira 5 300",
           "a4 otto 9 1999",
           "a5 mira 11 5"]
answer  = ["5 mira 12.50 a1",
           "12 mira 3.05 a3,a5",
           "12 otto 900.00 a2",
           "22 otto 19.99 a4"]
```

Mira is paid on days 5, 12, 19 and so on. Sale `a3` is cleared on day 5 itself, so it has to wait for day 12. Otto is paid on days 2, 12, 22 and so on. Sale `a2` is cleared on day 11, in time for day 12. Sale `a4` is cleared on day 12 and waits for day 22.

**Constraints**

- `1 <= artists.length <= 10^4`, `1 <= sales.length <= 10^4`
- Names are different from each other, and so are ids. Names are 1 to 10 lowercase letters, and ids are 1 to 8 lowercase letters or digits.
- `0 <= first, hold, day <= 10^9`, `1 <= every <= 10^9`, `1 <= cents <= 10^7`
- Every artist in `sales` is in `artists`. The sales are not sorted by day.
- All entries are well formed: single spaces, and no leading zeros in numbers.
