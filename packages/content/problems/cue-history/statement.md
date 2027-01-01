During a rehearsal, a lighting desk keeps a history of the cues it has run. The technician can take the latest cue back, and can put back a cue that was taken back.

- `CueHistory()` starts with an empty history.
- `run(cue)` adds `cue` to the end of the history. All cues that could still be put back are forgotten.
- `undo()` takes the latest cue out of the history. It does nothing if the history is empty.
- `redo()` puts back the cue that was taken out most recently and has not been put back yet. It does nothing if there is no such cue.

Each of the three methods returns the history after the call, oldest cue first. The same cue may be run more than once; each run is an entry of its own.

**Example**

```
CueHistory()
run("dawn")    -> ["dawn"]
run("storm")   -> ["dawn", "storm"]
undo()         -> ["dawn"]
undo()         -> []
redo()         -> ["dawn"]
run("fog")     -> ["dawn", "fog"]    "storm" is forgotten
redo()         -> ["dawn", "fog"]    nothing to put back
```

**Constraints**

- A cue has 1 to 12 lowercase letters
- At most `1000` calls
