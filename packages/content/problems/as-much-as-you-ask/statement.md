A weather buoy sends its log to the shore in **chunks**. Calling `fetch()` returns the next chunk as a string. Every chunk has exactly `size` characters, except the last one, which is shorter and may even be empty. So a chunk with fewer than `size` characters means that the log is finished.

The programs on the shore do not care about chunks. Write a class `Reader` that lets them ask for any number of characters:

- `Reader(fetch, size)` starts at the beginning of the log. It does not fetch anything yet.
- `read(n)` returns the next `n` characters of the log. If fewer than `n` are left, it returns all that are left, which is the empty string once everything has been read.

Every character of the log is handed out exactly once and in order, no matter how the reads and the chunks line up. The radio is slow, so:

- **Fetch late.** Call `fetch` only while the characters you already have are too few for the current read.
- **Stop at the end.** After a chunk with fewer than `size` characters, never call `fetch` again.

All reads together should take time proportional to the number of reads plus the length of the log. A chunk can be very long and `n` very small, or the other way round.

**How the tests work**

The log is the string `text` repeated `times` times.

| test operation | what it does |
|---|---|
| `read(n)` | calls your `read(n)` and returns the result |
| `readMany(n, count)` | calls your `read(n)` `count` times and returns the last result |
| `fetches()` | how often your code has called `fetch` so far |

**Example**

```
text = "windcalmrain", times = 1, size = 5      chunks: "windc", "almra", "in"
fetches()  -> 0
read(3)    -> "win"
read(1)    -> "d"
fetches()  -> 1
read(7)    -> "calmrai"
fetches()  -> 3
read(4)    -> "n"            only one character was left
read(4)    -> ""
fetches()  -> 3              "in" was shorter than 5, so nothing more is fetched
```

**Constraints**

- `0 <= text.length <= 1000`, lowercase letters only; `1 <= times <= 1000`
- `1 <= size <= 10^6`, and the log has at most `2 * 10^5` chunks
- `0 <= n <= 10^9`, `1 <= count`, and at most `2 * 10^5` reads in one test
