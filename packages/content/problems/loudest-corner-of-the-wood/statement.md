Detectors in a wood record the calls of bats. For some stretches of time we want to know which detectors heard the most. A colleague has left behind a **half-finished program**: `rank` is missing, and the part that is there **does not always find the right records**. Repair what is wrong and write the rest.

`records[i] = [time, detector, species, loudness]` is one call, with its time in seconds. The records are sorted by time. The radio link sometimes sends a record **more than once**. Two records that agree in all four numbers are one call; records with the same time can lie between them.

`rankings(records, starts, length, top)` looks at one window for each entry of `starts`. The window holds the calls with `start <= time < start + length`.

For one window, each detector with at least one call gets a **score**: the sum of the loudness of its calls, plus 50 for each different species among them. The detectors are ordered by

1. the higher score first,
2. for equal scores, more different species first,
3. if that is equal too, the lower detector number first.

The result for the window is the list of the first `top` detectors in this order, or of all if there are fewer, each as `[detector, score, number of species]`. Return the results in the order of `starts`.

**Example**

```
records = [[10, 4, 1, 30], [12, 7, 1, 60], [12, 4, 2, 15], [12, 7, 1, 60], [20, 7, 3, 99]]
starts = [10], length = 10, top = 5
answer = [[[4, 145, 2], [7, 110, 1]]]
```

The call at time 20 is not in the window from 10 to 20, and the second and the fourth record are one call. Detector 4 has 30 + 15 + 2 * 50, and detector 7 has 60 + 50.

**Constraints**

- `0 <= records.length <= 10^4`, `0 <= starts.length <= 2000`, `1 <= top <= 100`
- `0 <= time, start <= 10^9`, `1 <= length <= 10^9`
- `1 <= detector <= 10^5`, `1 <= species <= 50`, `1 <= loudness <= 120`
- All windows together hold at most 200,000 records.
