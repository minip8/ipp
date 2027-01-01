A repair company has many vans. In the evening a van may send a report of the tools on board. `reports[i] = [day, van, tool, tool, ...]` lists every tool that was in `van` on that `day`. A report with no tools after the van means that the van was empty.

A van does not report every day. **No report means that nothing is known about the van that day**, not that it was empty.

A tool is **missing** if

- the van it was last seen in sent a report on some later day, and
- no van has reported the tool since it was last seen.

So a tool that turned up in another van is not missing, and neither is a tool whose last van has been silent ever since.

For every missing tool return `[tool, van, day]`: the van it was last seen in, and the first day on which that van reported without it after it was last seen. Order the rows by tool number.

The reports come in any order.

**Example**

```
reports = [[1, 7, 101, 102, 103],
           [1, 8, 104],
           [2, 8, 104, 102],
           [4, 7, 101],
           [5, 7, 101]]
answer  = [[103, 7, 4]]
```

- 101 is in van 7 on its last report.
- 102 was last seen in van 8 on day 2, and van 8 has not reported since.
- 103 was last seen in van 7 on day 1. Van 7 did not report on days 2 and 3, and reported without it on day 4.
- 104 was last seen in van 8 on day 2, like 102.

**Constraints**

- `1 <= reports.length <= 10^4`, with at most `10^5` tools listed in total
- Days, vans and tools are between `1` and `10^9`
- A van sends at most one report a day. No tool is listed twice on the same day.
