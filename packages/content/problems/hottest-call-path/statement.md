A profiler writes one line whenever a function is entered or left: `"> name"` when `name` is called and `"< name"` when it returns. The trace is well formed: a function returns only after everything it called has returned, and at the end nothing is running.

The **call path** of a call is the list of functions running at that moment, from the outermost one to the function just called. Return the call path that is entered most often. If several are entered equally often, return the **longest** of them, and if there is still a tie, the one entered **first** in the trace.

**Example**

```
trace  = ["> main", "> load", "< load", "> draw", "> load", "< load", "< draw",
          "> draw", "> load", "< load", "< draw", "< main"]
answer = ["main", "draw", "load"]
```

The paths `main, draw` and `main, draw, load` are both entered twice, and the second is longer. The function `load` is called three times, but along two different paths.

**Constraints**

- `2 <= trace.length <= 10^5`
- Names are 1 to 20 letters, and at most `1000` calls are open at the same time
