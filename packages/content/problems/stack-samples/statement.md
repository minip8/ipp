A sampling profiler stops a program at regular intervals and writes down its call stack. `samples[i]` is the stack at the `i`-th stop, from the outermost function to the one running at that moment. It is empty if nothing was running.

Turn the samples into a list of events: `"> name"` when a call of `name` begins and `"< name"` when it ends.

- Before the first sample, nothing is running.
- A call found in one sample is **still the same call** in the next sample if the same name is at the same depth there, and all calls outside it are still the same calls too. All other calls of the first sample have ended, and all other calls of the next sample are new.
- Between two samples, first the ended calls are written, from the **innermost** to the outermost. Then the new calls are written, from the **outermost** to the innermost.
- Calls in the last sample are still running, so they get no end event.

Return all events in order.

**Example**

```
samples = [["main", "load", "read"],
           ["main", "load", "parse"],
           ["main", "draw", "parse"]]
answer  = ["> main", "> load", "> read",
           "< read", "> parse",
           "< parse", "< load", "> draw", "> parse"]
```

In the last sample `parse` is at the same depth as before, but it was called by `draw` and not by `load`. It is a new call, and the old one has ended.

**Constraints**

- `1 <= samples.length <= 1000`
- A stack has at most 1000 calls, and all samples together have at most `10^5`
- Names are 1 to 20 letters
