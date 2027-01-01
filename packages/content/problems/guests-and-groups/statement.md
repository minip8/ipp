A hostel writes two log files: one line for every guest who arrives and one line for every guest who leaves. Every guest belongs to exactly one travel group. You get the lines of both files and answer questions about single guests and about whole groups.

Each line has the form `time,guest,group`: three whole numbers with commas between them and no spaces. For example, `540,17,3` in the arrivals says that guest 17 of group 3 arrived at time 540.

Write a class `HostelLog`:

- `HostelLog(arrivals, departures)` reads the lines of the two files.
- `guest(id)` returns `[arrived, left]` for one guest. `left` is `0` if the guest has not left.
- `group(id)` returns `[first, last]` for one group: `first` is the earliest arrival of any of its guests and `last` is the latest departure. If **any** guest of the group has not left, `last` is `0`.

Both methods return `[0, 0]` for an id that is not in the arrivals. Guest ids and group ids are separate: guest 3 and group 3 have nothing to do with each other.

The lines of each file can be in **any order**, not only by time.

**Example**

```
arrivals   = ["540,17,3", "500,21,3", "610,8,5"]
departures = ["900,21,3", "700,8,5"]

guest(21)  // [500, 900]
guest(17)  // [540, 0]
group(3)   // [500, 0], guest 17 is still there
group(5)   // [610, 700]
guest(3)   // [0, 0]
```

**Constraints**

- `1 <= arrivals.length <= 10^5`, `0 <= departures.length <= arrivals.length`
- `1 <= time, guest, group <= 10^9`
- A guest arrives once and leaves at most once. Every guest in the departures is also in the arrivals, with the same group, and does not leave before arriving.
- At most `10^5` calls of `guest` and `group`. A group can have very many guests, so going through them in every call is too slow.
