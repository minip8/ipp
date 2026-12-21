A server receives log entries and must answer questions about the **last hour** of them.

- `LogServer(m)` creates a server with no logs.
- `recordLog(logId, timestamp)` records a log entry. Timestamps are in seconds and never decrease from one call to the next.
- `getLogs()` returns the ids of the **`m` most recent** logs from the last hour (fewer if there are fewer), **oldest first**.
- `getLogCount()` returns how many logs are from the last hour.

"The last hour" is measured back from the **latest timestamp recorded so far**, `T`: a log is in it when its timestamp is greater than `T - 3600`. Before any log is recorded both queries see nothing. Logs recorded at the same timestamp are ordered by when they were recorded.

**Example**

```
LogServer(2)
recordLog(1, 0)
recordLog(2, 1000)
recordLog(3, 3000)
getLogs()      -> [2, 3]     the two most recent, oldest first
getLogCount()  -> 3
recordLog(4, 3600)           now the last hour is (0, 3600]: log 1 has expired
getLogCount()  -> 3
recordLog(5, 7000)           (3400, 7000]: only logs 4 and 5 remain
getLogs()      -> [4, 5]
getLogCount()  -> 2
```

**Constraints**

- `1 <= m <= 1000`
- `0 <= timestamp <= 10^9`, non-decreasing; log ids are arbitrary integers
- At most `10^5` calls in total
