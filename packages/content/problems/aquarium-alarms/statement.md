The night desk of an aquarium receives alarms from its tanks. Each alarm has a level: 1 (note), 2 (warning) or 3 (urgent). Times are whole seconds since the desk opened, which was exactly on the hour.

- `AlarmDesk()` starts with no alarms.
- `alarm(time, tank, level)` records an alarm.
- `recent(time)` returns the tanks of all alarms from the last 15 minutes, **oldest first**. These are the alarms later than `time - 900`. A tank appears once for every alarm it raised.
- `thisHour(time)` returns three counts, for levels 1, 2 and 3: the alarms recorded so far in the **clock hour** that contains `time`. Clock hours start at 0, 3600, 7200 and so on.
- `busier(time)` looks at the last 15 **clock minutes**, the one containing `time` being the last. Clock minutes start at 0, 60, 120 and so on. It returns 15 numbers, for the earliest minute first: how many minutes after this one comes the first of these minutes with **more** alarms, or 0 if there is none. The last minute counts with the alarms it has so far. Minutes before the desk opened had no alarms.

Times never decrease from one call to the next, across all four methods. Alarms at the same time stay in the order in which they were recorded.

**Example**

```
AlarmDesk()
alarm(3540, 7, 2)
alarm(3590, 4, 1)
alarm(3610, 7, 3)
thisHour(3620) -> [0, 0, 1]     a new hour began at 3600
recent(3620)   -> [7, 4, 7]
busier(3620)   -> [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0]
recent(4440)   -> [4, 7]        the alarm at 3540 is exactly 900 seconds old
```

For `busier(3620)` the last minute starts at 3600 and has one alarm, and the minute before it has two. The 13 minutes before those are quiet, and for each of them the minute with two alarms is the first busier one.

**Constraints**

- `0 <= time <= 10^9`, `1 <= tank <= 10^9`, `1 <= level <= 3`
- At most `10^4` calls; all lists returned by `recent` together hold at most `10^5` numbers
