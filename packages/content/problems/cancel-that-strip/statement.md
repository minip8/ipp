A lab edits greyscale photo strips in the background. A strip is a string of digits, one per pixel, from `0` (black) to `9` (white). A customer hands in a strip with a list of steps, gets a job number at once, and asks about the job later. Write the service behind the counter.

To keep it testable there are no threads and no clock: the current second is passed in as `now`, and you work out what the workers have done by then.

- `StripLab(workers)` opens the lab with this many workers, all idle.
- `submit(now, strip, steps)` hands in a job and returns its number. Jobs are numbered `0, 1, 2, …` in the order they are handed in.
- `status(now, id)` returns the state of the job, one of the words below.
- `result(now, id)` returns the finished strip if the job is `"done"`, and `""` in every other state.
- `cancel(now, id)` asks for the job to be cancelled and returns whether **this call** cancelled it.

**Steps.** The steps of a job are done in order, and each takes one second **per pixel** of the strip.

| step | what it does |
|---|---|
| `mirror` | reverses the strip |
| `negative` | replaces every digit `d` by `9 - d` |
| `roll` | moves the first pixel to the end |

**Workers.** A worker does one job at a time. Whenever a worker is free and jobs are waiting, it starts the one that was handed in first, in the same second.

**States.** A job is `"waiting"` until a worker starts it, then `"running"`, and `"done"` when its last step ends. What `cancel` does depends on the state:

- `"waiting"`: the job is `"cancelled"` at once and no worker ever starts it. Returns `true`.
- `"running"`: a step cannot be interrupted, so the job becomes `"stopping"`. When the step under way ends, the job is `"cancelled"` and its worker is free. This is so even if that step was the last one: after `cancel` has returned `true`, a job is never `"done"`. Returns `true`.
- any other state: nothing changes. Returns `false`.

**Same second.** Everything the workers do up to **and including** second `now` happens before the call: steps that end at `now` have ended, the next steps have begun, and free workers have taken waiting jobs.

**Example**

```
StripLab(1)
submit(0, "127", ["mirror", "negative"])   -> 0        runs from 0 to 6
submit(1, "40", ["roll"])                  -> 1
status(2, 1)   -> "waiting"
cancel(3, 0)   -> true        "mirror" ended at 3, so "negative" is under way
status(5, 0)   -> "stopping"
status(6, 0)   -> "cancelled"
status(6, 1)   -> "running"
result(8, 1)   -> "04"
cancel(8, 1)   -> false       it was done at 8
```

**Constraints**

- `1 <= workers <= 1000`
- `0 <= now <= 10^9`, and `now` never decreases from one call to the next
- `1 <= strip.length <= 20`, `1 <= steps.length <= 10`
- `id` was returned by an earlier `submit`
- At most `2 * 10^4` calls
